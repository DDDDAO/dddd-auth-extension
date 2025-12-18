/**
 * Binance API 管理页面 DOM 选择器配置
 *
 * 注意: 这些选择器需要根据 Binance 页面实际结构调整
 * 建议定期验证选择器有效性
 */

export const BINANCE_SELECTORS = {
  // ==================== 创建 API 按钮 ====================
  // 主页面的"创建 API"按钮
  CREATE_API_BTN: [
    '[data-testid="create-api-btn"]',
    'button[class*="create"]',
    '.css-1pysja1', // Binance 常用的按钮类名
    'button:has-text("Create API")',
    'button:has-text("创建API")',
    'button:has-text("创建 API")',
  ],

  // ==================== API 名称输入 ====================
  API_NAME_INPUT: [
    'input[name="apiName"]',
    'input[id="apiName"]',
    'input[placeholder*="API"]',
    'input[placeholder*="名称"]',
    'input[placeholder*="label"]',
    '.api-name-input input',
  ],

  // ==================== API 类型选择 ====================
  // 系统生成选项
  API_TYPE_SYSTEM: [
    'input[value="system"]',
    'input[name="keyType"][value="0"]',
    '[data-testid="system-generated"]',
  ],

  // ==================== 2FA 验证弹窗 ====================
  VERIFY_MODAL: [
    '.security-verification-modal',
    '[data-testid="verify-modal"]',
    '[class*="security-modal"]',
    '[class*="verification-modal"]',
    '.bn-modal[class*="security"]',
    '[class*="SecurityVerification"]',
  ],

  // 验证完成检测
  VERIFY_SUCCESS: [
    '.verification-success',
    '[data-testid="verify-success"]',
    '[class*="success"]',
  ],

  // ==================== 权限复选框 ====================
  // 现货和杠杆交易
  SPOT_TRADING: [
    'input[name="enableSpotAndMarginTrading"]',
    'input[name="spotTrade"]',
    '[data-testid="spot-trading-checkbox"]',
    'input[id*="spot"]',
    'input[id*="Spot"]',
  ],

  // 合约交易 (重要!)
  FUTURES_TRADING: [
    'input[name="enableFutures"]',
    'input[name="futuresTrade"]',
    '[data-testid="futures-checkbox"]',
    'input[id*="futures"]',
    'input[id*="Futures"]',
    'input[id*="contract"]',
  ],

  // 提现权限 (不勾选)
  WITHDRAWAL: [
    'input[name="enableWithdrawals"]',
    'input[name="withdraw"]',
    '[data-testid="withdraw-checkbox"]',
  ],

  // ==================== IP 白名单 ====================
  // IP 限制开关
  IP_RESTRICTION_TOGGLE: [
    'input[name="ipRestrict"]',
    '[data-testid="ip-restrict-toggle"]',
    'input[id*="ip"]',
    '.ip-restriction-switch input',
  ],

  // IP 输入框
  IP_INPUT: [
    'input[name="ipAddress"]',
    'input[placeholder*="IP"]',
    'textarea[name="ip"]',
    '.ip-whitelist-input input',
    '[data-testid="ip-input"]',
    'input[placeholder*="Enter IP"]',
    'input[placeholder*="输入 IP"]',
  ],

  // 添加 IP 按钮
  ADD_IP_BTN: [
    '.add-ip-button',
    '[data-testid="add-ip"]',
    'button:has-text("Add")',
    'button:has-text("添加")',
    'button[class*="add"]',
  ],

  // ==================== 提交/确认按钮 ====================
  CONFIRM_BTN: [
    '.confirm-button',
    '[data-testid="confirm"]',
    'button[type="submit"]',
    'button:has-text("Confirm")',
    'button:has-text("确认")',
  ],

  SUBMIT_BTN: [
    '.submit-button',
    '[data-testid="submit"]',
    'button[type="submit"]',
    'button:has-text("Submit")',
    'button:has-text("提交")',
  ],

  NEXT_BTN: [
    'button:has-text("Next")',
    'button:has-text("下一步")',
    '[data-testid="next-btn"]',
  ],

  // ==================== API 创建成功弹窗 ====================
  SUCCESS_MODAL: [
    '.api-created-modal',
    '[data-testid="api-success"]',
    '[class*="success-modal"]',
    '.bn-modal[class*="success"]',
  ],

  // API Key 显示
  API_KEY: [
    '.api-key-value',
    '[data-testid="api-key"]',
    '[class*="apiKey"]',
    'span[class*="key-value"]',
    '.copy-content[data-key="apiKey"]',
  ],

  // Secret Key 显示 (关键!)
  SECRET_KEY: [
    '.secret-key-value',
    '[data-testid="secret-key"]',
    '[class*="secretKey"]',
    'span[class*="secret-value"]',
    '.copy-content[data-key="secretKey"]',
  ],

  // 复制按钮
  COPY_BTN: [
    '.copy-button',
    '[data-testid="copy-btn"]',
    'button[class*="copy"]',
    'button:has-text("Copy")',
    'button:has-text("复制")',
  ],

  // ==================== 弹窗/模态框 ====================
  MODAL_CONTAINER: [
    '.bn-modal',
    '[class*="modal"]',
    '[role="dialog"]',
    '.ReactModal__Content',
  ],

  MODAL_CLOSE_BTN: [
    '.modal-close',
    '[data-testid="modal-close"]',
    'button[aria-label="Close"]',
    'button[class*="close"]',
  ],

  // ==================== 错误提示 ====================
  ERROR_MESSAGE: [
    '.error-message',
    '[class*="error"]',
    '[class*="Error"]',
    '.form-error',
  ],

  // ==================== 加载状态 ====================
  LOADING_INDICATOR: [
    '.loading',
    '[class*="loading"]',
    '[class*="spinner"]',
    '.bn-spinner',
  ],
};

/**
 * 选择器版本信息
 */
export const SELECTOR_META = {
  version: "1.0.0",
  lastVerified: "2024-01-XX",
  platform: "Binance",
  notes: "选择器需要根据实际页面调整，建议定期验证",
};

/**
 * 尝试多个选择器找到元素
 */
export function findBySelectors(
  selectors: string[],
  parent: Element | Document = document
): Element | null {
  for (const selector of selectors) {
    try {
      // 处理 :has-text() 伪选择器
      if (selector.includes(":has-text(")) {
        const match = selector.match(/^(.+):has-text\("(.+)"\)$/);
        if (match) {
          const [, baseSelector, text] = match;
          const elements = parent.querySelectorAll(baseSelector);
          for (const el of elements) {
            if (el.textContent?.includes(text)) {
              return el;
            }
          }
        }
        continue;
      }

      const element = parent.querySelector(selector);
      if (element) {
        return element;
      }
    } catch (e) {
      // 选择器语法错误，跳过
      console.warn(`[Binance Selectors] Invalid selector: ${selector}`);
    }
  }
  return null;
}

/**
 * 等待任意一个选择器匹配到元素
 */
export async function waitForAnySelector(
  selectors: string[],
  options: {
    timeout?: number;
    parent?: Element | Document;
  } = {}
): Promise<Element> {
  const { timeout = 10000, parent = document } = options;
  const startTime = Date.now();

  return new Promise((resolve, reject) => {
    const check = () => {
      const element = findBySelectors(selectors, parent);
      if (element) {
        resolve(element);
        return;
      }

      if (Date.now() - startTime > timeout) {
        reject(new Error(`No element found for selectors: ${selectors.join(", ")}`));
        return;
      }

      requestAnimationFrame(check);
    };

    check();
  });
}
