/**
 * 交易所 API 管理相关类型定义
 * 与后端 my-exchanges API 对齐
 */

// 交易所平台枚举（与后端一致）
export type ExchangePlatform =
  | "Binance"
  | "Okx"
  | "GateIo"
  | "Bybit"
  | "Bitget"
  | "HyperLiquid"
  | "XT"
  | "Aster"
  | "Htx";

// 用户交易所连接数据
export interface UserExchangeConnect {
  id: number;
  userId: number;
  name: string;
  exchangePlatform: ExchangePlatform;
  apiKey: string;
  secret: string; // 后端不返回完整值
  password?: string; // OKX/Bitget/Aster 需要，后端不返回
  ip?: string;
  userIpId?: number;
  positionSideDual: boolean; // 双向持仓
  isInvitee: boolean; // 返佣账号
  isMock: boolean; // 模拟交易所
  mockMarginBalance?: number;
  exchangeUid?: string; // 交易所账户 UID
  dead: boolean; // 是否失效
  deadReason?: string;
  createdAt: string;
  updatedAt: string;
  // 关联的策略信息（如果有则表示正在使用中）
  trader?: {
    id: number;
    name: string;
    active: boolean;
  } | null;
}

// 交易所状态信息
export interface ExchangeStatus {
  equity?: {
    equity: number;
    usdtBalance: {
      free: number;
      used: number;
      total: number;
    };
  };
  positionSide?: boolean; // true=双向, false=单向
}

// 交易所状态映射 (id -> status)
export type ExchangeStatusMap = Record<number, ExchangeStatus>;

// 创建交易所请求
export interface CreateExchangeRequest {
  name: string;
  exchangePlatform: ExchangePlatform;
  apiKey: string;
  secret: string;
  password?: string; // OKX/Bitget/Aster 需要
  ip: string;
  positionSideDual: boolean;
  isInvitee: boolean;
  isMock: false;
}

// 更新交易所请求
export interface UpdateExchangeRequest {
  name: string;
  positionSideDual: boolean;
}

// API 响应类型
export interface ExchangeListResponse {
  success: boolean;
  data: UserExchangeConnect[];
}

export interface ExchangeStatusResponse {
  success: boolean;
  data: ExchangeStatusMap;
}

export interface SuggestedIpResponse {
  success: boolean;
  message?: string;
  data?: {
    ip: string;
  };
}

// 自动化创建配置
export interface AutoCreateConfig {
  exchange: ExchangePlatform;
  apiName: string;
  ipWhitelist: string;
  permissions: {
    spotTrading: boolean;
    futuresTrading: boolean;
    withdrawal: boolean;
  };
  positionSideDual: boolean;
  isInvitee: boolean;
}

// 创建进度步骤（更新为实际币安流程）
export type CreateStep =
  | "opening_page"           // 等待页面加载
  | "clicking_create"        // 点击创建 API 按钮
  | "clicking_next"          // 点击下一步按钮
  | "filling_name"           // 输入 API 名称
  | "waiting_passkey_1"      // 等待第一次通行密钥验证
  | "extracting_keys"        // 提取 API 密钥
  | "clicking_edit"          // 点击编辑权限按钮
  | "waiting_passkey_2"      // 等待第二次通行密钥验证
  | "configuring_ip"         // 配置 IP 白名单
  | "configuring_permissions"// 配置权限（勾选合约）
  | "clicking_save"          // 点击保存
  | "waiting_passkey_3"      // 等待第三次通行密钥验证
  | "syncing_platform"       // 同步到平台
  | "done";                  // 完成

// 创建进度状态
export interface CreateProgress {
  step: CreateStep;
  status: "pending" | "in_progress" | "waiting_user" | "completed" | "error";
  message?: string;
}

// 交易所配置信息（用于 UI 显示）
export interface ExchangeConfig {
  platform: ExchangePlatform;
  name: string;
  icon: string;
  color: string;
  apiManagementUrl: string;
  needsPassword: boolean; // 是否需要资金密码
  supportsFutures: boolean; // 是否支持合约
  supportsAutoCreate: boolean; // 是否支持自动化创建
}

// 预设的交易所配置
export const EXCHANGE_CONFIGS: ExchangeConfig[] = [
  {
    platform: "Binance",
    name: "币安",
    icon: "binance",
    color: "#F0B90B",
    apiManagementUrl: "https://www.binance.com/zh-CN/my/settings/api-management",
    needsPassword: false,
    supportsFutures: true,
    supportsAutoCreate: true,
  },
  {
    platform: "Okx",
    name: "OKX",
    icon: "okx",
    color: "#000000",
    apiManagementUrl: "https://www.okx.com/account/my-api",
    needsPassword: true,
    supportsFutures: true,
    supportsAutoCreate: false, // Phase 2
  },
  {
    platform: "Bitget",
    name: "Bitget",
    icon: "bitget",
    color: "#00F0FF",
    apiManagementUrl: "https://www.bitget.com/zh-CN/account/newapi",
    needsPassword: true,
    supportsFutures: true,
    supportsAutoCreate: false,
  },
  {
    platform: "Bybit",
    name: "Bybit",
    icon: "bybit",
    color: "#F7A600",
    apiManagementUrl: "https://www.bybit.com/app/user/api-management",
    needsPassword: false,
    supportsFutures: true,
    supportsAutoCreate: false,
  },
  {
    platform: "GateIo",
    name: "Gate.io",
    icon: "gate",
    color: "#17E6A1",
    apiManagementUrl: "https://www.gate.io/myaccount/api_key_manage",
    needsPassword: false,
    supportsFutures: true,
    supportsAutoCreate: false,
  },
  {
    platform: "HyperLiquid",
    name: "HyperLiquid",
    icon: "hyperliquid",
    color: "#00D9FF",
    apiManagementUrl: "",
    needsPassword: false,
    supportsFutures: true,
    supportsAutoCreate: false, // 钱包连接方式
  },
];

// 获取交易所配置
export function getExchangeConfig(platform: ExchangePlatform): ExchangeConfig | undefined {
  return EXCHANGE_CONFIGS.find((c) => c.platform === platform);
}

// 判断是否需要密码
export function exchangeNeedsPassword(platform: ExchangePlatform): boolean {
  return ["Okx", "Bitget", "Aster"].includes(platform);
}
