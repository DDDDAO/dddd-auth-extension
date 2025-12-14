/**
 * 自动化 API 创建组件
 * 提供配置表单、进度显示、结果展示
 */

import { useState, useEffect, useCallback } from "react";
import {
  EXCHANGE_CONFIGS,
  ExchangePlatform,
  CreateProgress,
  CreateStep,
} from "@/types/exchange";
import { AutoCreateConfig, STEP_DESCRIPTIONS } from "@/types/content-script";
import { ExchangeService } from "@/services/exchange";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  BotIcon,
  PlayIcon,
  StopCircleIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  LoaderIcon,
  KeyIcon,
  CopyIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// 步骤进度百分比映射（与新流程对应）
const STEP_PROGRESS: Record<CreateStep, number> = {
  opening_page: 5,
  clicking_create: 10,
  clicking_next: 15,
  filling_name: 20,
  waiting_passkey_1: 30,
  extracting_keys: 40,
  clicking_edit: 50,
  waiting_passkey_2: 60,
  configuring_ip: 70,
  configuring_permissions: 75,
  clicking_save: 80,
  waiting_passkey_3: 90,
  syncing_platform: 95,
  done: 100,
};

interface AutoCreateState {
  isRunning: boolean;
  tabId: number | null;
  config: AutoCreateConfig | null;
  progress: CreateProgress | null;
  error: string | null;
  extractedKeys: {
    apiKey: string;
    secretKey: string;
    createdAt: string;
  } | null;
  contentScriptReady: boolean;
  syncedToPlatform: boolean; // 是否已同步到 DDDD 平台
}

interface AutoCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function AutoCreateDialog({ open, onOpenChange, onSuccess }: AutoCreateDialogProps) {
  // 表单状态
  const [exchange, setExchange] = useState<ExchangePlatform>("Binance");
  const [apiName, setApiName] = useState("DDDD-API");
  // 只保留读取和合约权限，默认勾选
  const [permissions, setPermissions] = useState({
    enableReading: true,
    enableFutures: true,
  });
  const [autoSync, setAutoSync] = useState(true);
  const [syncName, setSyncName] = useState("币安主账户");
  const [positionSideDual, setPositionSideDual] = useState(true);
  const [isInvitee, setIsInvitee] = useState(false);

  // 系统分配的 IP（自动获取，不需要用户输入）
  const [systemIp, setSystemIp] = useState<string | null>(null);
  const [loadingIp, setLoadingIp] = useState(false);
  const [ipError, setIpError] = useState<string | null>(null);

  // 运行状态
  const [state, setState] = useState<AutoCreateState>({
    isRunning: false,
    tabId: null,
    config: null,
    progress: null,
    error: null,
    extractedKeys: null,
    contentScriptReady: false,
    syncedToPlatform: false,
  });

  // 自动获取系统分配的 IP
  const loadSystemIp = useCallback(async () => {
    setLoadingIp(true);
    setIpError(null);
    try {
      const ip = await ExchangeService.getSuggestedIp();
      if (ip) {
        setSystemIp(ip);
      } else {
        setIpError("无法获取服务器 IP，请稍后重试");
      }
    } catch (error) {
      console.error("Failed to load system IP:", error);
      setIpError("获取服务器 IP 失败");
    } finally {
      setLoadingIp(false);
    }
  }, []);

  // 打开弹窗时自动获取 IP
  useEffect(() => {
    if (open && !systemIp && !loadingIp) {
      loadSystemIp();
    }
  }, [open, systemIp, loadingIp, loadSystemIp]);

  // 监听 Background 状态更新
  useEffect(() => {
    const handleMessage = (message: { type: string; payload: AutoCreateState }) => {
      if (message.type === "AUTO_CREATE_STATE_UPDATED") {
        setState(message.payload);

        // 创建完成时通知父组件
        if (message.payload.progress?.step === "done" && message.payload.extractedKeys) {
          onSuccess?.();
        }
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    // 获取初始状态
    chrome.runtime.sendMessage({ type: "GET_AUTO_CREATE_STATE" }, (response) => {
      if (response) {
        setState(response);
      }
    });

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [onSuccess]);

  // 开始自动创建
  const handleStart = async () => {
    if (!systemIp) {
      toast.error("正在获取服务器 IP，请稍候...");
      loadSystemIp();
      return;
    }

    const config: AutoCreateConfig = {
      exchange,
      apiName: apiName.trim() || "DDDD-API",
      ipWhitelist: systemIp,
      permissions,
      autoSyncToPlatform: autoSync,
      syncConfig: autoSync
        ? {
            name: syncName.trim() || "自动创建的 API",
            positionSideDual,
            isInvitee,
          }
        : undefined,
    };

    try {
      const response = await chrome.runtime.sendMessage({
        type: "START_AUTO_CREATE_FROM_POPUP",
        payload: config,
      });

      if (!response?.success) {
        toast.error(response?.error || "启动失败");
      }
    } catch (error) {
      toast.error("启动自动创建失败");
    }
  };

  // 取消
  const handleCancel = async () => {
    try {
      await chrome.runtime.sendMessage({ type: "CANCEL_AUTO_CREATE_FROM_POPUP" });
      toast.info("已取消自动创建");
    } catch (error) {
      console.error("Cancel error:", error);
    }
  };

  // 通知 2FA 完成
  const handle2FAComplete = async () => {
    try {
      await chrome.runtime.sendMessage({ type: "USER_2FA_COMPLETED_FROM_POPUP" });
    } catch (error) {
      console.error("2FA complete error:", error);
    }
  };

  // 复制密钥
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success(`${label} 已复制`);
    });
  };

  // 重置状态，重新开始
  const handleReset = async () => {
    // 先重置本地状态（立即响应 UI）
    setState({
      isRunning: false,
      tabId: null,
      config: null,
      progress: null,
      error: null,
      extractedKeys: null,
      contentScriptReady: false,
      syncedToPlatform: false,
    });

    // 然后通知 background 重置状态（异步，不阻塞）
    chrome.runtime.sendMessage({ type: "RESET_AUTO_CREATE_STATE" }).catch(() => {
      // 忽略错误，可能 content script 已卸载
    });
  };

  // 获取当前进度
  const currentProgress = state.progress ? STEP_PROGRESS[state.progress.step] : 0;

  // 支持自动创建的交易所
  const supportedExchanges = EXCHANGE_CONFIGS.filter((c) => c.supportsAutoCreate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BotIcon className="size-5 text-primary" />
            自动化创建 API
          </DialogTitle>
          <DialogDescription>
            自动在交易所创建 API Key 并同步到平台
          </DialogDescription>
        </DialogHeader>

        {/* 错误提示 */}
        {state.error && !state.isRunning && (
          <Alert variant="destructive">
            <AlertCircleIcon className="size-4" />
            <AlertTitle>创建失败</AlertTitle>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {/* 创建成功显示密钥 */}
        {state.extractedKeys && !state.isRunning && (
          <div className="space-y-4">
            <Alert>
              <CheckCircle2Icon className="size-4 text-green-500" />
              <AlertTitle>API 创建成功！</AlertTitle>
              <AlertDescription>
                请妥善保管 Secret Key，关闭后将无法再次查看
              </AlertDescription>
            </Alert>

            {/* 同步成功提示 */}
            {state.syncedToPlatform && (
              <Alert className="border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/50">
                <CheckCircle2Icon className="size-4 text-blue-500" />
                <AlertTitle className="text-blue-700 dark:text-blue-300">已同步到 DDDD 平台</AlertTitle>
                <AlertDescription className="text-blue-600 dark:text-blue-400">
                  API 已成功添加到您的 DDDD 账户，可直接用于跟单
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-3 p-4 rounded-lg bg-muted">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">API Key</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2 bg-background rounded text-xs break-all">
                    {state.extractedKeys.apiKey}
                  </code>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => copyToClipboard(state.extractedKeys!.apiKey, "API Key")}
                  >
                    <CopyIcon className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Secret Key</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2 bg-background rounded text-xs break-all">
                    {state.extractedKeys.secretKey}
                  </code>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => copyToClipboard(state.extractedKeys!.secretKey, "Secret Key")}
                  >
                    <CopyIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={handleReset}>
                创建新的 API
              </Button>
              <Button onClick={() => onOpenChange(false)}>完成</Button>
            </DialogFooter>
          </div>
        )}

        {/* 运行中显示进度 */}
        {state.isRunning && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>{state.progress?.message || "准备中..."}</span>
                <span className="text-muted-foreground">{currentProgress}%</span>
              </div>
              <Progress value={currentProgress} />
            </div>

            {/* 2FA 等待提示 */}
            {state.progress?.status === "waiting_user" && (
              <Alert>
                <ShieldCheckIcon className="size-4 text-yellow-500" />
                <AlertTitle>等待安全验证</AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>请在浏览器中完成 2FA 安全验证</p>
                  <Button size="sm" onClick={handle2FAComplete}>
                    我已完成验证
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* 步骤列表 */}
            <div className="space-y-1 text-xs">
              {(Object.keys(STEP_DESCRIPTIONS) as CreateStep[]).map((step) => {
                const desc = STEP_DESCRIPTIONS[step];
                const isCurrent = state.progress?.step === step;
                const isCompleted =
                  state.progress &&
                  STEP_PROGRESS[state.progress.step] > STEP_PROGRESS[step];
                const isError =
                  isCurrent && state.progress?.status === "error";

                return (
                  <div
                    key={step}
                    className={cn(
                      "flex items-center gap-2 py-1 px-2 rounded",
                      isCurrent && "bg-primary/10 font-medium",
                      isCompleted && "text-muted-foreground"
                    )}
                  >
                    {isCompleted && (
                      <CheckCircle2Icon className="size-3 text-green-500" />
                    )}
                    {isCurrent && !isError && (
                      <LoaderIcon className="size-3 animate-spin" />
                    )}
                    {isError && (
                      <AlertCircleIcon className="size-3 text-red-500" />
                    )}
                    {!isCompleted && !isCurrent && (
                      <div className="size-3 rounded-full border" />
                    )}
                    <span>{desc.zh}</span>
                  </div>
                );
              })}
            </div>

            <DialogFooter>
              <Button variant="destructive" onClick={handleCancel}>
                <StopCircleIcon className="size-4 mr-1" />
                取消
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* 配置表单 */}
        {!state.isRunning && !state.extractedKeys && (
          <div className="space-y-4">
            {/* 交易所选择 */}
            <div className="space-y-2">
              <Label>选择交易所</Label>
              <div className="grid grid-cols-3 gap-2">
                {supportedExchanges.map((config) => (
                  <Button
                    key={config.platform}
                    variant={exchange === config.platform ? "default" : "outline"}
                    size="sm"
                    onClick={() => setExchange(config.platform)}
                    className="flex-col h-auto py-2"
                  >
                    <span style={{ color: exchange === config.platform ? "inherit" : config.color }}>
                      {config.name}
                    </span>
                  </Button>
                ))}
              </div>
              {supportedExchanges.length === 1 && (
                <p className="text-xs text-muted-foreground">
                  目前仅支持币安，其他交易所即将支持
                </p>
              )}
            </div>

            {/* API 名称 */}
            <div className="space-y-2">
              <Label htmlFor="apiName">API 名称</Label>
              <Input
                id="apiName"
                value={apiName}
                onChange={(e) => setApiName(e.target.value)}
                placeholder="DDDD-API"
              />
            </div>

            {/* 系统分配的 IP（只读显示） */}
            <div className="space-y-2">
              <Label>服务器 IP 白名单</Label>
              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted">
                {loadingIp ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <LoaderIcon className="size-4 animate-spin" />
                    <span>正在获取服务器 IP...</span>
                  </div>
                ) : ipError ? (
                  <div className="flex items-center justify-between w-full">
                    <span className="text-sm text-red-500">{ipError}</span>
                    <Button variant="ghost" size="sm" onClick={loadSystemIp}>
                      <RefreshCwIcon className="size-3 mr-1" />
                      重试
                    </Button>
                  </div>
                ) : systemIp ? (
                  <div className="flex items-center justify-between w-full">
                    <code className="text-sm font-mono">{systemIp}</code>
                    <Badge variant="outline" className="text-green-600 border-green-300">
                      <CheckCircle2Icon className="size-3 mr-1" />
                      已分配
                    </Badge>
                  </div>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                系统自动分配跟单服务器 IP，无需手动填写
              </p>
            </div>

            {/* 权限配置：只保留读取和合约 */}
            <div className="space-y-2">
              <Label>API 权限</Label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center justify-between p-2 rounded border">
                  <span>读取</span>
                  <Switch
                    checked={permissions.enableReading}
                    onCheckedChange={(c) => setPermissions({ ...permissions, enableReading: c })}
                  />
                </div>
                <div className="flex items-center justify-between p-2 rounded border">
                  <span>合约</span>
                  <Switch
                    checked={permissions.enableFutures}
                    onCheckedChange={(c) => setPermissions({ ...permissions, enableFutures: c })}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                建议同时开启读取和合约权限以支持完整的跟单功能
              </p>
            </div>

            {/* 同步到平台 */}
            <div className="space-y-3 p-3 rounded-lg border">
              <div className="flex items-center justify-between">
                <Label>创建后自动同步到平台</Label>
                <Switch checked={autoSync} onCheckedChange={setAutoSync} />
              </div>

              {autoSync && (
                <div className="space-y-3 pl-2 border-l-2">
                  <div className="space-y-1">
                    <Label htmlFor="syncName" className="text-xs">
                      连接名称
                    </Label>
                    <Input
                      id="syncName"
                      value={syncName}
                      onChange={(e) => setSyncName(e.target.value)}
                      placeholder="币安主账户"
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>双向持仓</span>
                    <Switch
                      checked={positionSideDual}
                      onCheckedChange={setPositionSideDual}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>返佣账户</span>
                    <Switch checked={isInvitee} onCheckedChange={setIsInvitee} />
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button onClick={handleStart} disabled={!systemIp || loadingIp}>
                {loadingIp ? (
                  <>
                    <LoaderIcon className="size-4 mr-1 animate-spin" />
                    获取 IP 中...
                  </>
                ) : (
                  <>
                    <PlayIcon className="size-4 mr-1" />
                    开始创建
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * 自动创建按钮组件
 * 用于在交易所管理界面中触发自动创建
 */
export function AutoCreateButton({ onSuccess }: { onSuccess?: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="default"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1"
      >
        <BotIcon className="size-4" />
        自动创建
      </Button>
      <AutoCreateDialog open={open} onOpenChange={setOpen} onSuccess={onSuccess} />
    </>
  );
}
