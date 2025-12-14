/**
 * 交易所管理 Tab 组件
 * 显示用户已连接的交易所列表，支持添加、编辑、删除
 */

import { useState, useEffect } from "react";
import { ExchangeService } from "@/services/exchange";
import {
  UserExchangeConnect,
  ExchangeStatusMap,
  EXCHANGE_CONFIGS,
  getExchangeConfig,
} from "@/types/exchange";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  RefreshCwIcon,
  PlusIcon,
  Trash2Icon,
  EditIcon,
  ExternalLinkIcon,
  AlertCircleIcon,
  CheckCircle2Icon,
  LoaderIcon,
  BotIcon,
} from "lucide-react";
import { toast } from "sonner";
import { cn, obfuscate } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AutoCreateDialog } from "../auto-create";

interface ExchangeManagerTabProps {
  onRefreshAuthMethods?: () => void;
}

export function ExchangeManagerTab({ onRefreshAuthMethods }: ExchangeManagerTabProps) {
  const [exchanges, setExchanges] = useState<UserExchangeConnect[]>([]);
  const [statusMap, setStatusMap] = useState<ExchangeStatusMap>({});
  const [loading, setLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [autoCreateDialogOpen, setAutoCreateDialogOpen] = useState(false);
  const [selectedExchange, setSelectedExchange] = useState<UserExchangeConnect | null>(null);
  const [editForm, setEditForm] = useState({ name: "", positionSideDual: false });
  const [actionLoading, setActionLoading] = useState(false);

  // 加载交易所列表
  const loadExchanges = async () => {
    setLoading(true);
    try {
      const data = await ExchangeService.getExchanges();
      setExchanges(data);
    } catch (error) {
      console.error("Failed to load exchanges:", error);
      toast.error("加载交易所列表失败");
    } finally {
      setLoading(false);
    }
  };

  // 加载交易所状态
  const loadStatus = async () => {
    if (exchanges.length === 0) return;
    setStatusLoading(true);
    try {
      const status = await ExchangeService.getExchangeStatus();
      setStatusMap(status);
    } catch (error) {
      console.error("Failed to load status:", error);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    loadExchanges();
  }, []);

  useEffect(() => {
    if (exchanges.length > 0) {
      loadStatus();
    }
  }, [exchanges.length]);

  // 打开编辑弹窗
  const handleEdit = (exchange: UserExchangeConnect) => {
    setSelectedExchange(exchange);
    setEditForm({
      name: exchange.name,
      positionSideDual: exchange.positionSideDual,
    });
    setEditDialogOpen(true);
  };

  // 提交编辑
  const handleEditSubmit = async () => {
    if (!selectedExchange) return;
    setActionLoading(true);
    try {
      const result = await ExchangeService.updateExchange(selectedExchange.id, editForm);
      if (result.success) {
        toast.success("更新成功");
        setEditDialogOpen(false);
        loadExchanges();
      } else {
        toast.error(result.message || "更新失败");
      }
    } catch (error) {
      toast.error("更新失败");
    } finally {
      setActionLoading(false);
    }
  };

  // 打开删除确认
  const handleDeleteConfirm = (exchange: UserExchangeConnect) => {
    setSelectedExchange(exchange);
    setDeleteDialogOpen(true);
  };

  // 执行删除
  const handleDelete = async () => {
    if (!selectedExchange) return;
    setActionLoading(true);
    try {
      const result = await ExchangeService.deleteExchange(selectedExchange.id);
      if (result.success) {
        toast.success("删除成功");
        setDeleteDialogOpen(false);
        loadExchanges();
        onRefreshAuthMethods?.();
      } else {
        toast.error(result.message || "删除失败");
      }
    } catch (error) {
      toast.error("删除失败");
    } finally {
      setActionLoading(false);
    }
  };

  // 打开交易所 API 管理页面
  const openApiManagement = (platform: string) => {
    const config = getExchangeConfig(platform as any);
    if (config?.apiManagementUrl) {
      chrome.tabs.create({ url: config.apiManagementUrl });
    }
  };

  // 格式化余额
  const formatBalance = (value: number | undefined) => {
    if (value === undefined) return "-";
    return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // 渲染单个交易所卡片
  const renderExchangeCard = (exchange: UserExchangeConnect) => {
    const status = statusMap[exchange.id];
    const config = getExchangeConfig(exchange.exchangePlatform);
    const isDead = exchange.dead;
    // 检查是否正在被策略使用（有关联的 trader）
    const isInUse = !!exchange.trader;

    return (
      <Card
        key={exchange.id}
        className={cn(
          "hover:shadow-md transition-shadow",
          isDead && "border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20"
        )}
      >
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold">
                {exchange.name}
              </CardTitle>
              <Badge
                variant="outline"
                className="text-xs"
                style={{ borderColor: config?.color, color: config?.color }}
              >
                {exchange.exchangePlatform}
              </Badge>
              {exchange.isMock && (
                <Badge variant="secondary" className="text-xs">
                  模拟
                </Badge>
              )}
              {exchange.isInvitee && (
                <Badge variant="outline" className="text-xs text-purple-600 border-purple-300">
                  返佣
                </Badge>
              )}
              {isInUse && (
                <Badge variant="outline" className="text-xs text-blue-600 border-blue-300">
                  使用中
                </Badge>
              )}
            </div>
            {isDead ? (
              <div className="flex items-center gap-1 text-red-500">
                <AlertCircleIcon className="size-4" />
                <span className="text-xs">失效</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-green-500">
                <CheckCircle2Icon className="size-4" />
                <span className="text-xs">正常</span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {/* 基本信息 */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {exchange.exchangeUid && (
              <div>
                <span className="text-muted-foreground">UID: </span>
                <span className="font-mono">{exchange.exchangeUid}</span>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">API Key: </span>
              <span className="font-mono">{obfuscate(exchange.apiKey)}</span>
            </div>
            {exchange.ip && (
              <div>
                <span className="text-muted-foreground">IP: </span>
                <span className="font-mono">{exchange.ip}</span>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">仓位: </span>
              <span>{exchange.positionSideDual ? "双向" : "单向"}</span>
            </div>
          </div>

          {/* 关联策略信息 */}
          {isInUse && exchange.trader && (
            <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-900/30 text-xs text-blue-700 dark:text-blue-300">
              正在被策略「{exchange.trader.name}」使用
              {exchange.trader.active && <span className="ml-1">（运行中）</span>}
            </div>
          )}

          {/* 余额信息 */}
          {status?.equity && (
            <div className="p-2 rounded-md bg-muted/50 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">权益余额</span>
                <span className="font-semibold">{formatBalance(status.equity.equity)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">USDT 可用</span>
                <span>{formatBalance(status.equity.usdtBalance.free)}</span>
              </div>
            </div>
          )}

          {/* 失效原因 */}
          {isDead && exchange.deadReason && (
            <div className="p-2 rounded-md bg-red-100 dark:bg-red-900/30 text-xs text-red-700 dark:text-red-300">
              {exchange.deadReason}
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => handleEdit(exchange)}
            >
              <EditIcon className="size-3 mr-1" />
              编辑
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "flex-1",
                isInUse
                  ? "text-muted-foreground cursor-not-allowed opacity-50"
                  : "text-red-600 hover:text-red-700 hover:bg-red-50"
              )}
              onClick={() => !isInUse && handleDeleteConfirm(exchange)}
              disabled={isInUse}
              title={isInUse ? "正在使用中的 API 无法删除，请先停止相关策略" : "删除此交易所连接"}
            >
              <Trash2Icon className="size-3 mr-1" />
              删除
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      {/* 添加交易所区域 */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <PlusIcon className="size-4" />
              添加交易所
            </CardTitle>
            <Button
              variant="default"
              size="sm"
              onClick={() => setAutoCreateDialogOpen(true)}
              className="gap-1"
            >
              <BotIcon className="size-4" />
              自动创建
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-2">
            {EXCHANGE_CONFIGS.filter(c => c.supportsAutoCreate || c.apiManagementUrl).map((config) => (
              <Button
                key={config.platform}
                variant="outline"
                size="sm"
                className="h-auto py-2 flex flex-col gap-1"
                onClick={() => openApiManagement(config.platform)}
                title={config.supportsAutoCreate ? "支持自动化创建" : "手动创建"}
              >
                <span className="font-medium" style={{ color: config.color }}>
                  {config.name}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {config.supportsAutoCreate ? "自动化" : "手动"}
                </span>
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            💡 点击「自动创建」使用机器人自动完成 API 创建流程，或手动打开交易所页面创建
          </p>
        </CardContent>
      </Card>

      {/* 已连接交易所列表 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-muted-foreground">
            已连接的交易所 ({exchanges.length})
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadStatus}
            disabled={statusLoading || exchanges.length === 0}
          >
            <RefreshCwIcon className={cn("size-4 mr-1", statusLoading && "animate-spin")} />
            刷新状态
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <LoaderIcon className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : exchanges.length === 0 ? (
          <div className="rounded-lg border-2 border-dashed border-muted-foreground/20 p-8 text-center">
            <p className="text-sm text-muted-foreground">暂无已连接的交易所</p>
            <p className="text-xs text-muted-foreground mt-1">
              请在上方选择交易所并创建 API
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {exchanges.map(renderExchangeCard)}
          </div>
        )}
      </div>

      {/* 编辑弹窗 */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑交易所</DialogTitle>
            <DialogDescription>
              修改交易所连接的名称和设置
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">名称</Label>
              <Input
                id="name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="输入名称"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="positionSideDual">双向持仓</Label>
              <Switch
                id="positionSideDual"
                checked={editForm.positionSideDual}
                onCheckedChange={(checked) =>
                  setEditForm({ ...editForm, positionSideDual: checked })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleEditSubmit} disabled={actionLoading}>
              {actionLoading ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认弹窗 */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定要删除交易所 "{selectedExchange?.name}" 吗？此操作无法撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={actionLoading}
            >
              {actionLoading ? "删除中..." : "删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 自动创建弹窗 */}
      <AutoCreateDialog
        open={autoCreateDialogOpen}
        onOpenChange={setAutoCreateDialogOpen}
        onSuccess={() => {
          loadExchanges();
          onRefreshAuthMethods?.();
        }}
      />
    </div>
  );
}
