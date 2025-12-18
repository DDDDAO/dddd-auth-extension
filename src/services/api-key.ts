/**
 * API Key 管理服务
 */

import { EnumPlatform } from "@/types/auth";
import {
  ApiKeyInfo,
  ApiKeyListResponse,
  CreateApiKeyRequest,
  IpWhitelistResponse,
} from "@/types/api-key";

export class ApiKeyService {
  private static readonly API_BASE_URL = "https://ddddapp.com";

  /**
   * 获取平台 IP 白名单
   */
  static async getIpWhitelist(): Promise<string[]> {
    try {
      console.log("[ApiKeyService] Fetching IP whitelist...");
      const response = await fetch(
        `${this.API_BASE_URL}/api/system/ip-whitelist`,
        {
          credentials: "include",
        }
      );

      if (!response.ok) {
        console.error(
          "[ApiKeyService] Failed to get IP whitelist:",
          response.status
        );
        // 返回默认 IP 白名单
        return this.getDefaultIpWhitelist();
      }

      const data: IpWhitelistResponse = await response.json();
      if (data.success && data.data.ips.length > 0) {
        console.log("[ApiKeyService] IP whitelist fetched:", data.data.ips);
        return data.data.ips;
      }

      return this.getDefaultIpWhitelist();
    } catch (error) {
      console.error("[ApiKeyService] IP whitelist error:", error);
      return this.getDefaultIpWhitelist();
    }
  }

  /**
   * 获取默认 IP 白名单
   */
  private static getDefaultIpWhitelist(): string[] {
    // 这些是 DDDD 平台服务器的 IP 地址，实际使用时需要从后端获取
    return [
      // 默认 IP 地址列表，需要根据实际情况配置
    ];
  }

  /**
   * 获取用户所有 API Keys
   */
  static async getApiKeys(): Promise<ApiKeyInfo[]> {
    try {
      console.log("[ApiKeyService] Fetching API keys...");
      const response = await fetch(`${this.API_BASE_URL}/api/user-api-keys`, {
        credentials: "include",
      });

      if (!response.ok) {
        console.error(
          "[ApiKeyService] Failed to get API keys:",
          response.status
        );
        return [];
      }

      const data: ApiKeyListResponse = await response.json();
      if (data.success) {
        console.log("[ApiKeyService] API keys fetched:", data.data.length);
        return data.data;
      }

      return [];
    } catch (error) {
      console.error("[ApiKeyService] Get API keys error:", error);
      return [];
    }
  }

  /**
   * 创建/同步 API Key 到后端
   */
  static async syncApiKey(
    request: CreateApiKeyRequest
  ): Promise<{ success: boolean; message?: string; data?: ApiKeyInfo }> {
    try {
      console.log("[ApiKeyService] Syncing API key:", request.platform);
      const response = await fetch(`${this.API_BASE_URL}/api/user-api-keys`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request),
      });

      const data = await response.json();
      console.log("[ApiKeyService] Sync response:", data);

      if (data.success) {
        return { success: true, data: data.data };
      }

      return { success: false, message: data.message || "同步失败" };
    } catch (error) {
      console.error("[ApiKeyService] Sync API key error:", error);
      return { success: false, message: "网络错误" };
    }
  }

  /**
   * 删除 API Key
   */
  static async deleteApiKey(id: number): Promise<boolean> {
    try {
      console.log("[ApiKeyService] Deleting API key:", id);
      const response = await fetch(
        `${this.API_BASE_URL}/api/user-api-keys/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      return response.ok;
    } catch (error) {
      console.error("[ApiKeyService] Delete API key error:", error);
      return false;
    }
  }

  /**
   * 获取交易所 API 管理页面 URL
   */
  static getExchangeApiUrl(platform: EnumPlatform): string {
    const urls: Record<EnumPlatform, string> = {
      [EnumPlatform.BINANCE]:
        "https://www.binance.com/zh-CN/my/settings/api-management",
      [EnumPlatform.OKX]: "https://www.okx.com/account/my-api",
      [EnumPlatform.BITGET]: "https://www.bitget.com/zh-CN/account/newapi",
      [EnumPlatform.BYBIT]: "https://www.bybit.com/user/api-management",
      [EnumPlatform.GATE]: "https://www.gate.io/myaccount/api_key_manage",
    };

    return urls[platform] || "";
  }

  /**
   * 生成 API 名称
   */
  static generateApiName(): string {
    const timestamp = Date.now();
    return `DDDD-${timestamp}`;
  }

  /**
   * 验证 API Key 格式
   */
  static validateApiKey(apiKey: string): boolean {
    // 基本格式验证
    return apiKey.length >= 16 && /^[a-zA-Z0-9]+$/.test(apiKey);
  }

  /**
   * 验证 Secret Key 格式
   */
  static validateSecretKey(secretKey: string): boolean {
    // 基本格式验证
    return secretKey.length >= 32;
  }
}
