/**
 * Binance Content Script 入口
 *
 * 该脚本会在 Binance API 管理页面自动加载
 */

import { EnumPlatform } from "@/types/auth";
import { ApiPermissions, CreateApiConfig } from "@/types/api-key";
import { detectPage, isApiManagementPage } from "../common/page-detector";
import { pageNotification } from "../common/notification";
import { BinanceApiCreator } from "./api-creator";
import { BinanceCreationStep } from "./types";

// 当前创建器实例
let currentCreator: BinanceApiCreator | null = null;

/**
 * 初始化 Content Script
 */
function init(): void {
  console.log("[Binance Content Script] Initializing...");

  // 检测页面类型
  const pageInfo = detectPage();
  console.log("[Binance Content Script] Page detected:", pageInfo);

  if (!isApiManagementPage() || pageInfo.platform !== EnumPlatform.BINANCE) {
    console.log("[Binance Content Script] Not on Binance API management page, exiting");
    return;
  }

  // 通知 Background 脚本已就绪
  notifyReady();

  // 监听来自 Background 的消息
  setupMessageListener();

  console.log("[Binance Content Script] Ready and listening for messages");
}

/**
 * 通知 Background 脚本 Content Script 已就绪
 */
function notifyReady(): void {
  chrome.runtime.sendMessage({
    type: "CONTENT_SCRIPT_READY",
    payload: {
      platform: EnumPlatform.BINANCE,
      url: window.location.href,
    },
  });
}

/**
 * 设置消息监听
 */
function setupMessageListener(): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log("[Binance Content Script] Received message:", message.type);

    switch (message.type) {
      case "START_API_CREATION":
        handleStartCreation(message.payload, sendResponse);
        return true; // 异步响应

      case "ABORT_API_CREATION":
        handleAbortCreation(sendResponse);
        return true;

      case "GET_PAGE_STATUS":
        sendResponse({
          ready: true,
          platform: EnumPlatform.BINANCE,
          isCreating: currentCreator !== null,
        });
        return false;

      default:
        return false;
    }
  });
}

/**
 * 处理开始创建消息
 */
async function handleStartCreation(
  payload: {
    ipWhitelist: string[];
    permissions: ApiPermissions;
    apiName?: string;
  },
  sendResponse: (response: any) => void
): Promise<void> {
  try {
    // 检查是否已有创建流程在进行
    if (currentCreator) {
      sendResponse({
        success: false,
        error: "已有创建流程正在进行",
      });
      return;
    }

    // 生成 API 名称
    const apiName = payload.apiName || `DDDD-${Date.now()}`;

    // 创建配置
    const config: CreateApiConfig = {
      apiName,
      ipWhitelist: payload.ipWhitelist,
      permissions: payload.permissions,
    };

    // 创建 BinanceApiCreator 实例
    currentCreator = new BinanceApiCreator({
      config,
      onProgress: (step: BinanceCreationStep, message: string, progress: number) => {
        // 发送进度到 Background
        chrome.runtime.sendMessage({
          type: "CREATION_PROGRESS",
          payload: { step, message, progress },
        });
      },
      onError: (error: Error, step: BinanceCreationStep) => {
        chrome.runtime.sendMessage({
          type: "CREATION_ERROR",
          payload: {
            error: error.message,
            step,
            recoverable: step !== "capturing_keys",
          },
        });
      },
      onUserActionRequired: (action: string, message: string) => {
        chrome.runtime.sendMessage({
          type: "USER_ACTION_REQUIRED",
          payload: { action, message },
        });
      },
    });

    // 开始创建流程
    const result = await currentCreator.start();

    // 发送结果
    if (result.success) {
      chrome.runtime.sendMessage({
        type: "API_KEY_CAPTURED",
        payload: {
          platform: EnumPlatform.BINANCE,
          apiKey: result.apiKey,
          secretKey: result.secretKey,
          permissions: payload.permissions,
          ipWhitelist: payload.ipWhitelist,
        },
      });

      sendResponse({
        success: true,
        apiKey: result.apiKey,
        // 注意：不在这里返回 secretKey，只通过安全消息传递
      });
    } else {
      sendResponse({
        success: false,
        error: result.error,
        step: result.step,
      });
    }
  } catch (error) {
    console.error("[Binance Content Script] Creation error:", error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  } finally {
    currentCreator = null;
  }
}

/**
 * 处理取消创建消息
 */
function handleAbortCreation(sendResponse: (response: any) => void): void {
  if (currentCreator) {
    currentCreator.abort();
    currentCreator = null;
    sendResponse({ success: true });
  } else {
    sendResponse({ success: false, error: "没有正在进行的创建流程" });
  }
}

// 等待页面加载完成后初始化
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

// 导出用于测试
export { init, handleStartCreation, handleAbortCreation };
