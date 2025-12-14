/**
 * Content Script 相关类型定义
 * 定义自动化创建 API 的消息通信协议
 */

import { ExchangePlatform, CreateStep, CreateProgress } from "./exchange";

// ============= 消息类型定义 =============

/**
 * 从 Popup/Background 发送到 Content Script 的消息
 */
export interface StartAutoCreateMessage {
  type: "START_AUTO_CREATE";
  payload: AutoCreateConfig;
}

export interface CancelAutoCreateMessage {
  type: "CANCEL_AUTO_CREATE";
}

export interface GetAutoCreateStatusMessage {
  type: "GET_AUTO_CREATE_STATUS";
}

export interface User2FACompletedMessage {
  type: "USER_2FA_COMPLETED";
}

export interface ResetContentScriptMessage {
  type: "RESET_CONTENT_SCRIPT";
}

export type ContentScriptIncomingMessage =
  | StartAutoCreateMessage
  | CancelAutoCreateMessage
  | GetAutoCreateStatusMessage
  | User2FACompletedMessage
  | ResetContentScriptMessage;

/**
 * 从 Content Script 发送到 Background/Popup 的消息
 */
export interface ProgressUpdateMessage {
  type: "AUTO_CREATE_PROGRESS";
  payload: CreateProgress;
}

export interface ApiKeysExtractedMessage {
  type: "API_KEYS_EXTRACTED";
  payload: ExtractedApiKeys;
}

export interface AutoCreateErrorMessage {
  type: "AUTO_CREATE_ERROR";
  payload: {
    step: CreateStep;
    error: string;
    recoverable: boolean;
  };
}

export interface AutoCreateCompletedMessage {
  type: "AUTO_CREATE_COMPLETED";
  payload: {
    apiKey: string;
    secretKey: string;
    apiName: string;
  };
}

export interface Require2FAMessage {
  type: "REQUIRE_2FA";
  payload: {
    type: "google" | "sms" | "email" | "passkey" | "unknown";
    message: string;
  };
}

export type ContentScriptOutgoingMessage =
  | ProgressUpdateMessage
  | ApiKeysExtractedMessage
  | AutoCreateErrorMessage
  | AutoCreateCompletedMessage
  | Require2FAMessage;

// ============= 配置和状态类型 =============

/**
 * 自动化创建配置
 */
export interface AutoCreateConfig {
  exchange: ExchangePlatform;
  apiName: string;
  ipWhitelist: string;
  // 简化权限配置：只保留读取和合约
  permissions: {
    enableReading: boolean;      // 启用读取
    enableFutures: boolean;      // 合约交易
  };
  // 创建完成后自动同步到平台
  autoSyncToPlatform: boolean;
  // 同步所需的额外信息
  syncConfig?: {
    name: string;
    positionSideDual: boolean;
    isInvitee: boolean;
  };
}

/**
 * 提取的 API 密钥
 */
export interface ExtractedApiKeys {
  apiKey: string;
  secretKey: string;
  createdAt: string;
  syncedToPlatform?: boolean; // 是否已同步到 DDDD 平台
}

/**
 * Content Script 运行状态
 */
export interface ContentScriptState {
  isRunning: boolean;
  currentStep: CreateStep | null;
  progress: CreateProgress | null;
  error: string | null;
  extractedKeys: ExtractedApiKeys | null;
}

// ============= DOM 选择器配置 =============

/**
 * Binance API 管理页面选择器（2024年12月更新）
 * 基于实际页面 DOM 结构
 */
export const BINANCE_SELECTORS = {
  // 1. 创建 API 按钮
  createApiButton: [
    '#__APP button.bn-button.bn-button__primary',
    'button.bn-button.bn-button__primary.data-size-middle',
  ],

  // 2. 弹窗中的下一步按钮
  modalNextButton: [
    '.bn-modal-content button',
    '.bn-modal button.bn-button',
    '[class*="bn-modal"] button',
  ],

  // 3. API 名称输入框（动态 ID，使用类选择器）
  apiNameInput: [
    '.bn-modal input[type="text"]',
    '.bn-modal-content input',
    'input[id^="bn-formItem-"]',
  ],

  // 4. 验证完成后的 API 密钥显示（在列表第一个 li 中）
  apiKeyDisplay: [
    '#__APP ul.list-none li:nth-child(1) .t-subtitle4 span',
    '#__APP ul.list-none li:nth-child(1) .break-all span',
    '#__APP ul li:nth-child(1) .break-all span',
  ],

  // 5. Secret Key 显示
  secretKeyDisplay: [
    '#__APP ul.list-none li:nth-child(1) .noH5\\:block .break-all span',
    '#__APP ul li:nth-child(1) .noH5\\:block .break-all span',
  ],

  // 6. 编辑权限按钮（在第一个 li 中）
  editPermissionButton: [
    '#__APP ul.list-none li:nth-child(1) button.bn-button__text__yellow',
    '#__APP ul li:nth-child(1) button.bn-button__text__yellow',
    'button.bn-button.bn-button__text.bn-button__text__yellow',
  ],

  // 7. IP 白名单单选按钮 - 需要选择"只访问受信任的IP(推荐)"，是第二个 radio
  ipRadioButton: [
    '#__APP ul li:nth-child(1) [role="radiogroup"] > div.bn-radio:nth-child(2)',
    '#__APP ul li:nth-child(1) div.bn-radio:nth-of-type(2)',
    '[id^="bn-formItem-"][role="radiogroup"] > div.bn-radio:nth-child(2)',
    'div.bn-selection-group > div.bn-radio:nth-child(2)',
  ],

  // 8. IP 输入框（点击 radio 后才会出现）
  ipWhitelistInput: [
    '#__APP ul.list-none li:nth-child(1) input[type="text"]:not([disabled])',
    '#__APP ul li:nth-child(1) input[type="text"]:not([disabled])',
    '#__APP ul li:nth-child(1) .max-w-\\[600px\\] input',
    '#__APP ul li:nth-child(1) input.bn-input',
  ],

  // 9. IP 输入确认按钮（输入 IP 后需要点击）
  ipConfirmButton: [
    '#__APP ul li:nth-child(1) .max-w-\\[600px\\] button',
    '#__APP ul li:nth-child(1) div.max-w-\\[600px\\] ~ div button',
    '#__APP ul li:nth-child(1) .pl-4 button',
  ],

  // 10. 允许合约复选框（在第一个 li 的第4个权限项）
  futuresCheckbox: [
    '#__APP ul.list-none li:nth-child(1) ul li:nth-child(4) .bn-checkbox',
    '#__APP ul li:nth-child(1) ul li:nth-child(4) .bn-checkbox',
  ],

  // 11. 保存按钮（在第一个 li 中）
  saveButton: [
    '#__APP ul.list-none li:nth-child(1) button.bn-button__primary.data-size-small',
    '#__APP ul li:nth-child(1) button.bn-button__primary.data-size-small',
  ],

  // 加载状态指示器
  loadingIndicator: [
    '.bn-loading',
    '.loading',
    '.spinner',
    '[class*="loading"]',
    '.ant-spin',
  ],

  // 错误提示
  errorMessage: [
    '.bn-toast-error',
    '.error-message',
    '[class*="error"]',
    '.toast-error',
  ],
} as const;

/**
 * 步骤描述映射（更新为实际币安流程）
 */
export const STEP_DESCRIPTIONS: Record<CreateStep, { zh: string; en: string }> = {
  opening_page: { zh: "正在等待页面加载...", en: "Waiting for page to load..." },
  clicking_create: { zh: "正在点击创建 API 按钮...", en: "Clicking create API button..." },
  clicking_next: { zh: "正在点击下一步...", en: "Clicking next..." },
  filling_name: { zh: "正在填写 API 名称...", en: "Filling API name..." },
  waiting_passkey_1: { zh: "⏳ 请完成通行密钥验证（第1次）...", en: "⏳ Please complete passkey verification (1st)..." },
  extracting_keys: { zh: "正在提取 API 密钥...", en: "Extracting API keys..." },
  clicking_edit: { zh: "正在点击编辑权限...", en: "Clicking edit permissions..." },
  waiting_passkey_2: { zh: "⏳ 请完成通行密钥验证（第2次）...", en: "⏳ Please complete passkey verification (2nd)..." },
  configuring_ip: { zh: "正在配置 IP 白名单...", en: "Configuring IP whitelist..." },
  configuring_permissions: { zh: "正在配置权限...", en: "Configuring permissions..." },
  clicking_save: { zh: "正在保存设置...", en: "Saving settings..." },
  waiting_passkey_3: { zh: "⏳ 请完成通行密钥验证（第3次）...", en: "⏳ Please complete passkey verification (3rd)..." },
  syncing_platform: { zh: "正在同步到平台...", en: "Syncing to platform..." },
  done: { zh: "✅ 创建完成！", en: "✅ Creation completed!" },
};
