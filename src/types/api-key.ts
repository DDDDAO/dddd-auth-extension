/**
 * API Key 相关类型定义
 */

import { EnumPlatform } from "./auth";

/**
 * API 权限配置
 */
export interface ApiPermissions {
  spotTrading: boolean;
  futuresTrading: boolean;
  withdrawal: boolean;
}

/**
 * 创建 API 配置
 */
export interface CreateApiConfig {
  apiName: string;
  ipWhitelist: string[];
  permissions: ApiPermissions;
}

/**
 * API Key 信息
 */
export interface ApiKeyInfo {
  id: number;
  platform: EnumPlatform;
  apiKey: string;
  permissions: string[];
  ipWhitelist: string[];
  label?: string;
  createdAt: string;
  active: boolean;
}

/**
 * 创建 API Key 请求
 */
export interface CreateApiKeyRequest {
  platform: EnumPlatform;
  apiKey: string;
  secretKey: string;
  permissions: string[];
  ipWhitelist: string[];
  label?: string;
}

/**
 * API Key 列表响应
 */
export interface ApiKeyListResponse {
  success: boolean;
  data: ApiKeyInfo[];
}

/**
 * IP 白名单响应
 */
export interface IpWhitelistResponse {
  success: boolean;
  data: {
    ips: string[];
    description: string;
  };
}

/**
 * 消息类型 - Content Script 与 Background 通信
 */
export type ApiManagerMessageType =
  | "START_API_CREATION"
  | "API_KEY_CAPTURED"
  | "CONTENT_SCRIPT_READY"
  | "CREATION_PROGRESS"
  | "CREATION_ERROR"
  | "USER_ACTION_REQUIRED";

/**
 * API 创建进度状态
 */
export type CreationProgressStatus =
  | "navigating"
  | "clicking_create"
  | "filling_name"
  | "waiting_2fa"
  | "configuring_permissions"
  | "filling_ip"
  | "waiting_success"
  | "capturing_keys"
  | "syncing"
  | "completed"
  | "error";

/**
 * API 创建进度消息
 */
export interface CreationProgressMessage {
  type: "CREATION_PROGRESS";
  payload: {
    status: CreationProgressStatus;
    message: string;
    progress: number; // 0-100
  };
}

/**
 * API Key 捕获消息
 */
export interface ApiKeyCapturedMessage {
  type: "API_KEY_CAPTURED";
  payload: {
    platform: EnumPlatform;
    apiKey: string;
    secretKey: string;
    permissions: ApiPermissions;
    ipWhitelist: string[];
  };
}

/**
 * 开始创建 API 消息
 */
export interface StartApiCreationMessage {
  type: "START_API_CREATION";
  payload: {
    exchange: EnumPlatform;
    ipWhitelist: string[];
    permissions: ApiPermissions;
  };
}

/**
 * 用户操作需求消息
 */
export interface UserActionRequiredMessage {
  type: "USER_ACTION_REQUIRED";
  payload: {
    action: "2fa_verification" | "manual_confirm";
    message: string;
  };
}

/**
 * 创建错误消息
 */
export interface CreationErrorMessage {
  type: "CREATION_ERROR";
  payload: {
    error: string;
    recoverable: boolean;
  };
}

/**
 * 所有 API Manager 消息类型联合
 */
export type ApiManagerMessage =
  | CreationProgressMessage
  | ApiKeyCapturedMessage
  | StartApiCreationMessage
  | UserActionRequiredMessage
  | CreationErrorMessage;
