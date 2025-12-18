# DDDD API Manager 功能开发计划 v2

> 在 dddd-auth-extension 基础上扩展，将 dashboard/my-exchanges 功能集成到插件，并自动化交易所 API 创建流程

## 一、功能重新定义

### 1.1 核心理解

插件本质是 **my-exchanges 页面的浏览器扩展版**，具备：
1. ✅ 显示用户已有的交易所 API 列表（从后端获取）
2. ✅ 创建新的交易所连接（对接现有 API）
3. ✅ **自动化**：在交易所网站上自动完成 API 创建过程
4. ✅ 管理已有连接（编辑、删除、查看状态）

### 1.2 现有后端 API（直接复用）

| 端点 | 方法 | 功能 |
|-----|------|------|
| `/api/my-exchanges` | GET | 获取用户所有交易所连接 |
| `/api/my-exchanges` | POST | 创建新交易所连接 |
| `/api/my-exchanges/{id}` | PUT | 更新交易所连接 |
| `/api/my-exchanges/{id}` | DELETE | 删除交易所连接 |
| `/api/my-exchanges/status` | GET | 获取交易所状态（余额等） |
| `/api/suggested-ip` | GET | 获取系统推荐 IP 地址 |

### 1.3 数据库模型（已存在）

```prisma
model UserExchangeConnect {
  id               Int          @id
  userId           Int
  name             String                    // 用户自定义名称
  exchangePlatform EnumPlatform              // Binance | Okx | Bitget...
  apiKey           String       @unique      // API Key
  secret           String                    // Secret Key（加密存储）
  password         String?                   // OKX/Bitget/Aster 需要
  ip               String?                   // IP 白名单
  positionSideDual Boolean      @default(false)  // 双向持仓
  isInvitee        Boolean      @default(false)  // 返佣账号
  exchangeUid      String?                   // 交易所账户 UID
  dead             Boolean      @default(false)  // 是否失效
  deadReason       String?                   // 失效原因
  createdAt        DateTime
  updatedAt        DateTime
}

enum EnumPlatform {
  Binance, Okx, GateIo, Bybit, Bitget, HyperLiquid, XT, Aster, Htx
}
```

---

## 二、插件功能架构

### 2.1 Tab 布局设计

```
┌─────────────────────────────────────────────────────────────┐
│  DDDD 交易助手                              [用户: xxx@xx]  │
├─────────────────────────────────────────────────────────────┤
│  [🍪 Cookie同步]  [🔑 交易所管理]                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│           （当前 Tab 的内容）                                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 「交易所管理」Tab 功能

```
┌─────────────────────────────────────────────────────────────┐
│  🔑 交易所管理                                              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  + 添加交易所                                        │   │
│  │  ────────────────────────────────────────────────   │   │
│  │  [Binance]  [OKX]  [Bitget]  [Bybit]  [更多...]    │   │
│  │                                                     │   │
│  │  💡 点击交易所图标，将自动打开对应页面并帮助您完成     │   │
│  │     API 创建，创建完成后会自动同步到平台             │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  已连接的交易所 (3)                      [刷新状态]  │   │
│  │  ────────────────────────────────────────────────   │   │
│  │                                                     │   │
│  │  ┌─ Binance ──────────────────────────────────┐    │   │
│  │  │ 名称: 我的币安主账户                        │    │   │
│  │  │ UID: 123456789                             │    │   │
│  │  │ API Key: hmac...xyz                        │    │   │
│  │  │ 余额: $5,432.10  |  仓位: 双向             │    │   │
│  │  │ IP: 203.0.113.45  |  状态: ✅ 正常          │    │   │
│  │  │                          [编辑] [删除]      │    │   │
│  │  └────────────────────────────────────────────┘    │   │
│  │                                                     │   │
│  │  ┌─ OKX ──────────────────────────────────────┐    │   │
│  │  │ 名称: OKX 跟单账户                          │    │   │
│  │  │ ...                                         │    │   │
│  │  └────────────────────────────────────────────┘    │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.3 自动化创建流程

```
用户点击 [Binance] 图标
       │
       ▼
┌─ 配置确认弹窗 ────────────────────────────────┐
│                                               │
│  即将创建 Binance API                          │
│  ─────────────────────────────────────────   │
│                                               │
│  API 名称:  [DDDD-20240120-1234]              │
│  IP 白名单: 203.0.113.45 (系统推荐)           │
│                                               │
│  权限配置:                                     │
│    ☑ 现货和杠杆交易                            │
│    ☑ 合约交易                                  │
│    ☐ 提现 (出于安全考虑，默认关闭)             │
│                                               │
│  双向持仓: [是 ▼]                              │
│  返佣账号: ☐                                   │
│                                               │
│  ⚠️ 创建过程中需要您完成安全验证（2FA）         │
│                                               │
│               [取消]  [开始创建]               │
└───────────────────────────────────────────────┘
       │
       │ 点击「开始创建」
       ▼
┌─ 自动化流程 ─────────────────────────────────┐
│                                               │
│  1. ✅ 打开 Binance API 管理页面               │
│  2. ✅ 点击创建 API 按钮                       │
│  3. ✅ 填写 API 名称                           │
│  4. ⏳ 等待安全验证...                         │
│     └─ 请在 Binance 页面完成验证               │
│  5. ⏸ 配置 API 权限                           │
│  6. ⏸ 填写 IP 白名单                          │
│  7. ⏸ 提取 API Key 和 Secret                  │
│  8. ⏸ 同步到 DDDD 平台                        │
│                                               │
│                    [取消]                      │
└───────────────────────────────────────────────┘
       │
       │ 用户完成 2FA 验证
       ▼
┌─ 创建成功 ───────────────────────────────────┐
│                                               │
│  ✅ API 创建成功并已同步到平台！               │
│                                               │
│  API Key: hmac-abc...xyz                      │
│  交易所 UID: 123456789                        │
│                                               │
│  您现在可以在平台使用此交易所进行跟单交易了    │
│                                               │
│                     [完成]                    │
└───────────────────────────────────────────────┘
```

---

## 三、技术实现方案

### 3.1 项目结构

```
dddd-auth-extension/
├── src/
│   ├── background/
│   │   └── background.ts              # [修改] 添加交易所管理消息处理
│   │
│   ├── content/                       # [新增] Content Scripts
│   │   ├── binance/
│   │   │   ├── index.ts               # Binance 页面入口
│   │   │   ├── api-creator.ts         # API 自动化创建逻辑
│   │   │   ├── selectors.ts           # DOM 选择器
│   │   │   └── page-state.ts          # 页面状态检测
│   │   ├── okx/                       # [Phase 2]
│   │   └── common/
│   │       ├── base-creator.ts        # 通用创建器基类
│   │       └── message-handler.ts     # 与 Background 通信
│   │
│   ├── popup/
│   │   ├── popup.tsx                  # [修改] Tab 布局
│   │   └── components/
│   │       ├── tabs/
│   │       │   └── main-tabs.tsx      # Tab 切换
│   │       │
│   │       ├── cookie-sync/           # [重构] 原有功能
│   │       │   └── index.tsx
│   │       │
│   │       └── exchange-manager/      # [新增] 交易所管理
│   │           ├── index.tsx          # 主组件
│   │           ├── exchange-list.tsx  # 已连接列表
│   │           ├── exchange-card.tsx  # 单个交易所卡片
│   │           ├── add-exchange.tsx   # 添加交易所选择器
│   │           ├── create-dialog.tsx  # 创建配置弹窗
│   │           ├── progress-dialog.tsx # 创建进度弹窗
│   │           └── edit-dialog.tsx    # 编辑弹窗
│   │
│   ├── services/
│   │   ├── auth.ts                    # [复用] 认证服务
│   │   └── exchange.ts                # [新增] 交易所 API 服务
│   │
│   └── types/
│       ├── auth.ts                    # [复用]
│       └── exchange.ts                # [新增] 交易所类型
│
├── public/
│   └── manifest.json                  # [修改] 添加 content_scripts
│
└── vite.config.ts                     # [修改] 添加 content 构建
```

### 3.2 新增服务层

```typescript
// src/services/exchange.ts

import axios from 'axios';

const BASE_URL = 'https://ddddapp.com';

export const ExchangeService = {
  // 获取所有交易所连接
  async getExchanges(): Promise<UserExchangeConnect[]> {
    const res = await axios.get(`${BASE_URL}/api/my-exchanges`, {
      withCredentials: true
    });
    return res.data.data;
  },

  // 获取交易所状态（余额、仓位模式等）
  async getExchangeStatus(): Promise<ExchangeStatusMap> {
    const res = await axios.get(`${BASE_URL}/api/my-exchanges/status`, {
      withCredentials: true,
      timeout: 120000  // 2分钟超时
    });
    return res.data.data;
  },

  // 获取推荐 IP 地址
  async getSuggestedIp(): Promise<string> {
    const res = await axios.get(`${BASE_URL}/api/suggested-ip`, {
      withCredentials: true
    });
    return res.data.ip;
  },

  // 创建新交易所连接
  async createExchange(data: CreateExchangeRequest): Promise<void> {
    await axios.post(`${BASE_URL}/api/my-exchanges`, data, {
      withCredentials: true
    });
  },

  // 更新交易所连接
  async updateExchange(id: number, data: UpdateExchangeRequest): Promise<void> {
    await axios.put(`${BASE_URL}/api/my-exchanges/${id}`, data, {
      withCredentials: true
    });
  },

  // 删除交易所连接
  async deleteExchange(id: number): Promise<void> {
    await axios.delete(`${BASE_URL}/api/my-exchanges/${id}`, {
      withCredentials: true
    });
  }
};

// 类型定义
interface CreateExchangeRequest {
  name: string;
  exchangePlatform: EnumPlatform;
  apiKey: string;
  secret: string;
  password?: string;        // OKX/Bitget/Aster 需要
  ip: string;
  positionSideDual: boolean;
  isInvitee: boolean;
  isMock: false;
}

interface UpdateExchangeRequest {
  name: string;
  positionSideDual: boolean;
}

type EnumPlatform =
  | 'Binance'
  | 'Okx'
  | 'GateIo'
  | 'Bybit'
  | 'Bitget'
  | 'HyperLiquid'
  | 'XT'
  | 'Aster'
  | 'Htx';
```

### 3.3 类型定义

```typescript
// src/types/exchange.ts

export interface UserExchangeConnect {
  id: number;
  userId: number;
  name: string;
  exchangePlatform: EnumPlatform;
  apiKey: string;
  secret: string;           // 不会返回完整值
  password?: string;        // 不会返回
  ip?: string;
  positionSideDual: boolean;
  isInvitee: boolean;
  isMock: boolean;
  exchangeUid?: string;
  dead: boolean;
  deadReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExchangeStatus {
  equity?: {
    equity: number;
    usdtBalance: {
      free: number;
      used: number;
      total: number;
    };
  };
  positionSide?: boolean;  // true=双向, false=单向
}

export type ExchangeStatusMap = Record<number, ExchangeStatus>;

// 自动化创建配置
export interface AutoCreateConfig {
  exchange: EnumPlatform;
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

// 创建进度状态
export interface CreateProgress {
  step: CreateStep;
  status: 'pending' | 'in_progress' | 'waiting_user' | 'completed' | 'error';
  message?: string;
}

export type CreateStep =
  | 'opening_page'
  | 'clicking_create'
  | 'filling_name'
  | 'waiting_2fa'
  | 'configuring_permissions'
  | 'filling_ip'
  | 'extracting_keys'
  | 'syncing_platform'
  | 'done';
```

### 3.4 Background Script 消息处理

```typescript
// src/background/background.ts - 新增部分

// 消息类型
type ExchangeMessage =
  | { type: 'START_AUTO_CREATE'; payload: AutoCreateConfig }
  | { type: 'CANCEL_AUTO_CREATE' }
  | { type: 'API_KEYS_CAPTURED'; payload: { apiKey: string; secretKey: string } }
  | { type: 'CREATE_STEP_UPDATE'; payload: CreateProgress }
  | { type: 'CREATE_ERROR'; payload: { error: string } };

// 监听消息
chrome.runtime.onMessage.addListener((message: ExchangeMessage, sender, sendResponse) => {
  switch (message.type) {
    case 'START_AUTO_CREATE':
      handleStartAutoCreate(message.payload);
      break;

    case 'API_KEYS_CAPTURED':
      handleApiKeysCaptured(message.payload);
      break;

    case 'CREATE_STEP_UPDATE':
      // 转发给 Popup
      chrome.runtime.sendMessage(message);
      break;

    // ... 其他消息处理
  }
});

// 开始自动创建流程
async function handleStartAutoCreate(config: AutoCreateConfig) {
  const urls: Record<string, string> = {
    'Binance': 'https://www.binance.com/zh-CN/my/settings/api-management',
    'Okx': 'https://www.okx.com/account/my-api',
    // ... 其他交易所
  };

  // 1. 存储配置到 storage
  await chrome.storage.local.set({
    autoCreateConfig: config,
    autoCreateStatus: 'in_progress'
  });

  // 2. 打开交易所页面
  const url = urls[config.exchange];
  if (url) {
    await chrome.tabs.create({ url, active: true });
  }
}

// 处理捕获到的 API Keys
async function handleApiKeysCaptured(payload: { apiKey: string; secretKey: string }) {
  const { autoCreateConfig } = await chrome.storage.local.get('autoCreateConfig');

  if (!autoCreateConfig) return;

  // 调用后端 API 创建交易所连接
  try {
    await ExchangeService.createExchange({
      name: autoCreateConfig.apiName,
      exchangePlatform: autoCreateConfig.exchange,
      apiKey: payload.apiKey,
      secret: payload.secretKey,
      ip: autoCreateConfig.ipWhitelist,
      positionSideDual: autoCreateConfig.positionSideDual,
      isInvitee: autoCreateConfig.isInvitee,
      isMock: false
    });

    // 通知 Popup 创建成功
    chrome.runtime.sendMessage({
      type: 'CREATE_STEP_UPDATE',
      payload: { step: 'done', status: 'completed' }
    });
  } catch (error) {
    chrome.runtime.sendMessage({
      type: 'CREATE_ERROR',
      payload: { error: error.message }
    });
  }

  // 清理状态
  await chrome.storage.local.remove(['autoCreateConfig', 'autoCreateStatus']);
}
```

### 3.5 Content Script - Binance 实现

```typescript
// src/content/binance/api-creator.ts

import { SELECTORS } from './selectors';

class BinanceApiCreator {
  private config: AutoCreateConfig;
  private observer: MutationObserver | null = null;

  constructor(config: AutoCreateConfig) {
    this.config = config;
  }

  async start() {
    this.updateProgress('clicking_create', 'in_progress');

    // 等待页面加载完成
    await this.waitForPageReady();

    // 1. 点击创建 API 按钮
    await this.clickCreateButton();

    // 2. 选择 API 类型（系统生成）
    await this.selectApiType();

    // 3. 填写 API 名称
    this.updateProgress('filling_name', 'in_progress');
    await this.fillApiName();

    // 4. 点击下一步，触发 2FA
    await this.clickNext();

    // 5. 等待 2FA 验证
    this.updateProgress('waiting_2fa', 'waiting_user', '请在页面上完成安全验证');
    await this.waitFor2FA();

    // 6. 配置权限
    this.updateProgress('configuring_permissions', 'in_progress');
    await this.configurePermissions();

    // 7. 填写 IP 白名单
    this.updateProgress('filling_ip', 'in_progress');
    await this.fillIpWhitelist();

    // 8. 提交并监听结果
    this.updateProgress('extracting_keys', 'in_progress');
    await this.submitAndExtractKeys();
  }

  private async clickCreateButton() {
    const btn = await this.waitForElement(SELECTORS.CREATE_API_BTN);
    this.simulateClick(btn);
    await this.delay(500);
  }

  private async selectApiType() {
    // 选择"系统生成"选项
    const systemGenOption = await this.waitForElement(SELECTORS.SYSTEM_GENERATED_OPTION);
    this.simulateClick(systemGenOption);
    await this.delay(300);
  }

  private async fillApiName() {
    const input = await this.waitForElement(SELECTORS.API_NAME_INPUT);
    this.simulateInput(input, this.config.apiName);
    await this.delay(200);
  }

  private async clickNext() {
    const nextBtn = await this.waitForElement(SELECTORS.NEXT_BTN);
    this.simulateClick(nextBtn);
    await this.delay(500);
  }

  private async waitFor2FA(): Promise<void> {
    return new Promise((resolve) => {
      // 监听 2FA 弹窗消失或权限配置页面出现
      const checkInterval = setInterval(async () => {
        const permissionSection = document.querySelector(SELECTORS.PERMISSION_SECTION);
        const verifyModal = document.querySelector(SELECTORS.VERIFY_MODAL);

        if (permissionSection && !verifyModal) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 1000);
    });
  }

  private async configurePermissions() {
    const { permissions } = this.config;

    // 勾选现货交易
    if (permissions.spotTrading) {
      const spotCheckbox = document.querySelector(SELECTORS.SPOT_CHECKBOX) as HTMLInputElement;
      if (spotCheckbox && !spotCheckbox.checked) {
        this.simulateClick(spotCheckbox);
      }
    }

    // 勾选合约交易（重要！）
    if (permissions.futuresTrading) {
      const futuresCheckbox = document.querySelector(SELECTORS.FUTURES_CHECKBOX) as HTMLInputElement;
      if (futuresCheckbox && !futuresCheckbox.checked) {
        this.simulateClick(futuresCheckbox);
      }
    }

    // 提现权限默认不勾选
    await this.delay(300);
  }

  private async fillIpWhitelist() {
    // 找到 IP 白名单开关并启用
    const ipToggle = await this.waitForElement(SELECTORS.IP_RESTRICT_TOGGLE);
    if (ipToggle.getAttribute('aria-checked') !== 'true') {
      this.simulateClick(ipToggle);
      await this.delay(300);
    }

    // 填写 IP 地址
    const ipInput = await this.waitForElement(SELECTORS.IP_INPUT);
    this.simulateInput(ipInput, this.config.ipWhitelist);

    // 点击确认添加
    const confirmIpBtn = await this.waitForElement(SELECTORS.CONFIRM_IP_BTN);
    this.simulateClick(confirmIpBtn);
    await this.delay(300);
  }

  private async submitAndExtractKeys() {
    // 点击保存/提交按钮
    const submitBtn = await this.waitForElement(SELECTORS.SUBMIT_BTN);
    this.simulateClick(submitBtn);

    // 监听成功弹窗中的 API Key 和 Secret
    this.startKeysObserver();
  }

  private startKeysObserver() {
    this.observer = new MutationObserver((mutations) => {
      const successModal = document.querySelector(SELECTORS.SUCCESS_MODAL);
      if (!successModal) return;

      const apiKeyEl = successModal.querySelector(SELECTORS.API_KEY_VALUE);
      const secretKeyEl = successModal.querySelector(SELECTORS.SECRET_KEY_VALUE);

      if (apiKeyEl && secretKeyEl) {
        const apiKey = apiKeyEl.textContent?.trim();
        const secretKey = secretKeyEl.textContent?.trim();

        if (apiKey && secretKey) {
          this.observer?.disconnect();

          // 发送到 Background
          chrome.runtime.sendMessage({
            type: 'API_KEYS_CAPTURED',
            payload: { apiKey, secretKey }
          });
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // === 工具方法 ===

  private updateProgress(step: CreateStep, status: string, message?: string) {
    chrome.runtime.sendMessage({
      type: 'CREATE_STEP_UPDATE',
      payload: { step, status, message }
    });
  }

  private async waitForElement(selector: string, timeout = 10000): Promise<Element> {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const check = () => {
        const element = document.querySelector(selector);
        if (element) {
          resolve(element);
          return;
        }

        if (Date.now() - startTime > timeout) {
          reject(new Error(`Element not found: ${selector}`));
          return;
        }

        requestAnimationFrame(check);
      };

      check();
    });
  }

  private async waitForPageReady() {
    await this.waitForElement(SELECTORS.PAGE_CONTAINER);
    await this.delay(1000);  // 额外等待确保页面完全渲染
  }

  private simulateClick(element: Element) {
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      view: window
    });
    element.dispatchEvent(event);
  }

  private simulateInput(element: Element, value: string) {
    const input = element as HTMLInputElement;
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Content Script 入口
async function init() {
  // 检查是否有自动创建任务
  const { autoCreateConfig, autoCreateStatus } = await chrome.storage.local.get([
    'autoCreateConfig',
    'autoCreateStatus'
  ]);

  if (autoCreateConfig && autoCreateStatus === 'in_progress') {
    const creator = new BinanceApiCreator(autoCreateConfig);
    try {
      await creator.start();
    } catch (error) {
      chrome.runtime.sendMessage({
        type: 'CREATE_ERROR',
        payload: { error: error.message }
      });
    }
  }
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
```

### 3.6 DOM 选择器配置

```typescript
// src/content/binance/selectors.ts

// Binance API 管理页面选择器
// 注意：这些选择器需要根据实际页面更新
// 最后验证时间: 2024-XX-XX

export const SELECTORS = {
  // 页面容器
  PAGE_CONTAINER: '#__APP, [class*="api-management"]',

  // 创建 API 按钮
  CREATE_API_BTN: '[data-bn-type="button"]:has-text("创建API"), .create-api-btn',

  // API 类型选择
  SYSTEM_GENERATED_OPTION: '[data-bn-type="radio"][value="system"]',
  SELF_GENERATED_OPTION: '[data-bn-type="radio"][value="self"]',

  // API 名称输入
  API_NAME_INPUT: 'input[name="apiName"], input[placeholder*="API"]',

  // 下一步/提交按钮
  NEXT_BTN: '[data-bn-type="button"]:has-text("下一步"), .next-btn',
  SUBMIT_BTN: '[data-bn-type="button"]:has-text("保存"), .submit-btn',

  // 2FA 验证弹窗
  VERIFY_MODAL: '[class*="verify-modal"], [class*="security-verification"]',

  // 权限配置区域
  PERMISSION_SECTION: '[class*="permission"], [class*="api-restriction"]',

  // 权限复选框
  SPOT_CHECKBOX: 'input[name="enableSpotAndMargin"], [data-permission="spot"]',
  FUTURES_CHECKBOX: 'input[name="enableFutures"], [data-permission="futures"]',
  WITHDRAWAL_CHECKBOX: 'input[name="enableWithdrawals"], [data-permission="withdraw"]',

  // IP 白名单
  IP_RESTRICT_TOGGLE: '[class*="ip-restrict"] [role="switch"]',
  IP_INPUT: 'input[name="ipAddress"], input[placeholder*="IP"]',
  CONFIRM_IP_BTN: '[data-bn-type="button"]:has-text("确认"), .confirm-ip-btn',

  // 成功弹窗
  SUCCESS_MODAL: '[class*="success-modal"], [class*="api-created"]',
  API_KEY_VALUE: '[class*="api-key"] [class*="value"], .api-key-text',
  SECRET_KEY_VALUE: '[class*="secret-key"] [class*="value"], .secret-key-text',
};

// 选择器版本（用于追踪更新）
export const SELECTOR_VERSION = '1.0.0';
```

### 3.7 Manifest 更新

```json
{
  "manifest_version": 3,
  "name": "DDDD 交易助手",
  "version": "2.0.0",
  "description": "Cookie 同步 & 交易所 API 自动化管理",

  "permissions": [
    "cookies",
    "storage",
    "activeTab",
    "webRequest",
    "identity",
    "identity.email",
    "scripting",
    "notifications"
  ],

  "host_permissions": [
    "*://*.binance.com/*",
    "*://*.okx.com/*",
    "*://*.bitget.com/*",
    "*://*.bybit.com/*",
    "*://*.gate.io/*",
    "*://*.ddddapp.com/*"
  ],

  "content_scripts": [
    {
      "matches": [
        "*://*.binance.com/*/my/settings/api-management*",
        "*://www.binance.com/*/usercenter/settings/api-management*"
      ],
      "js": ["content/binance.js"],
      "run_at": "document_idle"
    }
  ],

  "background": {
    "service_worker": "background.js",
    "type": "module"
  },

  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "16": "icon16.png",
      "48": "icon48.png",
      "128": "icon128.png"
    }
  },

  "icons": {
    "16": "icon16.png",
    "48": "icon48.png",
    "128": "icon128.png"
  }
}
```

---

## 四、开发步骤

### Phase 1: 基础功能 (2-3天)

- [ ] **1.1** Popup UI Tab 改造
  - 添加 Tab 切换组件
  - 重构 Cookie 同步为独立组件

- [ ] **1.2** 交易所管理 UI
  - 交易所列表组件（调用 GET /api/my-exchanges）
  - 交易所卡片组件（显示状态、余额）
  - 刷新状态功能（调用 GET /api/my-exchanges/status）

- [ ] **1.3** 服务层
  - ExchangeService 实现
  - 类型定义

### Phase 2: 自动化创建 (3-4天)

- [ ] **2.1** 配置弹窗
  - 创建配置表单
  - 获取推荐 IP（调用 GET /api/suggested-ip）

- [ ] **2.2** Binance Content Script
  - DOM 选择器研究和配置
  - API 创建自动化逻辑
  - 2FA 等待处理
  - Secret Key 捕获

- [ ] **2.3** 进度跟踪
  - 进度弹窗 UI
  - Background 消息转发
  - 状态持久化

### Phase 3: 完善功能 (2天)

- [ ] **3.1** 编辑/删除功能
  - 编辑弹窗
  - 删除确认

- [ ] **3.2** 错误处理
  - 选择器失效检测
  - 网络错误重试
  - 用户友好的错误提示

- [ ] **3.3** 测试和优化
  - 完整流程测试
  - 边界情况处理

---

## 五、注意事项

### 5.1 后端 API 完全复用
- 不需要创建新的后端接口
- 所有数据操作都通过现有 `/api/my-exchanges` 系列端点
- 认证使用现有的 Session Cookie 机制

### 5.2 数据一致性
- 插件显示的数据与网页 dashboard 完全一致
- 创建/编辑/删除操作即时生效
- 支持多端同步（插件创建，网页可见）

### 5.3 安全性
- Secret Key 仅在创建时可见
- 传输使用 HTTPS
- 不在本地存储敏感信息

---

## 六、后续扩展

### 支持更多交易所
1. OKX - 需要研究页面结构，可能需要密码字段
2. Bitget - 类似 OKX
3. Bybit - 页面结构不同
4. HyperLiquid - 钱包连接方式，可能不适合自动化

### 高级功能
- API 权限检测和修复
- IP 白名单批量更新
- API 有效期提醒

---

*文档版本: v2.0*
*更新时间: 2024-XX-XX*
*更新内容: 基于现有 my-exchanges 功能重新设计*
