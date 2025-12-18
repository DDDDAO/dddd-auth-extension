import { useState, useEffect } from "react";
import { AuthService } from "../services/auth";
import { Session } from "../types/auth";
import { Alert } from "./components/alert";
import { Button } from "../components/ui/button";
import { LoginForm } from "./components/login-form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { CookieSync } from "./components/cookie-sync";
import { ApiManager } from "./components/api-manager";
import { LoaderIcon, Cookie, Key, LogOut } from "lucide-react";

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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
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
    setLoading(false);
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

  return (
    <div className="w-[700px] max-h-[600px] overflow-auto hide-scrollbar">
      <div className="p-4">
        {loading ? (
          <div className="flex flex-col justify-center items-center h-48 space-y-4">
            <LoaderIcon className="size-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">加载中...</p>
          </div>
        ) : session ? (
          <div className="space-y-4 animate-in fade-in duration-300">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b">
              <div className="flex items-center gap-3">
                <img src="/logo-text.svg" alt="Logo" className="h-7" />
                <div className="flex flex-col">
                  <p className="text-xs text-muted-foreground">欢迎回来</p>
                  <p className="text-sm font-semibold truncate max-w-[180px]" title={session.user.email}>
                    {session.user.email}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="w-4 h-4 mr-1.5" />
                退出
              </Button>
            </div>

            {/* Tabs */}
            <Tabs defaultValue="cookie-sync" className="w-full">
              <TabsList className="grid w-full grid-cols-2 h-10">
                <TabsTrigger value="cookie-sync" className="flex items-center gap-1.5 text-sm">
                  <Cookie className="w-4 h-4" />
                  Cookie 同步
                </TabsTrigger>
                <TabsTrigger value="api-manager" className="flex items-center gap-1.5 text-sm">
                  <Key className="w-4 h-4" />
                  API 管理
                </TabsTrigger>
              </TabsList>

              <TabsContent value="cookie-sync" className="mt-4">
                <CookieSync session={session} />
              </TabsContent>

              <TabsContent value="api-manager" className="mt-4">
                <ApiManager session={session} />
              </TabsContent>
            </Tabs>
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
    </div>
  );
}
