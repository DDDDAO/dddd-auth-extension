import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { Badge } from "../../components/ui/badge";
import { DDCookie, EnumPlatform } from "../../types/auth";
import { cn, obfuscate } from "@/lib/utils";
import { CheckIcon, XIcon } from "lucide-react";
import { IconButton } from "@/components/ui/button";

interface AuthMethodsListProps {
  methods: DDCookie[];
  actionLoading: number | null;
  onUpdate: (id: number) => void;
  onDelete: (id: number, platform: EnumPlatform) => void;
}

const JsonDisplay = ({ data }: { data: Record<string, any> | string }) => {
  let jsonData: Record<string, any>;

  if (typeof data === "string") {
    try {
      jsonData = JSON.parse(data);
    } catch (e) {
      // If parsing fails, just display the raw string
      // show data with `xx...xx` if it's too long
      return (
        <div className="font-mono break-all text-sm">
          {data.slice(0, 10)}...{data.slice(-10)}
        </div>
      );
    }
  } else {
    jsonData = data;
  }

  return (
    <div className="font-mono max-w-32 text-sm">
      {Object.entries(jsonData).map(([key, value]) => (
        <div key={key} className="flex flex-col items-start py-1">
          <span className="mr-2 font-semibold text-blue-500 dark:text-blue-400">
            {key}:
          </span>
          <span className="break-all text-slate-700 dark:text-gray-300">
            {typeof value === "object"
              ? JSON.stringify(value)
              : value?.toString()}
          </span>
        </div>
      ))}
    </div>
  );
};

export function AuthMethodsList({
  methods,
  actionLoading,
  onUpdate,
  onDelete,
}: AuthMethodsListProps) {
  if (methods.length === 0) {
    return (
      <div className="rounded-lg border-2 border-dashed border-muted-foreground/20 p-8 text-center">
        <p className="text-sm text-muted-foreground">未找到认证方法</p>
      </div>
    );
  }

  const timeDiff = (date1: Date, date2: Date) => {
    const diff = Math.abs(date1.getTime() - date2.getTime());
    const diffDays = (diff / (1000 * 3600 * 24)).toFixed(1);
    const days = parseFloat(diffDays);
    return days === 0
      ? "今天"
      : `${diffDays} 天前`;
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-muted-foreground">认证记录</h3>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[60px]">ID</TableHead>
              <TableHead className="w-[100px]">平台</TableHead>
              <TableHead className="w-[80px]">状态</TableHead>
              <TableHead className="w-[160px]">更新时间</TableHead>
              <TableHead className="w-[120px]">值</TableHead>
              <TableHead>元数据</TableHead>
              <TableHead className="w-[60px]">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {methods.map((dc) => (
              <TableRow key={dc.id} className="hover:bg-muted/30 transition-colors">
                <TableCell className="font-mono text-xs">{dc.id}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {dc.platform}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge
                    className={cn("gap-1 shadow-sm", {
                      "bg-green-500 hover:bg-green-600 text-white": dc.active,
                      "bg-red-500 hover:bg-red-600 text-white": !dc.active,
                    })}
                    variant={"default"}
                  >
                    {dc.active ? (
                      <CheckIcon className="size-3" />
                    ) : (
                      <XIcon className="size-3" />
                    )}
                    {dc.active ? "活跃" : "失效"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col space-y-1">
                    <span className="text-xs font-medium">
                      {new Date(dc.updatedAt)
                        .toLocaleString("zh-CN", {
                          hour12: false,
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {timeDiff(new Date(dc.updatedAt), new Date())}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-xs font-mono break-all text-muted-foreground">
                    {obfuscate(dc.value)}
                  </div>
                </TableCell>
                <TableCell>
                  <JsonDisplay data={dc.metadata as Record<string, any>} />
                </TableCell>
                <TableCell>
                  <IconButton
                    onClick={() => onDelete(dc.id, dc.platform)}
                    className="hover:bg-destructive/10 hover:text-destructive transition-colors"
                  >
                    <XIcon className="size-4" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
