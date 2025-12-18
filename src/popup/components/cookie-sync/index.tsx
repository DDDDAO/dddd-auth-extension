/**
 * Cookie 同步功能组件
 * 重构自原有的 Popup 功能
 */

import { useState, useEffect } from "react";
import { AuthService } from "@/services/auth";
import { DDCookie, EnumPlatform, Session } from "@/types/auth";
import { AuthMethodsList } from "../auth-methods-list";
import { BackgroundFetchedCookiesOrJwtTokenList } from "../background-fetched-cookies-list";
import { Alert } from "../alert";

interface AlertState {
  show: boolean;
  title: string;
  message: string;
  type: "confirm" | "info" | "error";
  onConfirm?: () => void;
}

interface CookieSyncProps {
  session: Session;
}

export function CookieSync({ session }: CookieSyncProps) {
  const [authMethods, setAuthMethods] = useState<DDCookie[]>([]);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [alert, setAlert] = useState<AlertState>({
    show: false,
    title: "",
    message: "",
    type: "info",
  });

  useEffect(() => {
    fetchAuthMethods();
  }, []);

  const showAlert = (alert: Omit<AlertState, "show">) => {
    setAlert({ ...alert, show: true });
  };

  const hideAlert = () => {
    setAlert((prev) => ({ ...prev, show: false }));
  };

  const fetchAuthMethods = async () => {
    const response = await AuthService.getAuthMethods();
    if (response?.success) {
      setAuthMethods(response.data);
    }
  };

  const handleDelete = async (id: number, platform: EnumPlatform) => {
    showAlert({
      title: "确认删除",
      message: "确定要删除此认证方法吗？",
      type: "confirm",
      onConfirm: async () => {
        setActionLoading(id);
        try {
          const success = await AuthService.deleteAuthMethod(id, platform);
          if (success) {
            await fetchAuthMethods();
            showAlert({
              title: "成功",
              message: "认证方法删除成功",
              type: "info",
            });
          } else {
            showAlert({
              title: "错误",
              message: "删除认证方法失败",
              type: "error",
            });
          }
        } catch (err) {
          showAlert({
            title: "错误",
            message: "删除认证方法时发生错误",
            type: "error",
          });
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <BackgroundFetchedCookiesOrJwtTokenList authMethods={authMethods} />

      <AuthMethodsList
        methods={authMethods}
        actionLoading={actionLoading}
        onUpdate={() => {}}
        onDelete={handleDelete}
      />

      {alert.show && (
        <Alert
          title={alert.title}
          message={alert.message}
          type={alert.type}
          onConfirm={alert.onConfirm}
          onCancel={hideAlert}
          onClose={hideAlert}
        />
      )}
    </div>
  );
}
