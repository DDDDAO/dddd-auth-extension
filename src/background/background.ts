import { CreateProgress } from "../types/exchange";
import { AutoCreateConfig, ContentScriptState, ExtractedApiKeys } from "../types/content-script";

// ==================== 自动化创建状态管理 ====================

interface AutoCreateState {
  isRunning: boolean;
  tabId: number | null;
  config: AutoCreateConfig | null;
  progress: CreateProgress | null;
  error: string | null;
  extractedKeys: ExtractedApiKeys | null;
  contentScriptReady: boolean;
  syncedToPlatform: boolean; // 是否已同步到 DDDD 平台
}

const autoCreateState: AutoCreateState = {
  isRunning: false,
  tabId: null,
  config: null,
  progress: null,
  error: null,
  extractedKeys: null,
  contentScriptReady: false,
  syncedToPlatform: false,
};

// 广播状态更新给所有 Popup
function broadcastStateUpdate() {
  chrome.runtime.sendMessage({
    type: "AUTO_CREATE_STATE_UPDATED",
    payload: { ...autoCreateState },
  }).catch(() => {
    // Popup 可能未打开，忽略错误
  });
}

// 向指定 Tab 发送消息
async function sendToTab(tabId: number, message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

// 获取交易所 API 管理页面 URL
function getExchangeApiUrl(exchange: string): string {
  const urls: Record<string, string> = {
    Binance: "https://www.binance.com/zh-CN/my/settings/api-management",
    Okx: "https://www.okx.com/account/my-api",
    Bitget: "https://www.bitget.com/zh-CN/account/newapi",
    Bybit: "https://www.bybit.com/app/user/api-management",
    GateIo: "https://www.gate.io/myaccount/api_key_manage",
  };
  return urls[exchange] ?? "";
}

// 开始自动化创建流程
async function startAutoCreate(config: AutoCreateConfig): Promise<{ success: boolean; error?: string }> {
  if (autoCreateState.isRunning) {
    return { success: false, error: "已有自动化创建任务在运行" };
  }

  const apiUrl = getExchangeApiUrl(config.exchange);
  if (!apiUrl) {
    return { success: false, error: `不支持的交易所: ${config.exchange}` };
  }

  // 重置状态
  autoCreateState.isRunning = true;
  autoCreateState.config = config;
  autoCreateState.progress = null;
  autoCreateState.error = null;
  autoCreateState.extractedKeys = null;
  autoCreateState.contentScriptReady = false;
  autoCreateState.syncedToPlatform = false;

  try {
    // 打开或切换到交易所 API 管理页面
    // 提取基础域名（去掉 www. 前缀）用于匹配
    const hostname = new URL(apiUrl).hostname;
    const baseDomain = hostname.replace(/^www\./, "");
    const tabs = await chrome.tabs.query({ url: `*://*.${baseDomain}/*` });
    let targetTab: chrome.tabs.Tab;

    if (tabs.length > 0 && tabs[0].id) {
      // 已有该交易所的页面，先重置 content script 状态
      try {
        await sendToTab(tabs[0].id, { type: "RESET_CONTENT_SCRIPT" });
      } catch {
        // 忽略错误，content script 可能未加载
      }
      // 切换到该页面并导航到 API 管理页面
      targetTab = await chrome.tabs.update(tabs[0].id, { active: true, url: apiUrl });
    } else {
      // 创建新页面
      targetTab = await chrome.tabs.create({ url: apiUrl, active: true });
    }

    if (!targetTab.id) {
      throw new Error("无法获取页面 ID");
    }

    autoCreateState.tabId = targetTab.id;
    broadcastStateUpdate();

    // 等待页面加载完成和 Content Script 就绪
    await waitForContentScriptReady(targetTab.id, 30000);

    // 发送开始命令给 Content Script
    console.log("[Background] Sending START_AUTO_CREATE to tab:", targetTab.id);
    const response = await sendToTab(targetTab.id, {
      type: "START_AUTO_CREATE",
      payload: config,
    });
    console.log("[Background] START_AUTO_CREATE response:", response);

    if (!(response as { success?: boolean })?.success) {
      throw new Error((response as { error?: string })?.error ?? "启动失败");
    }

    return { success: true };
  } catch (error) {
    autoCreateState.isRunning = false;
    autoCreateState.error = error instanceof Error ? error.message : String(error);
    broadcastStateUpdate();
    return { success: false, error: autoCreateState.error };
  }
}

// 等待 Content Script 就绪
async function waitForContentScriptReady(tabId: number, timeout: number): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (autoCreateState.contentScriptReady) {
      return;
    }

    // 尝试 ping Content Script
    try {
      const response = await sendToTab(tabId, { type: "GET_AUTO_CREATE_STATUS" });
      if (response) {
        autoCreateState.contentScriptReady = true;
        return;
      }
    } catch {
      // Content Script 可能还未加载
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("等待页面加载超时，请刷新页面重试");
}

// 取消自动化创建
async function cancelAutoCreate(): Promise<void> {
  if (autoCreateState.tabId) {
    try {
      await sendToTab(autoCreateState.tabId, { type: "CANCEL_AUTO_CREATE" });
    } catch {
      // 忽略错误
    }
  }

  autoCreateState.isRunning = false;
  autoCreateState.error = "用户取消";
  broadcastStateUpdate();
}

// 通知 2FA 完成
async function notify2FACompleted(): Promise<void> {
  if (autoCreateState.tabId) {
    try {
      await sendToTab(autoCreateState.tabId, { type: "USER_2FA_COMPLETED" });
    } catch {
      // 忽略错误
    }
  }
}

// 同步 API 到平台
async function syncApiToPlatform(data: {
  exchangePlatform: string;
  apiKey: string;
  secret: string;
  name: string;
  ip: string;
  positionSideDual: boolean;
  isInvitee: boolean;
}): Promise<{ success: boolean; message?: string }> {
  try {
    console.log("[Background] Syncing API to platform:", data.exchangePlatform);

    const response = await fetch("https://ddddapp.com/api/my-exchanges", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: data.name,
        exchangePlatform: data.exchangePlatform,
        apiKey: data.apiKey,
        secret: data.secret,
        ip: data.ip,
        positionSideDual: data.positionSideDual,
        isInvitee: data.isInvitee,
        isMock: false,
      }),
    });

    const result = await response.json();
    console.log("[Background] Sync API response:", response.status, result);

    // 处理成功响应
    if (response.ok && result.success) {
      return { success: true };
    }

    // 处理各种错误情况，与网站流程一致
    if (response.status === 401) {
      return { success: false, message: "未登录或登录已过期，请先登录 DDDD 平台" };
    }

    if (response.status === 409) {
      return { success: false, message: "该 API Key 已存在，无需重复添加" };
    }

    // 处理 IP 验证失败
    if (result.message?.includes("IP")) {
      return { success: false, message: "IP 地址无效，请刷新后重试" };
    }

    // 处理 API Key 验证失败（后端会尝试验证 API Key 是否有效）
    if (result.message?.includes("API") || result.message?.includes("key") || result.message?.includes("Key")) {
      return { success: false, message: `API 验证失败: ${result.message}` };
    }

    // 处理权限问题
    if (result.message?.includes("permission") || result.message?.includes("权限")) {
      return { success: false, message: `权限不足: ${result.message}` };
    }

    // 返回后端提供的错误信息
    return { success: false, message: result.message || "同步失败，请稍后重试" };
  } catch (error) {
    console.error("[Background] Sync API error:", error);
    // 网络错误
    if (error instanceof TypeError && error.message.includes("fetch")) {
      return { success: false, message: "网络连接失败，请检查网络后重试" };
    }
    return { success: false, message: "同步失败: " + (error instanceof Error ? error.message : "网络错误") };
  }
}

// ==================== 原有功能 ====================

// Function to get the current tab's domain
function getCurrentTabDomain(callback: (domain: string | null) => void) {
  chrome.tabs.query({ active: true, lastFocusedWindow: true }, function (tabs) {
    console.log("Tabs:", tabs);
    if (tabs.length > 0 && tabs[0].url) {
      const url = new URL(tabs[0].url);
      const domain = url.hostname;
      console.log("Active tab found - domain:", domain);
      callback(domain);
    } else {
      // Fallback to query all windows if no active tab found in current window
      chrome.tabs.query({ active: true }, function (allTabs) {
        console.log("All window tabs:", allTabs);
        if (allTabs.length > 0 && allTabs[0].url) {
          const url = new URL(allTabs[0].url);
          const domain = url.hostname;
          console.log("Active tab found in another window - domain:", domain);
          callback(domain);
        } else {
          console.warn("No active tab found in any window");
          callback(null);
        }
      });
    }
  });
}

// Fetch cookies for the current tab's domain
function fetchCookiesForCurrentTab() {
  getCurrentTabDomain(function (domain) {
    if (domain) {
      console.log("Current tab domain:", domain);

      if (
        domain.includes("binance.com") ||
        domain.includes("suitechsui.online") ||
        domain.includes("okx.com") ||
        domain.includes("bitget.com") ||
        domain.includes("bitgetapps.com") ||
        domain.includes("bybit.com") ||
        domain.includes("gate.io") ||
        domain.includes("gate.com")
      ) {
        fetchCookiesForDomain(domain);
      } else {
        console.warn("Domain not recognized or supported:", domain);
      }
    } else {
      console.error("Failed to fetch current tab domain");
    }
  });
}

// Special function to get Bybit secure-token cookie directly using the chrome.cookies API
function fetchBybitSecureToken(domain: string) {
  console.log("Attempting to fetch Bybit secure-token for domain:", domain);

  chrome.cookies.get(
    { url: `https://${domain}`, name: "secure-token" },
    function (cookie) {
      if (chrome.runtime.lastError) {
        console.error(
          "Error fetching Bybit secure-token:",
          chrome.runtime.lastError
        );
        return;
      }

      if (cookie) {
        console.log("Bybit secure-token found:", cookie.value);
        chrome.storage.local.set({ bybit_jwt: cookie.value }, function () {
          console.log("Bybit JWT token saved to storage");
        });
      } else {
        console.warn("No Bybit secure-token cookie found");
      }
    }
  );
}

// Existing fetchCookiesForDomain function
function fetchCookiesForDomain(domain: string) {
  chrome.cookies.getAll({ domain: domain }, function (cookies) {
    if (chrome.runtime.lastError) {
      console.error(
        "Error fetching cookies for domain:",
        domain,
        chrome.runtime.lastError
      );
      return;
    }
    console.log("Cookies for domain:", domain, cookies);

    // Debug: Log all cookie names for this domain
    console.log(
      "Cookie names for",
      domain,
      ":",
      cookies.map((c) => c.name)
    );

    // Store all cookies
    chrome.storage.local.set({ [`cookies_${domain}`]: cookies }, function () {
      console.log(`Cookies for ${domain} saved to storage`);
    });

    // Handle specific JWT tokens from cookies
    if (domain.includes("okx.com")) {
      const jwtCookie = cookies.find((cookie) => cookie.name === "token");
      if (jwtCookie) {
        console.log("OKX JWT Token Found in cookies");
        chrome.storage.local.set({ okx_jwt: jwtCookie.value });
      }
    } else if (
      domain.includes("bitget.com") ||
      domain.includes("bitgetapps.com")
    ) {
      const jwtCookie = cookies.find(
        (cookie) => cookie.name === "bt_newsessionid"
      );
      if (jwtCookie) {
        console.log("Bitget JWT Token Found in cookies");
        chrome.storage.local.set({ bitget_jwt: jwtCookie.value });
      }
    } else if (domain.includes("bybit.com")) {
      // For Bybit, use the direct method to get the secure-token
      fetchBybitSecureToken(domain);

      // Also check for any non-httpOnly cookies
      const jwtCookie = cookies.find(
        (cookie) => cookie.name === "secure-token"
      );
      if (jwtCookie) {
        console.log("Bybit JWT Token Found in cookies");
        chrome.storage.local.set({ bybit_jwt: jwtCookie.value });
      }
    } else if (domain.includes("gate")) {
      console.log("Processing Gate domain:", domain);
      console.log(
        "Looking for 'token' cookie in:",
        cookies.map((c) => c.name)
      );
      const jwtCookie = cookies.find((cookie) => cookie.name === "token");
      if (jwtCookie) {
        console.log("Gate JWT Token Found in cookies:", jwtCookie.value);
        chrome.storage.local.set({ gate_jwt: jwtCookie.value }, () => {
          console.log("Gate JWT token saved to storage");
        });
      } else {
        console.log("No 'token' cookie found for Gate domain");
      }
    }
  });
}

// Listen for messages from the popup and content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // ==================== 自动化创建相关消息 ====================

  // Content Script 就绪通知
  if (message.type === "CONTENT_SCRIPT_READY") {
    console.log("[Background] Content script ready:", message.payload);
    if (autoCreateState.tabId === sender.tab?.id) {
      autoCreateState.contentScriptReady = true;
    }
    sendResponse({ success: true });
    return false;
  }

  // 进度更新
  if (message.type === "AUTO_CREATE_PROGRESS") {
    console.log("[Background] Progress update:", message.payload);
    autoCreateState.progress = message.payload;
    broadcastStateUpdate();
    sendResponse({ success: true });
    return false;
  }

  // 错误
  if (message.type === "AUTO_CREATE_ERROR") {
    console.error("[Background] Auto create error:", message.payload);
    autoCreateState.error = message.payload.error;
    if (!message.payload.recoverable) {
      autoCreateState.isRunning = false;
    }
    broadcastStateUpdate();
    sendResponse({ success: true });
    return false;
  }

  // 需要 2FA
  if (message.type === "REQUIRE_2FA") {
    console.log("[Background] 2FA required:", message.payload);
    // 状态会通过 progress 更新
    broadcastStateUpdate();
    sendResponse({ success: true });
    return false;
  }

  // 创建完成
  if (message.type === "AUTO_CREATE_COMPLETED") {
    console.log("[Background] Auto create completed:", message.payload);
    autoCreateState.extractedKeys = {
      apiKey: message.payload.apiKey,
      secretKey: message.payload.secretKey,
      createdAt: new Date().toISOString(),
    };
    autoCreateState.syncedToPlatform = message.payload.syncedToPlatform ?? false;
    autoCreateState.isRunning = false;
    broadcastStateUpdate();
    sendResponse({ success: true });
    return false;
  }

  // 同步到平台
  if (message.type === "SYNC_API_TO_PLATFORM") {
    syncApiToPlatform(message.payload)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ success: false, message: String(error) }));
    return true; // 异步响应
  }

  // 开始自动创建
  if (message.type === "START_AUTO_CREATE_FROM_POPUP") {
    startAutoCreate(message.payload)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ success: false, error: String(error) }));
    return true; // 异步响应
  }

  // 取消自动创建
  if (message.type === "CANCEL_AUTO_CREATE_FROM_POPUP") {
    cancelAutoCreate()
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: String(error) }));
    return true;
  }

  // 用户完成 2FA
  if (message.type === "USER_2FA_COMPLETED_FROM_POPUP") {
    notify2FACompleted()
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: String(error) }));
    return true;
  }

  // 获取自动创建状态
  if (message.type === "GET_AUTO_CREATE_STATE") {
    sendResponse({ ...autoCreateState });
    return false;
  }

  // 重置自动创建状态（用于创建完成后重新开始）
  if (message.type === "RESET_AUTO_CREATE_STATE") {
    // 先通知 content script 重置
    if (autoCreateState.tabId) {
      sendToTab(autoCreateState.tabId, { type: "RESET_CONTENT_SCRIPT" }).catch(() => {
        // 忽略错误，tab 可能已关闭
      });
    }

    // 重置 background 状态
    autoCreateState.isRunning = false;
    autoCreateState.tabId = null;
    autoCreateState.config = null;
    autoCreateState.progress = null;
    autoCreateState.error = null;
    autoCreateState.extractedKeys = null;
    autoCreateState.contentScriptReady = false;
    autoCreateState.syncedToPlatform = false;
    broadcastStateUpdate();
    sendResponse({ success: true });
    return false;
  }

  // ==================== Cookie 同步相关消息 ====================

  if (message.type === "GET_COOKIES") {
    chrome.storage.local.get(null, (items) => {
      // Filter only cookie entries
      const cookieEntries = Object.entries(items).filter(([key]) =>
        key.startsWith("cookies_")
      );
      const cookies = Object.fromEntries(cookieEntries);
      sendResponse(cookies);
    });
    return true; // Will respond asynchronously
  }

  if (message.type === "GET_CSRF_TOKEN") {
    chrome.storage.local.get(["csrfToken"], (items) => {
      sendResponse(items.csrfToken);
    });
    return true;
  }

  if (message.type === "GET_JWT_TOKENS") {
    chrome.storage.local.get(null, (items) => {
      const jwtTokens: { [key: string]: string } = {};

      // Check for OKX JWT token
      if (items.okx_jwt) {
        jwtTokens["okx"] = items.okx_jwt;
      }

      // Check for Bitget JWT token
      if (items.bitget_jwt) {
        jwtTokens["bitget"] = items.bitget_jwt;
      }

      // Check for Bybit JWT token
      if (items.bybit_jwt) {
        jwtTokens["bybit"] = items.bybit_jwt;
      }

      // Check for Gate JWT token
      if (items.gate_jwt) {
        jwtTokens["gate"] = items.gate_jwt;
      }

      sendResponse(jwtTokens);
    });
    return true;
  }

  if (message.type === "FETCH_COOKIES_NOW") {
    // Manual trigger to fetch cookies from current tab
    console.log("Manual cookie fetch triggered");
    fetchCookiesForCurrentTab();

    // For Bybit specifically, try all known domains
    const bybitDomains = [
      "www.bybit.com",
      "bybit.com",
      "api.bybit.com",
      "one.bybit.com",
    ];
    for (const domain of bybitDomains) {
      fetchBybitSecureToken(domain);
    }

    sendResponse({ success: true });
    return true;
  }
});

// Listen to web requests and fetch cookies/tokens based on the current tab
chrome.webRequest.onBeforeSendHeaders.addListener(
  function (details) {
    console.log("Intercepted Request:", details);

    // Extract CSRF token from headers
    if (details.requestHeaders) {
      for (let header of details.requestHeaders) {
        if (header.name.toLowerCase() === "csrftoken") {
          console.log("CSRF Token Found:", header.value);
          chrome.storage.local.set({ csrfToken: header.value });
          break;
        }
      }
    }

    // Fetch cookies for all supported domains
    if (
      details.url.includes("binance.com") ||
      details.url.includes("suitechsui.online") ||
      details.url.includes("okx.com") ||
      details.url.includes("bitget.com") ||
      details.url.includes("bitgetapps.com") ||
      details.url.includes("bybit.com") ||
      details.url.includes("gate.io") ||
      details.url.includes("gate.com")
    ) {
      fetchCookiesForCurrentTab();
    }
  },
  {
    urls: [
      "https://www.binance.com/*",
      "https://binance.com/*",
      "https://*.binance.com/*",
      "https://www.suitechsui.online/*",
      "https://suitechsui.online/*",
      "https://*.suitechsui.online/*",
      "https://www.okx.com/*",
      "https://okx.com/*",
      "https://*.okx.com/*",
      "https://www.bitget.com/*",
      "https://bitget.com/*",
      "https://*.bitget.com/*",
      "https://www.bitgetapps.com/*",
      "https://bitgetapps.com/*",
      "https://*.bitgetapps.com/*",
      "https://www.bybit.com/*",
      "https://bybit.com/*",
      "https://*.bybit.com/*",
      "https://www.gate.io/*",
      "https://gate.io/*",
      "https://*.gate.io/*",
      "https://www.gate.com/*",
      "https://gate.com/*",
      "https://*.gate.com/*",
    ],
  },
  ["requestHeaders"]
);

// Listen for tab updates to detect navigation to Bybit
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Check if the tab has completed loading and has a URL
  if (changeInfo.status === "complete" && tab.url) {
    console.log("Tab updated:", tab.url);

    // Check if this is a Bybit URL
    if (tab.url.includes("bybit.com")) {
      console.log("Bybit page detected:", tab.url);

      // Get the domain from the URL
      try {
        const url = new URL(tab.url);
        const domain = url.hostname;
        console.log("Bybit domain:", domain);

        // Explicitly fetch cookies for this domain
        fetchCookiesForDomain(domain);
      } catch (error) {
        console.error("Error parsing Bybit URL:", error);
      }
    }
  }
});
