import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChevronDown, Eye, Sparkles, Trash2 } from "lucide-react";

export function MotionPrimitivesDemos() {
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">按钮交互状态（Button · Hover / Active / Loading / Disabled）</h2>
        <p className="text-muted-foreground text-xs">
          按下采用内收阴影与背景加深，无整体 scale，布局框稳定；加载态保持固定宽度。
        </p>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">主操作（default）</Button>
            <Button size="sm" variant="secondary">次要（secondary）</Button>
            <Button size="sm" variant="outline">描边（outline）</Button>
            <Button size="sm" variant="subtle">轻描边（subtle）</Button>
            <Button size="sm" variant="destructive">危险（destructive）</Button>
            <Button size="sm" variant="ghost">幽灵（ghost）</Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              loading={loading}
              onClick={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 2000);
              }}
            >
              点击测试加载（宽不变）
            </Button>
            <Button size="sm" variant="secondary" loading>
              固定加载中
            </Button>
            <Button size="sm" variant="subtle" loading>
              轻描边加载中
            </Button>
            <Button size="sm" disabled>
              禁用状态
            </Button>
            <Button size="sm" variant="destructive" disabled>
              危险禁用
            </Button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">浮层动效与层级（Dialog / Tooltip / 弹窗内嵌菜单）</h2>
        <p className="text-muted-foreground text-xs">
          Dialog 进出 scale .97→1（slow 240ms / slow-exit 160ms，z-modal 50）；Tooltip 保持 200ms 延迟伴随微位移（z-tooltip 70）；弹窗内嵌下拉菜单（z-popover 60，暗色下比弹窗面更亮一档）。
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Eye className="size-3.5" />
                  <span>悬停提示（Tooltip）</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                200ms 延迟 + 微位移入场（z-tooltip: 70）
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="default" className="gap-1.5">
                <Sparkles className="size-3.5" />
                <span>打开动效弹窗（Dialog）</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>动效刻度与嵌套浮层演示</DialogTitle>
                <DialogDescription>
                  本弹窗使用 scale .97→1 进出动画（slow 进入 240ms / slow-exit 退出 160ms，z-modal: 50）。下方测试在弹窗内打开菜单。
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-lg border border-border/80 bg-muted/20 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-medium text-foreground">弹窗内操作行</div>
                    <div className="text-2xs text-muted-foreground">测试菜单浮层（z-popover: 60）在弹窗表面之上</div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="subtle" size="sm" className="gap-1">
                        <span>更多操作</span>
                        <ChevronDown className="size-3 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuLabel>场次操作</DropdownMenuLabel>
                      <DropdownMenuItem>
                        <Eye className="size-3.5 mr-1" />
                        <span>查看变更对比</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Sparkles className="size-3.5 mr-1" />
                        <span>重新生成本场</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive">
                        <Trash2 className="size-3.5 mr-1" />
                        <span>删除当前场次</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                  取消
                </Button>
                <Button size="sm" onClick={() => setDialogOpen(false)}>
                  确认完成
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>
    </div>
  );
}
