/**
 * Binance API 自动化创建器
 */

import {
  delay,
  simulateClick,
  simulateInput,
  waitForElement,
  waitForElementToDisappear,
  createObserver,
} from "../common/dom-utils";
import { pageNotification } from "../common/notification";
import {
  BINANCE_SELECTORS,
  findBySelectors,
  waitForAnySelector,
} from "./selectors";
import {
  BinanceCreatorOptions,
  BinanceCreationStep,
  BinanceApiCreationResult,
  CapturedKeys,
} from "./types";

export class BinanceApiCreator {
  private options: BinanceCreatorOptions;
  private currentStep: BinanceCreationStep = "idle";
  private observer: MutationObserver | null = null;
  private aborted = false;
  private notificationId: string | null = null;

  constructor(options: BinanceCreatorOptions) {
    this.options = options;
  }

  /**
   * 开始自动化创建流程
   */
  async start(): Promise<BinanceApiCreationResult> {
    console.log("[BinanceApiCreator] Starting API creation...");
    this.aborted = false;

    try {
      // 显示开始通知
      this.notificationId = pageNotification.info(
        "DDDD API 助手",
        "正在准备创建 API...",
        0
      );

      // 1. 点击创建 API 按钮
      await this.clickCreateButton();

      // 2. 填写 API 名称
      await this.fillApiName();

      // 3. 选择 API 类型
      await this.selectApiType();

      // 4. 点击下一步/确认
      await this.clickNextButton();

      // 5. 等待并处理 2FA 验证
      await this.waitFor2FA();

      // 6. 配置 API 权限
      await this.configurePermissions();

      // 7. 配置 IP 白名单
      await this.configureIpWhitelist();

      // 8. 提交创建
      await this.submitCreation();

      // 9. 等待并捕获 API Keys
      const keys = await this.captureApiKeys();

      // 完成
      this.updateProgress("completed", "API 创建成功！", 100);
      pageNotification.success(
        "创建成功",
        "API Key 已成功创建并捕获",
        5000
      );

      return {
        success: true,
        apiKey: keys.apiKey,
        secretKey: keys.secretKey,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "未知错误";
      console.error("[BinanceApiCreator] Error:", error);

      this.updateProgress("error", `创建失败: ${errorMessage}`, 0);
      pageNotification.error("创建失败", errorMessage, 8000);

      this.options.onError?.(error as Error, this.currentStep);

      return {
        success: false,
        error: errorMessage,
        step: this.currentStep,
      };
    } finally {
      this.cleanup();
    }
  }

  /**
   * 中止创建流程
   */
  abort(): void {
    this.aborted = true;
    this.cleanup();
    pageNotification.warning("已取消", "API 创建流程已取消", 3000);
  }

  /**
   * 点击创建 API 按钮
   */
  private async clickCreateButton(): Promise<void> {
    this.updateProgress("clicking_create", "正在点击创建按钮...", 10);

    const createBtn = await waitForAnySelector(BINANCE_SELECTORS.CREATE_API_BTN, {
      timeout: 15000,
    });

    if (this.aborted) throw new Error("已取消");

    simulateClick(createBtn);
    await delay(1000);
  }

  /**
   * 填写 API 名称
   */
  private async fillApiName(): Promise<void> {
    this.updateProgress("filling_name", "正在填写 API 名称...", 20);

    const nameInput = await waitForAnySelector(BINANCE_SELECTORS.API_NAME_INPUT, {
      timeout: 10000,
    }) as HTMLInputElement;

    if (this.aborted) throw new Error("已取消");

    simulateInput(nameInput, this.options.config.apiName);
    await delay(500);
  }

  /**
   * 选择 API 类型
   */
  private async selectApiType(): Promise<void> {
    this.updateProgress("selecting_type", "正在选择 API 类型...", 25);

    // 默认选择"系统生成"
    const typeOption = findBySelectors(BINANCE_SELECTORS.API_TYPE_SYSTEM);
    if (typeOption && !this.aborted) {
      simulateClick(typeOption);
      await delay(300);
    }
  }

  /**
   * 点击下一步按钮
   */
  private async clickNextButton(): Promise<void> {
    this.updateProgress("clicking_create", "正在进行下一步...", 30);

    // 尝试找到下一步或确认按钮
    const nextBtn = findBySelectors([
      ...BINANCE_SELECTORS.NEXT_BTN,
      ...BINANCE_SELECTORS.CONFIRM_BTN,
    ]);

    if (nextBtn && !this.aborted) {
      simulateClick(nextBtn);
      await delay(1000);
    }
  }

  /**
   * 等待 2FA 验证
   */
  private async waitFor2FA(): Promise<void> {
    this.updateProgress("waiting_2fa", "检测安全验证...", 35);

    // 检测是否有 2FA 弹窗
    const verifyModal = findBySelectors(BINANCE_SELECTORS.VERIFY_MODAL);

    if (!verifyModal) {
      // 没有 2FA，直接继续
      console.log("[BinanceApiCreator] No 2FA modal detected, continuing...");
      return;
    }

    // 通知用户需要完成验证
    this.updateProgress("user_verifying", "请完成安全验证...", 40);
    this.options.onUserActionRequired?.("2fa_verification", "请在页面上完成安全验证");

    pageNotification.warning(
      "需要安全验证",
      "请在页面上完成邮箱/手机/Google验证，完成后将自动继续",
      0
    );

    // 等待验证弹窗消失
    await this.waitForVerificationComplete();

    pageNotification.success("验证完成", "继续配置 API...", 3000);
    await delay(1000);
  }

  /**
   * 等待验证完成
   */
  private async waitForVerificationComplete(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = 300000; // 5分钟超时
      const startTime = Date.now();

      const checkInterval = setInterval(() => {
        if (this.aborted) {
          clearInterval(checkInterval);
          reject(new Error("已取消"));
          return;
        }

        // 检查验证弹窗是否还存在
        const modal = findBySelectors(BINANCE_SELECTORS.VERIFY_MODAL);

        if (!modal) {
          clearInterval(checkInterval);
          resolve();
          return;
        }

        if (Date.now() - startTime > timeout) {
          clearInterval(checkInterval);
          reject(new Error("安全验证超时"));
        }
      }, 1000);
    });
  }

  /**
   * 配置 API 权限
   */
  private async configurePermissions(): Promise<void> {
    this.updateProgress("configuring_permissions", "正在配置权限...", 50);

    const { permissions } = this.options.config;

    // 勾选现货交易
    if (permissions.spotTrading) {
      const spotCheckbox = findBySelectors(BINANCE_SELECTORS.SPOT_TRADING) as HTMLInputElement;
      if (spotCheckbox && !spotCheckbox.checked) {
        simulateClick(spotCheckbox);
        await delay(300);
      }
    }

    // 勾选合约交易 (重要!)
    if (permissions.futuresTrading) {
      const futuresCheckbox = findBySelectors(BINANCE_SELECTORS.FUTURES_TRADING) as HTMLInputElement;
      if (futuresCheckbox && !futuresCheckbox.checked) {
        simulateClick(futuresCheckbox);
        await delay(300);
      }
    }

    // 确保不勾选提现权限
    const withdrawCheckbox = findBySelectors(BINANCE_SELECTORS.WITHDRAWAL) as HTMLInputElement;
    if (withdrawCheckbox && withdrawCheckbox.checked) {
      simulateClick(withdrawCheckbox);
      await delay(300);
    }

    await delay(500);
  }

  /**
   * 配置 IP 白名单
   */
  private async configureIpWhitelist(): Promise<void> {
    const { ipWhitelist } = this.options.config;

    if (ipWhitelist.length === 0) {
      console.log("[BinanceApiCreator] No IP whitelist to configure");
      return;
    }

    this.updateProgress("enabling_ip_restriction", "正在启用 IP 限制...", 60);

    // 启用 IP 限制
    const ipToggle = findBySelectors(BINANCE_SELECTORS.IP_RESTRICTION_TOGGLE) as HTMLInputElement;
    if (ipToggle && !ipToggle.checked) {
      simulateClick(ipToggle);
      await delay(500);
    }

    this.updateProgress("filling_ip", "正在填写 IP 白名单...", 65);

    // 逐个添加 IP
    for (let i = 0; i < ipWhitelist.length; i++) {
      const ip = ipWhitelist[i];

      if (this.aborted) throw new Error("已取消");

      // 找到 IP 输入框
      const ipInput = findBySelectors(BINANCE_SELECTORS.IP_INPUT) as HTMLInputElement;
      if (!ipInput) {
        console.warn("[BinanceApiCreator] IP input not found");
        continue;
      }

      // 输入 IP
      simulateInput(ipInput, ip);
      await delay(300);

      // 点击添加按钮
      const addBtn = findBySelectors(BINANCE_SELECTORS.ADD_IP_BTN);
      if (addBtn) {
        simulateClick(addBtn);
        await delay(500);
      }

      // 更新进度
      const progress = 65 + Math.round((i + 1) / ipWhitelist.length * 15);
      this.updateProgress("filling_ip", `正在添加 IP (${i + 1}/${ipWhitelist.length})...`, progress);
    }
  }

  /**
   * 提交创建
   */
  private async submitCreation(): Promise<void> {
    this.updateProgress("submitting", "正在提交...", 85);

    const submitBtn = findBySelectors([
      ...BINANCE_SELECTORS.SUBMIT_BTN,
      ...BINANCE_SELECTORS.CONFIRM_BTN,
    ]);

    if (submitBtn && !this.aborted) {
      simulateClick(submitBtn);
      await delay(2000);
    }
  }

  /**
   * 捕获 API Keys
   */
  private async captureApiKeys(): Promise<CapturedKeys> {
    this.updateProgress("capturing_keys", "正在捕获 API Key...", 90);

    return new Promise((resolve, reject) => {
      const timeout = 30000;
      const startTime = Date.now();

      // 设置 MutationObserver 监听
      this.observer = createObserver(() => {
        const apiKeyEl = findBySelectors(BINANCE_SELECTORS.API_KEY);
        const secretKeyEl = findBySelectors(BINANCE_SELECTORS.SECRET_KEY);

        if (apiKeyEl && secretKeyEl) {
          const apiKey = apiKeyEl.textContent?.trim();
          const secretKey = secretKeyEl.textContent?.trim();

          if (apiKey && secretKey && apiKey.length > 10 && secretKey.length > 10) {
            this.observer?.disconnect();
            this.observer = null;

            console.log("[BinanceApiCreator] Keys captured successfully");
            resolve({
              apiKey,
              secretKey,
              capturedAt: Date.now(),
            });
          }
        }
      });

      // 超时检查
      const checkTimeout = setInterval(() => {
        if (this.aborted) {
          clearInterval(checkTimeout);
          this.observer?.disconnect();
          reject(new Error("已取消"));
          return;
        }

        if (Date.now() - startTime > timeout) {
          clearInterval(checkTimeout);
          this.observer?.disconnect();
          reject(new Error("捕获 API Key 超时"));
        }
      }, 1000);
    });
  }

  /**
   * 更新进度
   */
  private updateProgress(step: BinanceCreationStep, message: string, progress: number): void {
    this.currentStep = step;
    console.log(`[BinanceApiCreator] [${step}] ${message} (${progress}%)`);

    this.options.onProgress?.(step, message, progress);

    // 更新页面通知
    if (this.notificationId) {
      pageNotification.update(this.notificationId, {
        message: `${message} (${progress}%)`,
      });
    }
  }

  /**
   * 清理资源
   */
  private cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    if (this.notificationId) {
      pageNotification.hide(this.notificationId);
      this.notificationId = null;
    }
  }
}
