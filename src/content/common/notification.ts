/**
 * 页面内通知组件
 * 用于在交易所页面显示操作提示
 */

export interface NotificationOptions {
  type: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
  duration?: number; // 毫秒，0 表示不自动关闭
  position?: "top-right" | "top-center" | "bottom-right";
}

class PageNotification {
  private container: HTMLElement | null = null;
  private notifications: Map<string, HTMLElement> = new Map();

  /**
   * 初始化通知容器
   */
  private ensureContainer(): HTMLElement {
    if (this.container && document.body.contains(this.container)) {
      return this.container;
    }

    this.container = document.createElement("div");
    this.container.id = "dddd-notification-container";
    this.container.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;

    document.body.appendChild(this.container);
    return this.container;
  }

  /**
   * 显示通知
   */
  show(options: NotificationOptions): string {
    const container = this.ensureContainer();
    const id = `notification-${Date.now()}`;

    const colors = {
      info: { bg: "#e3f2fd", border: "#2196f3", icon: "ℹ️" },
      success: { bg: "#e8f5e9", border: "#4caf50", icon: "✅" },
      warning: { bg: "#fff3e0", border: "#ff9800", icon: "⚠️" },
      error: { bg: "#ffebee", border: "#f44336", icon: "❌" },
    };

    const color = colors[options.type];

    const notification = document.createElement("div");
    notification.id = id;
    notification.style.cssText = `
      background: ${color.bg};
      border: 2px solid ${color.border};
      border-radius: 8px;
      padding: 12px 16px;
      min-width: 280px;
      max-width: 400px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      pointer-events: auto;
      animation: slideIn 0.3s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    notification.innerHTML = `
      <style>
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(100%); opacity: 0; }
        }
      </style>
      <div style="display: flex; align-items: flex-start; gap: 10px;">
        <span style="font-size: 18px;">${color.icon}</span>
        <div style="flex: 1;">
          <div style="font-weight: 600; color: #333; margin-bottom: 4px; font-size: 14px;">
            ${options.title}
          </div>
          <div style="color: #666; font-size: 13px; line-height: 1.4;">
            ${options.message}
          </div>
        </div>
        <button style="
          background: none;
          border: none;
          cursor: pointer;
          padding: 0;
          font-size: 16px;
          color: #999;
          line-height: 1;
        ">×</button>
      </div>
    `;

    // 关闭按钮点击事件
    const closeBtn = notification.querySelector("button");
    closeBtn?.addEventListener("click", () => this.hide(id));

    container.appendChild(notification);
    this.notifications.set(id, notification);

    // 自动关闭
    if (options.duration !== 0) {
      const duration = options.duration ?? 5000;
      setTimeout(() => this.hide(id), duration);
    }

    return id;
  }

  /**
   * 隐藏通知
   */
  hide(id: string): void {
    const notification = this.notifications.get(id);
    if (!notification) return;

    notification.style.animation = "slideOut 0.3s ease forwards";
    setTimeout(() => {
      notification.remove();
      this.notifications.delete(id);
    }, 300);
  }

  /**
   * 显示信息通知
   */
  info(title: string, message: string, duration?: number): string {
    return this.show({ type: "info", title, message, duration });
  }

  /**
   * 显示成功通知
   */
  success(title: string, message: string, duration?: number): string {
    return this.show({ type: "success", title, message, duration });
  }

  /**
   * 显示警告通知
   */
  warning(title: string, message: string, duration?: number): string {
    return this.show({ type: "warning", title, message, duration });
  }

  /**
   * 显示错误通知
   */
  error(title: string, message: string, duration?: number): string {
    return this.show({ type: "error", title, message, duration });
  }

  /**
   * 更新通知内容
   */
  update(id: string, options: Partial<NotificationOptions>): void {
    const notification = this.notifications.get(id);
    if (!notification) return;

    if (options.message) {
      const messageEl = notification.querySelector(
        'div[style*="color: #666"]'
      );
      if (messageEl) {
        messageEl.textContent = options.message;
      }
    }

    if (options.title) {
      const titleEl = notification.querySelector('div[style*="font-weight: 600"]');
      if (titleEl) {
        titleEl.textContent = options.title;
      }
    }
  }

  /**
   * 清除所有通知
   */
  clearAll(): void {
    this.notifications.forEach((_, id) => this.hide(id));
  }
}

// 导出单例
export const pageNotification = new PageNotification();
