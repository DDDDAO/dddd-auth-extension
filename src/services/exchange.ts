/**
 * 交易所 API 服务
 * 对接后端 /api/my-exchanges 系列接口
 */

import {
  UserExchangeConnect,
  ExchangeStatusMap,
  CreateExchangeRequest,
  UpdateExchangeRequest,
  ExchangeListResponse,
  ExchangeStatusResponse,
  SuggestedIpResponse,
} from "../types/exchange";

export class ExchangeService {
  private static readonly API_BASE_URL = "https://ddddapp.com";

  /**
   * 获取用户所有交易所连接
   */
  static async getExchanges(): Promise<UserExchangeConnect[]> {
    try {
      console.log("[ExchangeService] Fetching exchanges...");
      const response = await fetch(`${this.API_BASE_URL}/api/my-exchanges`, {
        credentials: "include",
      });

      if (!response.ok) {
        console.error("[ExchangeService] Failed to get exchanges:", response.status);
        throw new Error("Failed to get exchanges");
      }

      const data: ExchangeListResponse = await response.json();
      console.log("[ExchangeService] Exchanges data:", data);

      if (data.success) {
        return data.data;
      }
      return [];
    } catch (error) {
      console.error("[ExchangeService] Get exchanges error:", error);
      return [];
    }
  }

  /**
   * 获取交易所状态（余额、仓位模式等）
   * 注意：这个接口可能需要较长时间，设置 120 秒超时
   */
  static async getExchangeStatus(): Promise<ExchangeStatusMap> {
    try {
      console.log("[ExchangeService] Fetching exchange status...");
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000); // 2分钟超时

      const response = await fetch(`${this.API_BASE_URL}/api/my-exchanges/status`, {
        credentials: "include",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.error("[ExchangeService] Failed to get status:", response.status);
        throw new Error("Failed to get exchange status");
      }

      const data: ExchangeStatusResponse = await response.json();
      console.log("[ExchangeService] Status data:", data);

      if (data.success) {
        return data.data;
      }
      return {};
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.error("[ExchangeService] Status request timed out");
      } else {
        console.error("[ExchangeService] Get status error:", error);
      }
      return {};
    }
  }

  /**
   * 获取系统分配的 IP 地址
   */
  static async getSuggestedIp(): Promise<string | null> {
    try {
      console.log("[ExchangeService] Fetching suggested IP...");
      const response = await fetch(`${this.API_BASE_URL}/api/suggested-ip`, {
        credentials: "include",
      });

      if (!response.ok) {
        console.error("[ExchangeService] Failed to get suggested IP:", response.status);
        throw new Error("Failed to get suggested IP");
      }

      const data: SuggestedIpResponse = await response.json();
      console.log("[ExchangeService] Suggested IP response:", data);

      // 正确解析 CommonResp 格式的响应
      if (data.success && data.data?.ip) {
        return data.data.ip;
      }

      console.error("[ExchangeService] Invalid response:", data.message);
      return null;
    } catch (error) {
      console.error("[ExchangeService] Get suggested IP error:", error);
      return null;
    }
  }

  /**
   * 创建新的交易所连接
   */
  static async createExchange(
    data: CreateExchangeRequest
  ): Promise<{ success: boolean; message?: string }> {
    try {
      console.log("[ExchangeService] Creating exchange:", data.exchangePlatform);
      const response = await fetch(`${this.API_BASE_URL}/api/my-exchanges`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();
      console.log("[ExchangeService] Create response:", result);

      if (response.ok && result.success) {
        return { success: true };
      }

      // 处理特定错误
      if (response.status === 409) {
        return { success: false, message: "API Key 已存在" };
      }
      if (response.status === 400) {
        return { success: false, message: result.message || "IP 地址无效" };
      }

      return { success: false, message: result.message || "创建失败" };
    } catch (error) {
      console.error("[ExchangeService] Create exchange error:", error);
      return { success: false, message: "网络错误" };
    }
  }

  /**
   * 更新交易所连接
   */
  static async updateExchange(
    id: number,
    data: UpdateExchangeRequest
  ): Promise<{ success: boolean; message?: string }> {
    try {
      console.log("[ExchangeService] Updating exchange:", id);
      const response = await fetch(`${this.API_BASE_URL}/api/my-exchanges/${id}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();
      console.log("[ExchangeService] Update response:", result);

      if (response.ok && result.success) {
        return { success: true };
      }

      return { success: false, message: result.message || "更新失败" };
    } catch (error) {
      console.error("[ExchangeService] Update exchange error:", error);
      return { success: false, message: "网络错误" };
    }
  }

  /**
   * 删除交易所连接
   * 注意：正在被策略使用的 API Key 无法删除
   */
  static async deleteExchange(id: number): Promise<{ success: boolean; message?: string }> {
    try {
      console.log("[ExchangeService] Deleting exchange:", id);
      const response = await fetch(`${this.API_BASE_URL}/api/my-exchanges/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      // 成功删除
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          return { success: true };
        }
        // 即使 response.ok，也可能返回 success: false
        return { success: false, message: result.message || "删除失败" };
      }

      // 解析错误响应
      const result = await response.json();
      console.log("[ExchangeService] Delete response:", response.status, result);

      // 处理各种删除失败的情况
      // 1. 交易所正在被使用（有关联的 Trader）
      if (result.message?.includes("Trader") ||
          result.message?.includes("in use") ||
          result.message?.includes("使用中") ||
          result.message?.includes("关联")) {
        return { success: false, message: "该 API Key 正在被策略使用，无法删除。请先停止相关策略后再删除。" };
      }

      // 2. 交易所不存在
      if (response.status === 404 || result.message?.includes("not found") || result.message?.includes("不存在")) {
        return { success: false, message: "交易所不存在或已被删除" };
      }

      // 3. 未授权
      if (response.status === 401) {
        return { success: false, message: "未登录或登录已过期，请重新登录" };
      }

      // 4. 权限不足（不是自己的交易所）
      if (response.status === 403) {
        return { success: false, message: "没有权限删除此交易所" };
      }

      // 5. 其他错误
      return { success: false, message: result.message || "删除失败，请稍后重试" };
    } catch (error) {
      console.error("[ExchangeService] Delete exchange error:", error);
      return { success: false, message: "网络错误，请稍后重试" };
    }
  }

  /**
   * 验证 API Key 是否有效（测试连接）
   * 注意：后端可能没有这个接口，创建时会自动验证
   */
  static async testConnection(
    platform: string,
    apiKey: string,
    secret: string,
    password?: string
  ): Promise<{ success: boolean; message?: string }> {
    // 这个功能可以在创建时由后端自动完成
    // 这里只是预留接口
    console.log("[ExchangeService] Test connection not implemented yet");
    return { success: true };
  }
}
