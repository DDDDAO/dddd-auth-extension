/**
 * Content Script 主入口
 * 在交易所 API 管理页面注入，处理自动化创建流程
 */

import { BinanceApiCreator } from "./binance-creator";
import {
  ContentScriptIncomingMessage,
  AutoCreateConfig,
  ContentScriptState,
} from "../types/content-script";
import { CreateProgress } from "../types/exchange";

// 全局创建器实例
let binanceCreator: BinanceApiCreator | null = null;

// 检测当前页面类型
function detectPageType(): "binance" | "okx" | "bitget" | "bybit" | "gate" | "unknown" {
  const hostname = window.location.hostname;

  if (hostname.includes("binance.com")) return "binance";
  if (hostname.includes("okx.com")) return "okx";
  if (hostname.includes("bitget.com")) return "bitget";
  if (hostname.includes("bybit.com")) return "bybit";
  if (hostname.includes("gate.io") || hostname.includes("gate.com")) return "gate";

  return "unknown";
}

// 检测是否在 API 管理页面
function isApiManagementPage(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const combined = path + hash;

  return (
    combined.includes("api-management") ||
    combined.includes("api_key") ||
    combined.includes("my-api") ||
    combined.includes("newapi") ||
    combined.includes("apikey")
  );
}

// 发送消息到 Background
function sendToBackground(message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      resolve(response);
    });
  });
}

// 发送进度更新
function sendProgressUpdate(progress: CreateProgress) {
  sendToBackground({
    type: "AUTO_CREATE_PROGRESS",
    payload: progress,
  });
}

// 发送错误
function sendError(step: string, error: string, recoverable: boolean) {
  sendToBackground({
    type: "AUTO_CREATE_ERROR",
    payload: { step, error, recoverable },
  });
}

// 发送 2FA 请求
function sendRequire2FA(type: string, message: string) {
  sendToBackground({
    type: "REQUIRE_2FA",
    payload: { type, message },
  });
}

// 发送完成消息
function sendCompleted(keys: { apiKey: string; secretKey: string; createdAt: string }, syncedToPlatform: boolean = false) {
  sendToBackground({
    type: "AUTO_CREATE_COMPLETED",
    payload: {
      apiKey: keys.apiKey,
      secretKey: keys.secretKey,
      apiName: binanceCreator?.getState()?.progress?.message ?? "API",
      syncedToPlatform,
    },
  });
}

// 初始化 Binance 创建器
function initBinanceCreator(): BinanceApiCreator {
  if (!binanceCreator) {
    binanceCreator = new BinanceApiCreator();
    binanceCreator.setCallbacks({
      onProgress: sendProgressUpdate,
      onError: sendError,
      onRequire2FA: sendRequire2FA,
      onCompleted: (keys, syncedToPlatform) => sendCompleted(keys, syncedToPlatform),
    });
  }
  return binanceCreator;
}

// 处理开始自动创建消息
async function handleStartAutoCreate(config: AutoCreateConfig) {
  const pageType = detectPageType();

  if (pageType === "unknown") {
    sendError("opening_page", "当前页面不是支持的交易所", false);
    return;
  }

  if (!isApiManagementPage()) {
    sendError("opening_page", "请先导航到交易所的 API 管理页面", true);
    return;
  }

  // 目前只支持 Binance
  if (pageType !== "binance") {
    sendError("opening_page", `${pageType} 暂不支持自动化创建`, false);
    return;
  }

  const creator = initBinanceCreator();
  await creator.start(config);
}

// 处理取消消息
function handleCancel() {
  binanceCreator?.cancel();
}

// 处理状态查询
function handleGetStatus(): ContentScriptState {
  if (!binanceCreator) {
    return {
      isRunning: false,
      currentStep: null,
      progress: null,
      error: null,
      extractedKeys: null,
    };
  }
  return binanceCreator.getState();
}

// 处理 2FA 完成信号
function handle2FACompleted() {
  binanceCreator?.notify2FACompleted();
}

// 重置 content script 状态
function handleReset() {
  console.log("[ContentScript] Resetting state...");
  if (binanceCreator) {
    binanceCreator.cancel();
    binanceCreator = null;
  }
}

// 消息监听器
chrome.runtime.onMessage.addListener(
  (
    message: ContentScriptIncomingMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: unknown) => void
  ) => {
    // 只处理 content script 相关的消息类型
    const contentScriptMessageTypes = [
      "START_AUTO_CREATE",
      "CANCEL_AUTO_CREATE",
      "GET_AUTO_CREATE_STATUS",
      "USER_2FA_COMPLETED",
      "RESET_CONTENT_SCRIPT",
    ];

    // 忽略不属于 content script 的消息
    if (!contentScriptMessageTypes.includes(message.type)) {
      return false;
    }

    console.log("[ContentScript] Received message:", message.type);

    switch (message.type) {
      case "START_AUTO_CREATE":
        // 立即响应，避免长时间保持消息通道
        // 流程状态通过 AUTO_CREATE_PROGRESS 等消息更新
        try {
          // 先重置旧的实例
          if (binanceCreator && binanceCreator.getState().isRunning) {
            sendResponse({ success: false, error: "自动化创建正在运行中" });
            return false;
          }
          // 重置旧实例，创建新实例
          binanceCreator = null;
          handleStartAutoCreate(message.payload).catch((error) => {
            console.error("[ContentScript] Auto create error:", error);
            sendError("opening_page", String(error), false);
          });
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({ success: false, error: String(error) });
        }
        return false; // 同步响应

      case "CANCEL_AUTO_CREATE":
        handleCancel();
        sendResponse({ success: true });
        return false;

      case "GET_AUTO_CREATE_STATUS":
        sendResponse(handleGetStatus());
        return false;

      case "USER_2FA_COMPLETED":
        handle2FACompleted();
        sendResponse({ success: true });
        return false;

      case "RESET_CONTENT_SCRIPT":
        handleReset();
        sendResponse({ success: true });
        return false;

      default:
        return false;
    }
  }
);

// 页面加载完成后的初始化
function init() {
  const pageType = detectPageType();
  const isApiPage = isApiManagementPage();

  console.log("[ContentScript] Initialized on", {
    pageType,
    isApiPage,
    url: window.location.href,
  });

  // 通知 Background Script 页面已加载
  sendToBackground({
    type: "CONTENT_SCRIPT_READY",
    payload: {
      pageType,
      isApiPage,
      url: window.location.href,
    },
  });
}

// 确保 DOM 加载完成后初始化
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// 监听 URL 变化（单页应用）
let lastUrl = window.location.href;
const urlObserver = new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    console.log("[ContentScript] URL changed:", lastUrl);
    init();
  }
});

urlObserver.observe(document.body, {
  childList: true,
  subtree: true,
});

console.log("[ContentScript] Script loaded");
