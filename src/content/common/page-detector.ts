/**
 * 页面类型检测器
 */

import { EnumPlatform } from "@/types/auth";

export type PageType = "api-management" | "api-creation" | "unknown";

interface PageDetectionResult {
  platform: EnumPlatform | null;
  pageType: PageType;
  url: string;
}

/**
 * 检测当前页面类型
 */
export function detectPage(): PageDetectionResult {
  const url = window.location.href;
  const hostname = window.location.hostname;

  // Binance 检测
  if (hostname.includes("binance.com")) {
    if (
      url.includes("api-management") ||
      url.includes("api_management")
    ) {
      return {
        platform: EnumPlatform.BINANCE,
        pageType: "api-management",
        url,
      };
    }
  }

  // OKX 检测 (Phase 2)
  if (hostname.includes("okx.com")) {
    if (url.includes("my-api") || url.includes("api")) {
      return {
        platform: EnumPlatform.OKX,
        pageType: "api-management",
        url,
      };
    }
  }

  // Bitget 检测 (Phase 3)
  if (hostname.includes("bitget.com")) {
    if (url.includes("api") || url.includes("newapi")) {
      return {
        platform: EnumPlatform.BITGET,
        pageType: "api-management",
        url,
      };
    }
  }

  // Bybit 检测 (Phase 3)
  if (hostname.includes("bybit.com")) {
    if (url.includes("api-management")) {
      return {
        platform: EnumPlatform.BYBIT,
        pageType: "api-management",
        url,
      };
    }
  }

  // Gate 检测 (Phase 3)
  if (hostname.includes("gate.io") || hostname.includes("gate.com")) {
    if (url.includes("api_key_manage")) {
      return {
        platform: EnumPlatform.GATE,
        pageType: "api-management",
        url,
      };
    }
  }

  return {
    platform: null,
    pageType: "unknown",
    url,
  };
}

/**
 * 检测是否在交易所 API 管理页面
 */
export function isApiManagementPage(): boolean {
  const result = detectPage();
  return result.pageType === "api-management";
}

/**
 * 获取当前平台
 */
export function getCurrentPlatform(): EnumPlatform | null {
  return detectPage().platform;
}
