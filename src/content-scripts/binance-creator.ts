/**
 * Binance API 自动化创建器
 * 实现币安 API 管理页面的自动化操作
 *
 * 流程（2024年12月更新）：
 * 1. 点击创建 API 按钮
 * 2. 点击弹窗中的下一步按钮
 * 3. 输入 API 名称，点击下一步
 * 4. 等待用户完成通行密钥验证（第1次）
 * 5. 提取显示的 API 密钥和 Secret
 * 6. 点击编辑权限按钮
 * 7. 等待用户完成通行密钥验证（第2次）
 * 8. 勾选 IP 单选，输入 IP 地址
 * 9. 勾选允许合约
 * 10. 点击保存
 * 11. 等待用户完成通行密钥验证（第3次）
 * 12. 同步到平台
 */

import { DOMUtils } from "./dom-utils";
import {
  AutoCreateConfig,
  ContentScriptState,
  ExtractedApiKeys,
  BINANCE_SELECTORS as B,
  STEP_DESCRIPTIONS,
} from "../types/content-script";
import { CreateStep, CreateProgress } from "../types/exchange";

// 事件回调类型
type ProgressCallback = (progress: CreateProgress) => void;
type ErrorCallback = (step: CreateStep, error: string, recoverable: boolean) => void;
type Require2FACallback = (type: string, message: string) => void;
type CompletedCallback = (keys: ExtractedApiKeys, syncedToPlatform: boolean) => void;

export class BinanceApiCreator {
  private config: AutoCreateConfig | null = null;
  private state: ContentScriptState = {
    isRunning: false,
    currentStep: null,
    progress: null,
    error: null,
    extractedKeys: null,
  };

  // 事件回调
  private onProgress: ProgressCallback | null = null;
  private onError: ErrorCallback | null = null;
  private onRequire2FA: Require2FACallback | null = null;
  private onCompleted: CompletedCallback | null = null;

  // 取消标志
  private cancelled = false;

  // 是否已同步到平台
  private syncedToPlatform = false;

  // 用户操作完成信号
  private userActionResolve: (() => void) | null = null;

  /**
   * 设置事件回调
   */
  setCallbacks(callbacks: {
    onProgress?: ProgressCallback;
    onError?: ErrorCallback;
    onRequire2FA?: Require2FACallback;
    onCompleted?: CompletedCallback;
  }) {
    this.onProgress = callbacks.onProgress ?? null;
    this.onError = callbacks.onError ?? null;
    this.onRequire2FA = callbacks.onRequire2FA ?? null;
    this.onCompleted = callbacks.onCompleted ?? null;
  }

  /**
   * 获取当前状态
   */
  getState(): ContentScriptState {
    return { ...this.state };
  }

  /**
   * 开始自动化创建
   */
  async start(config: AutoCreateConfig): Promise<void> {
    if (this.state.isRunning) {
      throw new Error("自动化创建已在运行中");
    }

    this.config = config;
    this.cancelled = false;
    this.syncedToPlatform = false;
    this.state = {
      isRunning: true,
      currentStep: null,
      progress: null,
      error: null,
      extractedKeys: null,
    };

    console.log("[BinanceApiCreator] Starting auto-create with config:", config);

    try {
      // Step 1: 等待页面就绪
      await this.executeStep("opening_page", async () => {
        await this.waitForPageReady();
      });

      // Step 2: 点击创建 API 按钮
      await this.executeStep("clicking_create", async () => {
        await this.clickCreateApiButton();
      });

      // Step 3: 点击下一步按钮
      await this.executeStep("clicking_next", async () => {
        await this.clickModalNextButton();
      });

      // Step 4: 填写 API 名称
      await this.executeStep("filling_name", async () => {
        await this.fillApiName();
      });

      // Step 5: 等待用户完成通行密钥验证（第1次）
      await this.executeStep("waiting_passkey_1", async () => {
        await this.waitForPasskeyVerification("第1次验证 - 创建 API");
      });

      // Step 6: 提取 API 密钥
      await this.executeStep("extracting_keys", async () => {
        await this.extractApiKeys();
      });

      // Step 7: 点击编辑权限按钮
      await this.executeStep("clicking_edit", async () => {
        await this.clickEditPermissionButton();
      });

      // Step 8: 等待用户完成通行密钥验证（第2次）
      await this.executeStep("waiting_passkey_2", async () => {
        await this.waitForPasskeyVerification("第2次验证 - 编辑权限");
      });

      // Step 9: 配置 IP 白名单
      await this.executeStep("configuring_ip", async () => {
        await this.configureIpWhitelist();
      });

      // Step 10: 配置权限（勾选合约）
      await this.executeStep("configuring_permissions", async () => {
        await this.configureFuturesPermission();
      });

      // Step 11: 点击保存
      await this.executeStep("clicking_save", async () => {
        await this.clickSaveButton();
      });

      // Step 12: 等待用户完成通行密钥验证（第3次）
      await this.executeStep("waiting_passkey_3", async () => {
        await this.waitForPasskeyVerification("第3次验证 - 保存设置");
      });

      // Step 13: 同步到平台（如果启用）
      if (config.autoSyncToPlatform && config.syncConfig) {
        await this.executeStep("syncing_platform", async () => {
          await this.syncToPlatform();
        });
      }

      // 完成
      this.updateProgress("done", "completed", this.syncedToPlatform ? "API 创建成功并已同步到 DDDD 平台！" : "API 创建成功！");

      if (this.state.extractedKeys && this.onCompleted) {
        this.onCompleted(this.state.extractedKeys, this.syncedToPlatform);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error("[BinanceApiCreator] Error:", errorMsg);

      if (!this.cancelled) {
        this.state.error = errorMsg;
        this.onError?.(
          this.state.currentStep ?? "opening_page",
          errorMsg,
          this.isRecoverableError(errorMsg)
        );
      }
    } finally {
      this.state.isRunning = false;
    }
  }

  /**
   * 取消当前操作
   */
  cancel() {
    console.log("[BinanceApiCreator] Cancelling...");
    this.cancelled = true;
    this.state.isRunning = false;

    // 解除等待用户操作的阻塞
    if (this.userActionResolve) {
      this.userActionResolve();
      this.userActionResolve = null;
    }
  }

  /**
   * 用户完成验证后调用（从 Popup 触发）
   */
  notify2FACompleted() {
    console.log("[BinanceApiCreator] User action completed signal received");
    if (this.userActionResolve) {
      this.userActionResolve();
      this.userActionResolve = null;
    }
  }

  // ==================== 私有方法 ====================

  /**
   * 执行单个步骤
   */
  private async executeStep(step: CreateStep, action: () => Promise<void>): Promise<void> {
    if (this.cancelled) {
      throw new Error("操作已取消");
    }

    this.state.currentStep = step;
    this.updateProgress(step, "in_progress");

    try {
      await action();
      this.updateProgress(step, "completed");
    } catch (error) {
      this.updateProgress(step, "error", error instanceof Error ? error.message : String(error));
      throw error;
    }
  }

  /**
   * 更新进度
   */
  private updateProgress(
    step: CreateStep,
    status: CreateProgress["status"],
    message?: string
  ) {
    const desc = STEP_DESCRIPTIONS[step];
    const progress: CreateProgress = {
      step,
      status,
      message: message ?? desc.zh,
    };

    this.state.progress = progress;
    this.onProgress?.(progress);
  }

  /**
   * 等待页面加载完成
   */
  private async waitForPageReady(): Promise<void> {
    console.log("[BinanceApiCreator] Waiting for page ready...");

    // 等待加载指示器消失
    await DOMUtils.waitForPageStable(B.loadingIndicator, 30000);

    // 等待创建 API 按钮出现
    const createBtn = await DOMUtils.waitForElement(B.createApiButton, 15000);

    if (!createBtn) {
      throw new Error("未找到创建 API 按钮，请确保已登录币安并在 API 管理页面");
    }

    // 额外等待页面稳定
    await DOMUtils.sleep(1000);
  }

  /**
   * 点击创建 API 按钮
   */
  private async clickCreateApiButton(): Promise<void> {
    console.log("[BinanceApiCreator] Clicking create API button...");

    const btn = await DOMUtils.waitForElement(B.createApiButton, 5000);
    if (!btn) {
      throw new Error("未找到创建 API 按钮");
    }

    await DOMUtils.click(btn);
    await DOMUtils.randomDelay(500, 1000);
  }

  /**
   * 点击弹窗中的下一步按钮
   */
  private async clickModalNextButton(): Promise<void> {
    console.log("[BinanceApiCreator] Clicking modal next button...");

    // 等待弹窗出现
    await DOMUtils.sleep(500);

    const nextBtn = await DOMUtils.waitForElement(B.modalNextButton, 5000);
    if (!nextBtn) {
      throw new Error("未找到下一步按钮");
    }

    await DOMUtils.click(nextBtn);
    await DOMUtils.randomDelay(500, 1000);
  }

  /**
   * 填写 API 名称
   */
  private async fillApiName(): Promise<void> {
    console.log("[BinanceApiCreator] Filling API name:", this.config?.apiName);

    const nameInput = await DOMUtils.waitForElement(B.apiNameInput, 5000);
    if (!nameInput) {
      throw new Error("未找到 API 名称输入框");
    }

    await DOMUtils.setInputValue(nameInput, this.config?.apiName ?? "DDDD-API");
    await DOMUtils.randomDelay(300, 500);

    // 点击下一步/确认按钮
    const confirmBtn = await DOMUtils.waitForElement(B.modalNextButton, 3000);
    if (confirmBtn) {
      await DOMUtils.click(confirmBtn);
      await DOMUtils.randomDelay(500, 1000);
    }
  }

  /**
   * 等待用户完成通行密钥验证
   */
  private async waitForPasskeyVerification(description: string): Promise<void> {
    console.log(`[BinanceApiCreator] Waiting for passkey verification: ${description}`);

    this.updateProgress(this.state.currentStep!, "waiting_user", `⏳ 请完成${description}，验证后自动继续...`);

    // 通知 Popup 需要用户操作
    this.onRequire2FA?.("passkey", `请在页面上完成${description}，验证通过后自动继续`);

    // 等待用户完成操作
    await this.waitForUserActionOrAutoDetect();

    await DOMUtils.randomDelay(1000, 2000);
  }

  /**
   * 等待用户操作完成（支持手动通知或自动检测）
   */
  private async waitForUserActionOrAutoDetect(): Promise<void> {
    const userNotifyPromise = new Promise<void>((resolve) => {
      this.userActionResolve = resolve;
    });

    // 自动检测：每秒检查页面变化
    const autoDetectPromise = (async () => {
      const maxWait = 300000; // 最多等待 5 分钟
      const startTime = Date.now();

      while (Date.now() - startTime < maxWait && !this.cancelled) {
        // 检测是否已经显示 API 密钥（第1次验证完成的标志）
        const apiKeyElement = DOMUtils.findAll(B.apiKeyDisplay);
        if (apiKeyElement.length > 0) {
          console.log("[BinanceApiCreator] Auto-detected: API keys displayed");
          return;
        }

        // 检测是否出现编辑权限按钮（另一个验证完成的标志）
        const editBtn = DOMUtils.findAll(B.editPermissionButton);
        if (editBtn.length > 0) {
          console.log("[BinanceApiCreator] Auto-detected: Edit button appeared");
          return;
        }

        // 检测是否出现 IP 输入框（进入编辑模式的标志，第2次验证完成）
        const ipInput = DOMUtils.findAll(B.ipWhitelistInput);
        if (ipInput.length > 0) {
          console.log("[BinanceApiCreator] Auto-detected: IP input appeared");
          return;
        }

        // 检测保存按钮消失或成功提示（第3次验证完成）
        const saveBtn = DOMUtils.findAll(B.saveButton);
        if (saveBtn.length === 0 && this.state.currentStep === "waiting_passkey_3") {
          console.log("[BinanceApiCreator] Auto-detected: Save button gone, verification complete");
          return;
        }

        await DOMUtils.sleep(1000);
      }
    })();

    // 等待任一条件满足
    await Promise.race([userNotifyPromise, autoDetectPromise]);
    this.userActionResolve = null;

    if (this.cancelled) {
      throw new Error("操作已取消");
    }
  }

  /**
   * 提取 API 密钥
   */
  private async extractApiKeys(): Promise<void> {
    console.log("[BinanceApiCreator] Extracting API keys...");

    // 等待页面稳定
    await DOMUtils.sleep(2000);

    let apiKey = "";
    let secretKey = "";

    // 尝试提取 API Key
    const apiKeyElement = await DOMUtils.waitForElement(B.apiKeyDisplay, 10000);
    if (apiKeyElement) {
      apiKey = DOMUtils.getTextContent(apiKeyElement);
    }

    // 尝试提取 Secret Key
    const secretElement = await DOMUtils.waitForElement(B.secretKeyDisplay, 5000);
    if (secretElement) {
      secretKey = DOMUtils.getTextContent(secretElement);
    }

    // 如果没找到，尝试从页面上查找类似密钥格式的文本
    if (!apiKey || !secretKey) {
      const extracted = this.tryExtractFromPage();
      apiKey = apiKey || extracted.apiKey;
      secretKey = secretKey || extracted.secretKey;
    }

    if (!apiKey) {
      throw new Error("未能提取 API 密钥，请手动复制");
    }

    this.state.extractedKeys = {
      apiKey,
      secretKey,
      createdAt: new Date().toISOString(),
    };

    console.log("[BinanceApiCreator] Keys extracted:", {
      apiKey: apiKey.slice(0, 10) + "...",
      hasSecret: !!secretKey,
    });
  }

  /**
   * 尝试从页面内容提取密钥
   */
  private tryExtractFromPage(): { apiKey: string; secretKey: string } {
    let apiKey = "";
    let secretKey = "";

    // 查找可能包含密钥的元素
    const candidates = document.querySelectorAll(
      "span, code, .key-value, [class*='key'], [class*='break-all']"
    );

    for (const el of candidates) {
      const text = el.textContent?.trim() ?? "";

      // API Key 通常是 64 位的字母数字
      if (!apiKey && /^[A-Za-z0-9]{60,70}$/.test(text)) {
        apiKey = text;
      }

      // Secret Key 也是类似格式
      if (!secretKey && /^[A-Za-z0-9]{60,70}$/.test(text) && text !== apiKey) {
        secretKey = text;
      }
    }

    return { apiKey, secretKey };
  }

  /**
   * 点击编辑权限按钮
   */
  private async clickEditPermissionButton(): Promise<void> {
    console.log("[BinanceApiCreator] Clicking edit permission button...");

    const editBtn = await DOMUtils.waitForElement(B.editPermissionButton, 10000);
    if (!editBtn) {
      throw new Error("未找到编辑权限按钮");
    }

    await DOMUtils.click(editBtn);
    await DOMUtils.randomDelay(500, 1000);
  }

  /**
   * 配置 IP 白名单
   */
  private async configureIpWhitelist(): Promise<void> {
    console.log("[BinanceApiCreator] Configuring IP whitelist:", this.config?.ipWhitelist);

    // 第一步：点击 IP 单选按钮（"只访问受信任的IP"）来显示 IP 输入框
    const ipRadio = await DOMUtils.waitForElement(B.ipRadioButton, 5000);
    if (ipRadio) {
      console.log("[BinanceApiCreator] Clicking IP radio button...");
      await DOMUtils.click(ipRadio);
      // 等待 IP 输入框出现
      await DOMUtils.sleep(1000);
    } else {
      console.warn("[BinanceApiCreator] IP radio button not found, trying to find input directly");
    }

    // 第二步：等待并填写 IP 地址
    const ipInput = await DOMUtils.waitForElement(B.ipWhitelistInput, 10000);
    if (!ipInput) {
      throw new Error("未找到 IP 输入框，请确保已点击 IP 限制选项");
    }

    console.log("[BinanceApiCreator] Found IP input, filling value...");
    await DOMUtils.setInputValue(ipInput, this.config?.ipWhitelist ?? "");
    await DOMUtils.randomDelay(300, 500);

    // 第三步：点击 IP 确认按钮
    const confirmBtn = await DOMUtils.waitForElement(B.ipConfirmButton, 5000);
    if (confirmBtn) {
      console.log("[BinanceApiCreator] Clicking IP confirm button...");
      await DOMUtils.click(confirmBtn);
      await DOMUtils.randomDelay(500, 1000);
    } else {
      console.warn("[BinanceApiCreator] IP confirm button not found");
    }
  }

  /**
   * 配置合约权限
   */
  private async configureFuturesPermission(): Promise<void> {
    console.log("[BinanceApiCreator] Configuring futures permission...");

    if (!this.config?.permissions.enableFutures) {
      console.log("[BinanceApiCreator] Futures not enabled, skipping");
      return;
    }

    const checkbox = await DOMUtils.waitForElement(B.futuresCheckbox, 5000);
    if (checkbox) {
      await DOMUtils.click(checkbox);
      await DOMUtils.randomDelay(300, 500);
    } else {
      console.warn("[BinanceApiCreator] Futures checkbox not found");
    }
  }

  /**
   * 点击保存按钮
   */
  private async clickSaveButton(): Promise<void> {
    console.log("[BinanceApiCreator] Clicking save button...");

    const saveBtn = await DOMUtils.waitForElement(B.saveButton, 5000);
    if (!saveBtn) {
      throw new Error("未找到保存按钮");
    }

    await DOMUtils.click(saveBtn);
    await DOMUtils.randomDelay(500, 1000);
  }

  /**
   * 同步到平台
   */
  private async syncToPlatform(): Promise<void> {
    console.log("[BinanceApiCreator] Syncing to platform...");

    if (!this.state.extractedKeys || !this.config?.syncConfig) {
      throw new Error("缺少必要的同步信息");
    }

    // 通过消息发送给 Background Script 处理
    const message = {
      type: "SYNC_API_TO_PLATFORM",
      payload: {
        exchangePlatform: "Binance",
        apiKey: this.state.extractedKeys.apiKey,
        secret: this.state.extractedKeys.secretKey,
        name: this.config.syncConfig.name,
        ip: this.config.ipWhitelist,
        positionSideDual: this.config.syncConfig.positionSideDual,
        isInvitee: this.config.syncConfig.isInvitee,
      },
    };

    // 发送给 Background
    const response = await chrome.runtime.sendMessage(message);

    if (!response?.success) {
      throw new Error(response?.message ?? "同步到平台失败");
    }

    // 同步成功
    this.syncedToPlatform = true;
    console.log("[BinanceApiCreator] Successfully synced to platform");
  }

  /**
   * 判断错误是否可恢复
   */
  private isRecoverableError(error: string): boolean {
    const recoverablePatterns = ["未找到", "超时", "网络", "请稍后"];
    return recoverablePatterns.some((p) => error.includes(p));
  }
}
