/**
 * Binance Content Script 相关类型定义
 */

import { ApiPermissions, CreateApiConfig } from "@/types/api-key";

/**
 * Binance API 创建状态
 */
export type BinanceCreationStep =
  | "idle"
  | "navigating"
  | "clicking_create"
  | "filling_name"
  | "selecting_type"
  | "waiting_2fa"
  | "user_verifying"
  | "configuring_permissions"
  | "enabling_ip_restriction"
  | "filling_ip"
  | "submitting"
  | "waiting_success"
  | "capturing_keys"
  | "completed"
  | "error";

/**
 * Binance API 创建器配置
 */
export interface BinanceCreateApiConfig extends CreateApiConfig {
  apiType?: "system" | "self"; // 系统生成 or 自我生成
}

/**
 * Binance API 创建结果
 */
export interface BinanceApiCreationResult {
  success: boolean;
  apiKey?: string;
  secretKey?: string;
  error?: string;
  step?: BinanceCreationStep;
}

/**
 * 步骤回调函数
 */
export type StepCallback = (
  step: BinanceCreationStep,
  message: string,
  progress: number
) => void;

/**
 * 创建器选项
 */
export interface BinanceCreatorOptions {
  config: BinanceCreateApiConfig;
  onProgress?: StepCallback;
  onError?: (error: Error, step: BinanceCreationStep) => void;
  onUserActionRequired?: (action: string, message: string) => void;
}

/**
 * 捕获的 API 密钥
 */
export interface CapturedKeys {
  apiKey: string;
  secretKey: string;
  capturedAt: number;
}
