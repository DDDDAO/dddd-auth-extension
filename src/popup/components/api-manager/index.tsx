/**
 * API 管理功能组件
 */

import { useState, useEffect } from "react";
import { Session } from "@/types/auth";
import { EnumPlatform } from "@/types/auth";
import { ApiKeyInfo, CreationProgressStatus } from "@/types/api-key";
import { ApiKeyService } from "@/services/api-key";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Key, Plus, RefreshCw, Loader2, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";

interface ApiManagerProps {
  session: Session;
}

// 交易所信息配置
const EXCHANGE_INFO: Record<string, { name: string; logo: string; supported: boolean }> = {
  [EnumPlatform.BINANCE]: { name: "Binance", logo: "🟡", supported: true },
  [EnumPlatform.OKX]: { name: "OKX", logo: "⚫", supported: false },
  [EnumPlatform.BITGET]: { name: "Bitget", logo: "🔵", supported: false },
  [EnumPlatform.BYBIT]: { name: "Bybit", logo: "🟠", supported: false },
  [EnumPlatform.GATE]: { name: "Gate.io", logo: "🔷", supported: false },
};

export function ApiManager({ session }: ApiManagerProps) {
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState<{
    step: CreationProgressStatus;
    message: string;
    progress: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchApiKeys();
    setupMessageListener();
  }, []);

  // 设置消息监听
  const setupMessageListener = () => {
    const listener = (message: any) => {
      switch (message.type) {
        case "CREATION_PROGRESS":
          setProgress(message.payload);
          break;
        case "CREATION_ERROR":
          setError(message.payload.error);
          setCreating(false);
          setProgress(null);
          break;
        case "API_KEY_CAPTURED":
          setCreating(false);
          setProgress(null);
          fetchApiKeys();
          break;
      }
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  };

  // 获取已有的 API Keys
  const fetchApiKeys = async () => {
    setLoading(true);
    try {
      const keys = await ApiKeyService.getApiKeys();
      setApiKeys(keys);
    } catch (err) {
      console.error("Failed to fetch API keys:", err);
    } finally {
      setLoading(false);
    }
  };

  // 开始创建 API
  const handleCreateApi = async (exchange: EnumPlatform) => {
    setCreating(true);
    setError(null);
    setProgress({
      step: "navigating",
      message: "正在准备...",
      progress: 0,
    });

    try {
      // 获取 IP 白名单
      const ipWhitelist = await ApiKeyService.getIpWhitelist();

      // 发送消息到 Background 开始创建流程
      chrome.runtime.sendMessage(
        {
          type: "START_API_CREATION",
          payload: {
            exchange,
            ipWhitelist,
            permissions: {
              spotTrading: true,
              futuresTrading: true,
              withdrawal: false,
            },
          },
        },
        (response) => {
          if (response?.success) {
            console.log("API creation started:", response);
          } else {
            setError(response?.error || "启动创建流程失败");
            setCreating(false);
            setProgress(null);
          }
        }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
      setCreating(false);
      setProgress(null);
    }
  };

  // 取消创建
  const handleCancelCreation = () => {
    chrome.runtime.sendMessage({ type: "ABORT_API_CREATION" }, () => {
      setCreating(false);
      setProgress(null);
    });
  };

  return (
    <div className="space-y-4">
      {/* 创建 API 卡片 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Key className="w-4 h-4" />
            创建新 API
          </CardTitle>
          <CardDescription className="text-xs">
            选择交易所，一键创建并同步 API 到 DDDD 平台
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* 错误提示 */}
          {error && (
            <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
              <div className="flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            </div>
          )}

          {/* 创建进度 */}
          {creating && progress && (
            <div className="mb-4 p-4 bg-muted rounded-md space-y-3">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm font-medium">{progress.message}</span>
              </div>
              <Progress value={progress.progress} className="h-2" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{progress.step}</span>
                <span>{progress.progress}%</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancelCreation}
                className="w-full mt-2"
              >
                取消
              </Button>
            </div>
          )}

          {/* 交易所选择 */}
          {!creating && (
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(EXCHANGE_INFO).map(([platform, info]) => (
                <Button
                  key={platform}
                  variant="outline"
                  className="h-auto py-3 px-4 flex flex-col items-center gap-1.5"
                  disabled={!info.supported || creating}
                  onClick={() => handleCreateApi(platform as EnumPlatform)}
                >
                  <span className="text-xl">{info.logo}</span>
                  <span className="text-sm font-medium">{info.name}</span>
                  {!info.supported && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      即将支持
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 已同步的 API 列表 */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              已同步的 API
              {apiKeys.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {apiKeys.length}
                </Badge>
              )}
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={fetchApiKeys}
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : apiKeys.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Key className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">暂无已同步的 API</p>
              <p className="text-xs mt-1">点击上方交易所按钮创建新 API</p>
            </div>
          ) : (
            <div className="space-y-3">
              {apiKeys.map((key) => (
                <ApiKeyItem key={key.id} apiKey={key} onRefresh={fetchApiKeys} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// API Key 列表项组件
function ApiKeyItem({
  apiKey,
  onRefresh,
}: {
  apiKey: ApiKeyInfo;
  onRefresh: () => void;
}) {
  const exchangeInfo = EXCHANGE_INFO[apiKey.platform] || {
    name: apiKey.platform,
    logo: "🔑",
  };

  const handleDelete = async () => {
    if (confirm("确定要删除这个 API 吗？")) {
      const success = await ApiKeyService.deleteApiKey(apiKey.id);
      if (success) {
        onRefresh();
      }
    }
  };

  return (
    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-md">
      <span className="text-lg">{exchangeInfo.logo}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{exchangeInfo.name}</span>
          {apiKey.active ? (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-green-600 border-green-600">
              <CheckCircle2 className="w-3 h-3 mr-0.5" />
              活跃
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-gray-500">
              已禁用
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5 font-mono truncate">
          {apiKey.apiKey.slice(0, 8)}...{apiKey.apiKey.slice(-4)}
        </div>
        <div className="flex gap-1.5 mt-1">
          {apiKey.permissions.map((perm) => (
            <Badge key={perm} variant="secondary" className="text-[10px] px-1.5 py-0">
              {perm === "spot" ? "现货" : perm === "futures" ? "合约" : perm}
            </Badge>
          ))}
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive hover:bg-destructive/10"
        onClick={handleDelete}
      >
        删除
      </Button>
    </div>
  );
}
