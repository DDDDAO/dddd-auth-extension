// ==================== API Manager Types ====================
interface ApiManagerState {
  isCreating: boolean;
  currentPlatform: string | null;
  currentTabId: number | null;
  progress: {
    step: string;
    message: string;
    progress: number;
  } | null;
}

// API 管理状态
const apiManagerState: ApiManagerState = {
  isCreating: false,
  currentPlatform: null,
  currentTabId: null,
  progress: null,
};

// 交易所 API 管理页面 URL
const EXCHANGE_API_URLS: Record<string, string> = {
  Binance: "https://www.binance.com/zh-CN/my/settings/api-management",
  Okx: "https://www.okx.com/account/my-api",
  Bitget: "https://www.bitget.com/zh-CN/account/newapi",
  Bybit: "https://www.bybit.com/user/api-management",
  GateIo: "https://www.gate.io/myaccount/api_key_manage",
};

// ==================== Cookie Functions ====================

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

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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

  // ==================== API Manager Messages ====================

  // 开始创建 API
  if (message.type === "START_API_CREATION") {
    handleStartApiCreation(message.payload, sendResponse);
    return true;
  }

  // 取消创建 API
  if (message.type === "ABORT_API_CREATION") {
    handleAbortApiCreation(sendResponse);
    return true;
  }

  // Content Script 就绪通知
  if (message.type === "CONTENT_SCRIPT_READY") {
    console.log("[Background] Content script ready:", message.payload);
    handleContentScriptReady(message.payload);
    return false;
  }

  // 创建进度更新
  if (message.type === "CREATION_PROGRESS") {
    apiManagerState.progress = message.payload;
    // 转发到 Popup
    broadcastToPopup(message);
    return false;
  }

  // API Key 捕获完成
  if (message.type === "API_KEY_CAPTURED") {
    handleApiKeyCaptured(message.payload, sendResponse);
    return true;
  }

  // 用户操作需求
  if (message.type === "USER_ACTION_REQUIRED") {
    // 发送系统通知
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icon128.png",
      title: "DDDD API 助手",
      message: message.payload.message,
      priority: 2,
    });
    // 转发到 Popup
    broadcastToPopup(message);
    return false;
  }

  // 创建错误
  if (message.type === "CREATION_ERROR") {
    apiManagerState.isCreating = false;
    apiManagerState.progress = null;
    // 转发到 Popup
    broadcastToPopup(message);
    return false;
  }

  // 获取 API 管理状态
  if (message.type === "GET_API_MANAGER_STATE") {
    sendResponse(apiManagerState);
    return false;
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

// ==================== API Manager Functions ====================

/**
 * 处理开始创建 API 请求
 */
async function handleStartApiCreation(
  payload: {
    exchange: string;
    ipWhitelist: string[];
    permissions: {
      spotTrading: boolean;
      futuresTrading: boolean;
      withdrawal: boolean;
    };
  },
  sendResponse: (response: any) => void
): Promise<void> {
  try {
    console.log("[Background] Starting API creation for:", payload.exchange);

    // 检查是否已有创建流程在进行
    if (apiManagerState.isCreating) {
      sendResponse({
        success: false,
        error: "已有创建流程正在进行",
      });
      return;
    }

    // 获取交易所 API 管理页面 URL
    const url = EXCHANGE_API_URLS[payload.exchange];
    if (!url) {
      sendResponse({
        success: false,
        error: `不支持的交易所: ${payload.exchange}`,
      });
      return;
    }

    // 更新状态
    apiManagerState.isCreating = true;
    apiManagerState.currentPlatform = payload.exchange;
    apiManagerState.progress = {
      step: "navigating",
      message: "正在打开交易所页面...",
      progress: 5,
    };

    // 存储配置到 storage，供 content script 使用
    await chrome.storage.local.set({
      apiCreationConfig: {
        exchange: payload.exchange,
        ipWhitelist: payload.ipWhitelist,
        permissions: payload.permissions,
        apiName: `DDDD-${Date.now()}`,
      },
    });

    // 打开交易所 API 管理页面
    const tab = await chrome.tabs.create({ url, active: true });
    apiManagerState.currentTabId = tab.id || null;

    console.log("[Background] Opened exchange page:", url, "tab:", tab.id);

    sendResponse({
      success: true,
      tabId: tab.id,
      message: "正在打开交易所页面...",
    });
  } catch (error) {
    console.error("[Background] Error starting API creation:", error);
    apiManagerState.isCreating = false;
    apiManagerState.currentPlatform = null;
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

/**
 * 处理取消创建 API 请求
 */
async function handleAbortApiCreation(
  sendResponse: (response: any) => void
): Promise<void> {
  try {
    if (!apiManagerState.isCreating) {
      sendResponse({
        success: false,
        error: "没有正在进行的创建流程",
      });
      return;
    }

    // 向 content script 发送取消消息
    if (apiManagerState.currentTabId) {
      await chrome.tabs.sendMessage(apiManagerState.currentTabId, {
        type: "ABORT_API_CREATION",
      });
    }

    // 重置状态
    apiManagerState.isCreating = false;
    apiManagerState.currentPlatform = null;
    apiManagerState.currentTabId = null;
    apiManagerState.progress = null;

    // 清除存储的配置
    await chrome.storage.local.remove("apiCreationConfig");

    sendResponse({ success: true });
  } catch (error) {
    console.error("[Background] Error aborting API creation:", error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

/**
 * 处理 Content Script 就绪通知
 */
async function handleContentScriptReady(payload: {
  platform: string;
  url: string;
}): Promise<void> {
  console.log("[Background] Content script ready:", payload);

  // 如果正在创建且平台匹配，发送创建配置
  if (
    apiManagerState.isCreating &&
    apiManagerState.currentPlatform === payload.platform
  ) {
    // 获取存储的配置
    const { apiCreationConfig } = await chrome.storage.local.get(
      "apiCreationConfig"
    );

    if (apiCreationConfig && apiManagerState.currentTabId) {
      // 向 content script 发送开始创建消息
      chrome.tabs.sendMessage(apiManagerState.currentTabId, {
        type: "START_API_CREATION",
        payload: apiCreationConfig,
      });
    }
  }
}

/**
 * 处理 API Key 捕获完成
 */
async function handleApiKeyCaptured(
  payload: {
    platform: string;
    apiKey: string;
    secretKey: string;
    permissions: {
      spotTrading: boolean;
      futuresTrading: boolean;
      withdrawal: boolean;
    };
    ipWhitelist: string[];
  },
  sendResponse: (response: any) => void
): Promise<void> {
  try {
    console.log("[Background] API Key captured for:", payload.platform);

    // 同步到后端
    const syncResult = await syncApiKeyToBackend(payload);

    // 重置状态
    apiManagerState.isCreating = false;
    apiManagerState.currentPlatform = null;
    apiManagerState.currentTabId = null;
    apiManagerState.progress = null;

    // 清除存储的配置
    await chrome.storage.local.remove("apiCreationConfig");

    // 发送系统通知
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icon128.png",
      title: "API 创建成功",
      message: `${payload.platform} API Key 已创建并同步到 DDDD 平台`,
      priority: 2,
    });

    sendResponse({
      success: syncResult.success,
      message: syncResult.message,
    });
  } catch (error) {
    console.error("[Background] Error handling API key captured:", error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

/**
 * 同步 API Key 到后端
 */
async function syncApiKeyToBackend(payload: {
  platform: string;
  apiKey: string;
  secretKey: string;
  permissions: {
    spotTrading: boolean;
    futuresTrading: boolean;
    withdrawal: boolean;
  };
  ipWhitelist: string[];
}): Promise<{ success: boolean; message?: string }> {
  try {
    const API_BASE_URL = "https://ddddapp.com";

    // 转换权限格式
    const permissions: string[] = [];
    if (payload.permissions.spotTrading) permissions.push("spot");
    if (payload.permissions.futuresTrading) permissions.push("futures");

    const response = await fetch(`${API_BASE_URL}/api/user-api-keys`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        platform: payload.platform,
        apiKey: payload.apiKey,
        secretKey: payload.secretKey,
        permissions,
        ipWhitelist: payload.ipWhitelist,
      }),
    });

    const data = await response.json();

    if (data.success) {
      return { success: true };
    }

    return { success: false, message: data.message || "同步失败" };
  } catch (error) {
    console.error("[Background] Error syncing API key:", error);
    return { success: false, message: "网络错误" };
  }
}

/**
 * 广播消息到 Popup
 */
function broadcastToPopup(message: any): void {
  chrome.runtime.sendMessage(message).catch(() => {
    // Popup 可能未打开，忽略错误
  });
}
