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
    <div className="grid gap-6">
      <div className="flex justify-left">
        <img src="/logo-text.svg" alt="logo" className="w-24" />
      </div>
      <div className="flex flex-col space-y-2 text-center font-theo">
        <h1 className="text-lg font-semibold tracking-tight md:text-2xl">
          使用邮箱登录
        </h1>
        <p className="text-xs text-muted-foreground md:text-sm">
          输入您的邮箱和密码以登录。
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">邮箱</Label>
          <Input
            type="email"
            id="email"
            value={email}
            placeholder="emial@example.com"
            onChange={onEmailChange}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">密码</Label>
          <Input
            type="password"
            id="password"
            value={password}
            placeholder="password"
            onChange={onPasswordChange}
            required
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button
          type="submit"
          className="w-full"
          loading={loading}
          disabled={loading}
        >
          登录
        </Button>
      </form>
    </div>
  );
}
