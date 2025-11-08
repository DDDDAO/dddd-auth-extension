import { useState, useEffect } from "react";
import { AuthService } from "../services/auth";
import { DDCookie, EnumPlatform, Session } from "../types/auth";
import { Alert } from "./components/alert";
import { Button } from "../components/ui/button";
import { LoginForm } from "./components/login-form";
import { AuthMethodsList } from "./components/auth-methods-list";
import { LoaderIcon } from "lucide-react";
import { BackgroundFetchedCookiesOrJwtTokenList } from "./components/background-fetched-cookies-list";

interface AlertState {
  show: boolean;
  title: string;
  message: string;
  type: "confirm" | "info" | "error";
  onConfirm?: () => void;
}

export default function Popup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [authMethods, setAuthMethods] = useState<DDCookie[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [alert, setAlert] = useState<AlertState>({
    show: false,
    title: "",
    message: "",
    type: "info",
  });

  useEffect(() => {
    checkSession();
  }, []);

  const showAlert = (alert: Omit<AlertState, "show">) => {
    setAlert({ ...alert, show: true });
  };

  const hideAlert = () => {
    setAlert((prev) => ({ ...prev, show: false }));
  };

  const checkSession = async () => {
    const sessionData = await AuthService.getCurrentSession();
    setSession(sessionData);
    if (sessionData) {
      fetchAuthMethods();
    }
    setLoading(false);
  };

  const fetchAuthMethods = async () => {
    const response = await AuthService.getAuthMethods();
    if (response?.success) {
      setAuthMethods(response.data);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const success = await AuthService.login({ email, password });
      console.log("[Popup] Login response:", success);
      if (success) {
        const sessionData = await AuthService.getCurrentSession();
        if (sessionData) {
          setSession(sessionData);
          setEmail("");
          setPassword("");
          fetchAuthMethods();
        } else {
          setError("登录成功但获取会话数据失败。");
        }
      } else {
        setError("登录失败。请检查您的凭据。");
      }
    } catch (err) {
      setError("登录过程中发生错误。");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    showAlert({
      title: "确认退出",
      message: "确定要退出登录吗？",
      type: "confirm",
      onConfirm: async () => {
        setLoading(true);
        try {
          const success = await AuthService.logout();
          if (success) {
            setSession(null);
            setAuthMethods([]);
          } else {
            showAlert({
              title: "错误",
              message: "退出登录失败",
              type: "error",
            });
          }
        } catch (err) {
          showAlert({
            title: "错误",
            message: "退出登录时发生错误",
            type: "error",
          });
        } finally {
          setLoading(false);
        }
      },
    });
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
            message:
              "删除认证方法时发生错误",
            type: "error",
          });
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  return (
    <div className="min-w-[400px] p-8">
      {loading ? (
        <div className="flex justify-center items-center h-32">
          <div className="translate-x-1">
            <LoaderIcon className="mr-2 size-4 animate-spin" />
          </div>
        </div>
      ) : session ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p>
              欢迎，
              <span className="text-lg font-semibold">
                {session.user.email}
              </span>
            </p>
            <Button variant="destructive" size={"xs"} onClick={handleLogout}>
              退出登录
            </Button>
          </div>

          <BackgroundFetchedCookiesOrJwtTokenList authMethods={authMethods} />

          <AuthMethodsList
            methods={authMethods}
            actionLoading={actionLoading}
            onUpdate={() => {}}
            onDelete={handleDelete}
          />
        </div>
      ) : (
        <LoginForm
          email={email}
          password={password}
          error={error}
          loading={loading}
          onEmailChange={(e) => setEmail(e.target.value)}
          onPasswordChange={(e) => setPassword(e.target.value)}
          onSubmit={handleLogin}
        />
      )}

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
