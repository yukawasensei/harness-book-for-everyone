import { useState, type ReactNode } from "react";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Alert } from "@/components/ui/alert";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Separator } from "@/components/ui/separator";
import { ClosableTabsTrigger, Tabs, TabsList } from "@/components/ui/tabs";
import { InteractionMotionDemos } from "./InteractionMotionDemos";
import { MotionPrimitivesDemos } from "./MotionPrimitivesDemos";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold">{children}</h2>;
}

export function DesignSystemDemos() {
  const [demoTab, setDemoTab] = useState("story");

  return (
    <>
      <section className="space-y-3">
        <SectionTitle>提示横幅（alert）</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          <Alert variant="info">连接已恢复，已同步最新进度。</Alert>
          <Alert variant="warning">连接断开了，正在自动重连。</Alert>
          <Alert variant="destructive">模型服务响应超时，请重试。</Alert>
          <Alert variant="success" className="font-medium">已签收快照</Alert>
        </div>
      </section>

      <Separator />
      <MotionPrimitivesDemos />
      <Separator />
      <InteractionMotionDemos />
      <Separator />

      <section className="space-y-3">
        <SectionTitle>状态指示（StatusIndicator）</SectionTitle>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <StatusIndicator value={{ kind: "process", status: "adopted" }} />
          <StatusIndicator value={{ kind: "process", status: "waiting" }} />
          <StatusIndicator value={{ kind: "process", status: "stale" }} />
          <StatusIndicator value={{ kind: "process", status: "running" }} />
        </div>
      </section>

      <Separator />

      <section className="space-y-3">
        <SectionTitle>可关闭标签（ClosableTabsTrigger）</SectionTitle>
        <Tabs value={demoTab} onValueChange={setDemoTab} className="gap-0">
          <TabsList className="bg-muted/20 h-auto gap-0.5 rounded-md p-1">
            <ClosableTabsTrigger value="story" closable closeLabel="关闭故事" onClose={() => setDemoTab("script")}>
              story.md
            </ClosableTabsTrigger>
            <ClosableTabsTrigger value="script" closable closeLabel="关闭剧本" onClose={() => setDemoTab("story")}>
              script/S01.md
            </ClosableTabsTrigger>
          </TabsList>
        </Tabs>
      </section>

      <Separator />

      <section className="space-y-3">
        <SectionTitle>可拖拽分栏（resizable）</SectionTitle>
        <div className="border-border h-28 overflow-hidden rounded-md border">
          <ResizablePanelGroup orientation="horizontal" className="h-full">
            <ResizablePanel defaultSize={60} minSize={120} className="bg-muted/20 p-2 text-xs">
              左侧面板
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={40} minSize={80} className="bg-card p-2 text-xs">
              右侧面板
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </section>
    </>
  );
}
