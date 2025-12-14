/**
 * DOM 操作工具类
 * 提供等待元素、点击、输入等操作的封装
 */

export class DOMUtils {
  /**
   * 等待元素出现
   * @param selectors 选择器数组，按优先级尝试
   * @param timeout 超时时间（毫秒）
   * @param container 搜索容器，默认为 document
   */
  static async waitForElement(
    selectors: readonly string[],
    timeout = 10000,
    container: Document | Element = document
  ): Promise<Element | null> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      for (const selector of selectors) {
        try {
          // 处理 :contains() 伪选择器
          if (selector.includes(":contains(")) {
            const element = this.findByContains(selector, container);
            if (element) return element;
          } else {
            const element = container.querySelector(selector);
            if (element && this.isVisible(element)) {
              return element;
            }
          }
        } catch (e) {
          // 无效选择器，跳过
          console.debug(`[DOMUtils] Invalid selector: ${selector}`);
        }
      }
      await this.sleep(200);
    }

    console.warn(`[DOMUtils] Timeout waiting for element: ${selectors.join(", ")}`);
    return null;
  }

  /**
   * 等待元素消失
   */
  static async waitForElementGone(
    selectors: readonly string[],
    timeout = 10000,
    container: Document | Element = document
  ): Promise<boolean> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      let found = false;
      for (const selector of selectors) {
        try {
          const element = container.querySelector(selector);
          if (element && this.isVisible(element)) {
            found = true;
            break;
          }
        } catch {
          // 忽略
        }
      }
      if (!found) return true;
      await this.sleep(200);
    }
    return false;
  }

  /**
   * 处理 :contains() 选择器
   * 格式：tag:contains("text") 或 tag.class:contains("text")
   */
  private static findByContains(
    selector: string,
    container: Document | Element
  ): Element | null {
    const match = selector.match(/^(.+):contains\(["'](.+)["']\)$/);
    if (!match) return null;

    const [, baseSelector, text] = match;
    const elements = container.querySelectorAll(baseSelector);

    for (const el of elements) {
      if (el.textContent?.includes(text) && this.isVisible(el)) {
        return el;
      }
    }
    return null;
  }

  /**
   * 检查元素是否可见
   */
  static isVisible(element: Element): boolean {
    if (!(element instanceof HTMLElement)) return true;

    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }

    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  /**
   * 模拟真实点击
   */
  static async click(element: Element, options?: { delay?: number }): Promise<void> {
    if (!(element instanceof HTMLElement)) {
      throw new Error("Element is not clickable");
    }

    // 滚动到元素可见
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    await this.sleep(options?.delay ?? 100);

    // 触发悬停事件
    element.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    await this.sleep(50);

    // 触发点击
    element.focus();
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
    element.click();

    await this.sleep(100);
  }

  /**
   * 模拟输入文本
   */
  static async typeText(
    element: Element,
    text: string,
    options?: { clearFirst?: boolean; delay?: number }
  ): Promise<void> {
    if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
      throw new Error("Element is not a text input");
    }

    element.focus();
    await this.sleep(50);

    // 清空现有内容
    if (options?.clearFirst !== false) {
      element.value = "";
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // 逐字符输入（更真实）
    const charDelay = options?.delay ?? 20;
    for (const char of text) {
      element.value += char;
      element.dispatchEvent(new KeyboardEvent("keydown", { key: char, bubbles: true }));
      element.dispatchEvent(new KeyboardEvent("keypress", { key: char, bubbles: true }));
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent("keyup", { key: char, bubbles: true }));
      await this.sleep(charDelay);
    }

    // 触发 change 事件
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.blur();
  }

  /**
   * 快速设置输入框值（不模拟逐字输入）
   */
  static async setInputValue(element: Element, value: string): Promise<void> {
    if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
      throw new Error("Element is not a text input");
    }

    element.focus();

    // 使用 Object.getOwnPropertyDescriptor 来正确设置 React 受控组件的值
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set;

    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(element, value);
    } else {
      element.value = value;
    }

    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));

    await this.sleep(100);
  }

  /**
   * 设置复选框状态
   */
  static async setCheckbox(element: Element, checked: boolean): Promise<void> {
    if (!(element instanceof HTMLInputElement) || element.type !== "checkbox") {
      throw new Error("Element is not a checkbox");
    }

    if (element.checked !== checked) {
      await this.click(element);
    }
  }

  /**
   * 获取元素文本内容
   */
  static getTextContent(element: Element | null): string {
    if (!element) return "";
    return element.textContent?.trim() ?? "";
  }

  /**
   * 获取输入框的值
   */
  static getInputValue(element: Element | null): string {
    if (!element) return "";
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      return element.value;
    }
    return "";
  }

  /**
   * 查找所有匹配的元素
   */
  static findAll(selectors: readonly string[], container: Document | Element = document): Element[] {
    const results: Element[] = [];

    for (const selector of selectors) {
      try {
        if (selector.includes(":contains(")) {
          const match = selector.match(/^(.+):contains\(["'](.+)["']\)$/);
          if (match) {
            const [, baseSelector, text] = match;
            const elements = container.querySelectorAll(baseSelector);
            for (const el of elements) {
              if (el.textContent?.includes(text) && this.isVisible(el)) {
                results.push(el);
              }
            }
          }
        } else {
          const elements = container.querySelectorAll(selector);
          for (const el of elements) {
            if (this.isVisible(el)) {
              results.push(el);
            }
          }
        }
      } catch {
        // 忽略无效选择器
      }
    }

    return results;
  }

  /**
   * 等待页面稳定（无加载指示器）
   */
  static async waitForPageStable(
    loadingSelectors: readonly string[],
    timeout = 30000
  ): Promise<boolean> {
    return this.waitForElementGone(loadingSelectors, timeout);
  }

  /**
   * 截取元素截图（用于调试）
   */
  static async captureElement(element: Element): Promise<string | null> {
    try {
      // 使用 html2canvas 或类似库
      // 这里返回 null，实际实现需要引入额外库
      return null;
    } catch {
      return null;
    }
  }

  /**
   * 睡眠
   */
  static sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * 随机延迟（模拟人类行为）
   */
  static randomDelay(minMs: number, maxMs: number): Promise<void> {
    const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return this.sleep(delay);
  }

  /**
   * 监听 DOM 变化
   */
  static observeDOM(
    target: Node,
    callback: (mutations: MutationRecord[]) => void,
    options?: MutationObserverInit
  ): MutationObserver {
    const observer = new MutationObserver(callback);
    observer.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      ...options,
    });
    return observer;
  }
}
