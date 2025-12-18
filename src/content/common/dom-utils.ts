/**
 * DOM 操作工具函数
 */

/**
 * 等待元素出现
 */
export async function waitForElement<T extends Element = HTMLElement>(
  selector: string,
  options: {
    timeout?: number;
    parent?: Element | Document;
    visible?: boolean;
  } = {}
): Promise<T> {
  const { timeout = 10000, parent = document, visible = true } = options;

  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkElement = () => {
      const element = parent.querySelector<T>(selector);

      if (element) {
        if (!visible || isElementVisible(element)) {
          resolve(element);
          return;
        }
      }

      if (Date.now() - startTime > timeout) {
        reject(new Error(`Element not found: ${selector} (timeout: ${timeout}ms)`));
        return;
      }

      requestAnimationFrame(checkElement);
    };

    checkElement();
  });
}

/**
 * 等待元素消失
 */
export async function waitForElementToDisappear(
  selector: string,
  options: {
    timeout?: number;
    parent?: Element | Document;
  } = {}
): Promise<void> {
  const { timeout = 30000, parent = document } = options;

  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkElement = () => {
      const element = parent.querySelector(selector);

      if (!element) {
        resolve();
        return;
      }

      if (Date.now() - startTime > timeout) {
        reject(new Error(`Element still exists: ${selector} (timeout: ${timeout}ms)`));
        return;
      }

      requestAnimationFrame(checkElement);
    };

    checkElement();
  });
}

/**
 * 检查元素是否可见
 */
export function isElementVisible(element: Element): boolean {
  if (!(element instanceof HTMLElement)) return false;

  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * 模拟用户输入
 */
export function simulateInput(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  // 聚焦元素
  element.focus();

  // 清空现有值
  element.value = "";

  // 触发 input 事件前设置值
  element.value = value;

  // 创建并分发事件
  const inputEvent = new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    data: value,
  });
  element.dispatchEvent(inputEvent);

  // 触发 change 事件
  const changeEvent = new Event("change", { bubbles: true });
  element.dispatchEvent(changeEvent);
}

/**
 * 模拟点击
 */
export function simulateClick(element: Element): void {
  if (element instanceof HTMLElement) {
    element.focus();
  }

  const mouseDown = new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window,
  });
  element.dispatchEvent(mouseDown);

  const mouseUp = new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window,
  });
  element.dispatchEvent(mouseUp);

  const click = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window,
  });
  element.dispatchEvent(click);
}

/**
 * 延迟函数
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 重试函数
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    delayMs?: number;
    onError?: (error: Error, attempt: number) => void;
  } = {}
): Promise<T> {
  const { maxAttempts = 3, delayMs = 1000, onError } = options;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      onError?.(lastError, attempt);

      if (attempt < maxAttempts) {
        await delay(delayMs);
      }
    }
  }

  throw lastError;
}

/**
 * 查找包含特定文本的元素
 */
export function findElementByText(
  selector: string,
  text: string,
  options: {
    exact?: boolean;
    parent?: Element | Document;
  } = {}
): Element | null {
  const { exact = false, parent = document } = options;

  const elements = parent.querySelectorAll(selector);

  for (const element of elements) {
    const elementText = element.textContent?.trim() || "";

    if (exact) {
      if (elementText === text) return element;
    } else {
      if (elementText.includes(text)) return element;
    }
  }

  return null;
}

/**
 * 创建 MutationObserver 监听器
 */
export function createObserver(
  callback: (mutations: MutationRecord[]) => void,
  options: {
    target?: Element;
    config?: MutationObserverInit;
  } = {}
): MutationObserver {
  const {
    target = document.body,
    config = { childList: true, subtree: true },
  } = options;

  const observer = new MutationObserver(callback);
  observer.observe(target, config);

  return observer;
}
