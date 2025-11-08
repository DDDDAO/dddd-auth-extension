import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";

interface LoginFormProps {
  email: string;
  password: string;
  error: string;
  loading: boolean;
  onEmailChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPasswordChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function LoginForm({
  email,
  password,
  error,
  loading,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: LoginFormProps) {
  return (
    <div className="grid gap-6 animate-in fade-in duration-300">
      <div className="flex justify-center">
        <img
          src="/logo-text.svg"
          alt="logo"
          className="w-32 transition-transform hover:scale-105"
        />
      </div>
      <div className="flex flex-col space-y-3 text-center">
        <h1 className="text-xl font-bold tracking-tight">
          使用邮箱登录
        </h1>
        <p className="text-sm text-muted-foreground">
          输入您的邮箱和密码以登录
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium">
            邮箱
          </Label>
          <Input
            type="email"
            id="email"
            value={email}
            placeholder="email@example.com"
            onChange={onEmailChange}
            required
            className="transition-all focus:ring-2"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-sm font-medium">
            密码
          </Label>
          <Input
            type="password"
            id="password"
            value={password}
            placeholder="输入密码"
            onChange={onPasswordChange}
            required
            className="transition-all focus:ring-2"
          />
        </div>
        {error && (
          <div className="rounded-md bg-destructive/10 p-3 animate-in fade-in slide-in-from-top-1 duration-300">
            <p className="text-sm text-destructive font-medium">{error}</p>
          </div>
        )}
        <Button
          type="submit"
          className="w-full transition-all hover:shadow-lg"
          loading={loading}
          disabled={loading}
        >
          登录
        </Button>
      </form>
    </div>
  );
}
