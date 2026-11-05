import { useState, type ReactNode } from "react";
import { BriefQuestions, BriefSourceBadge } from "@/features/brief";
import { RunRecordsPreview } from "@/features/workbench";
import { CopyTextButton } from "@/components/common/CopyTextButton";
import { StatusIndicator } from "@/components/common/StatusIndicator";
import { Alert } from "@/components/ui/alert";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Separator } from "@/components/ui/separator";
import { ClosableTabsTrigger, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MotionPrimitivesDemos } from "./MotionPrimitivesDemos";
import { InteractionMotionDemos } from "./InteractionMotionDemos";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold">{children}</h2>;
}

/** R1 登记的原语示例：Alert / StatusIndicator / ClosableTabs / Resizable。 */
export function DesignSystemDemos() {
  const [demoTab, setDemoTab] = useState("overview");

  return (
    <>
      <section className="space-y-3">
        <SectionTitle>提示横幅（alert）</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          <Alert variant="info">连接已恢复，已同步最新进度。</Alert>
          <Alert variant="warning">连接断开了，正在自动重连。</Alert>
          <Alert variant="destructive">模型服务响应超时，请重试。</Alert>
          <Alert variant="success" className="font-medium">全流程已完成 · 四阶段产物均已采用</Alert>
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
          <StatusIndicator value={{ kind: "process", status: "pending_review" }} />
          <StatusIndicator value={{ kind: "process", status: "stale" }} />
          <StatusIndicator value={{ kind: "process", status: "running" }} />
          <StatusIndicator value={{ kind: "review", status: "discarded" }} />
          <StatusIndicator value={{ kind: "review", status: "changes_requested" }} />
        </div>
      </section>

      <Separator />

      <section className="space-y-3">
        <SectionTitle>可关闭标签（ClosableTabsTrigger）</SectionTitle>
        <Tabs value={demoTab} onValueChange={setDemoTab} className="gap-0">
          <TabsList className="bg-muted/20 h-auto gap-0.5 rounded-md p-1">
            <ClosableTabsTrigger value="overview">总览</ClosableTabsTrigger>
            <ClosableTabsTrigger
              value="story"
              closable
              closeLabel="关闭故事"
              onClose={() => setDemoTab("overview")}
            >
              故事
            </ClosableTabsTrigger>
            <ClosableTabsTrigger
              value="script"
              closable
              closeLabel="关闭剧本"
              onClose={() => setDemoTab("overview")}
            >
              剧本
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

      <Separator />

      <section className="space-y-3">
        <SectionTitle>标签内容头原语（视图切换 · 复制）</SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <Tabs defaultValue="preview" className="gap-0">
            <TabsList className="h-7.5 p-0.5 bg-muted/40">
              <TabsTrigger value="preview" className="h-6.5 px-2.5 text-xs">预览</TabsTrigger>
              <TabsTrigger value="source" className="h-6.5 px-2.5 text-xs">源文件</TabsTrigger>
              <TabsTrigger value="compare" className="h-6.5 px-2.5 text-xs">对比</TabsTrigger>
            </TabsList>
          </Tabs>
          <CopyTextButton text='{"title":"示例"}' label="复制 JSON" />
        </div>
      </section>
      <Separator />
      <section className="space-y-3">
        <SectionTitle>运行记录（只读标签 · 懒加载目录）</SectionTitle>
        <RunRecordsPreview />
      </section>

      <Separator />

      <section className="space-y-3">
        <SectionTitle>项目简报来源徽标与起草问题</SectionTitle>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <BriefSourceBadge source="user" />
          <BriefSourceBadge source="suggested" />
          <BriefSourceBadge source="accepted" />
        </div>
        <BriefQuestions
          questions={[
            {
              question: "希望故事展开到多大体量？",
              options: ["三分钟单室短片", "十分钟多场短片"],
              recommended_index: 0,
            },
          ]}
          brief={null}
          onAdopt={() => {}}
        />
      </section>
    </>
  );
}
