import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AssistantText,
  Composer,
  DeliveryCard,
  EmptyState,
  ProcessLine,
  QuestionCard,
  SystemNotice,
  UserMessage,
  type ProcessRunEntry,
} from "@/features/chat";
import { DesignSystemDemos } from "./DesignSystemDemos";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold">{children}</h2>;
}

const SAMPLE_RUN: ProcessRunEntry = {
  kind: "process_run",
  id: "run:demo",
  runId: "demo-run",
  at: new Date().toISOString(),
  status: "finished",
  durationMs: 151_000,
  steps: [
    { stepId: "s1", tool: "read_file", title: "读取 brief.md", status: "succeeded", durationMs: 120, validations: [] },
    { stepId: "s2", tool: "write_file", title: "写入 story.md", status: "succeeded", durationMs: 420, validations: [] },
  ],
  fileChanges: [
    { changeId: "c1", path: "story.md", beforeHash: null, afterHash: "abc", actor: "agent", validations: [] },
  ],
  validations: [],
  errors: [],
};

export function DesignPreview() {
  const [switchVal, setSwitchVal] = useState(true);
  const [composerVal, setComposerVal] = useState("");

  return (
    <div className="bg-background text-foreground mx-auto max-w-5xl space-y-8 overflow-y-auto p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">设计系统预览</h1>
        <p className="text-muted-foreground text-xs">开发态 ?design / #/design：基础原语与工作区对话组件。</p>
      </header>

      <section className="space-y-3">
        <SectionTitle>基础原语</SectionTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">主按钮</Button>
          <Button size="sm" variant="secondary">次要</Button>
          <Button size="sm" variant="outline">描边</Button>
          <Button size="sm" variant="subtle">轻描边</Button>
          <Button size="sm" variant="destructive">危险</Button>
          <Badge>默认</Badge>
          <Badge variant="adopted">已采用</Badge>
          <Badge variant="pending">待处理</Badge>
          <Badge variant="error">失败</Badge>
          <div className="flex items-center gap-2 pl-2">
            <span className="text-xs">开关</span>
            <Switch checked={switchVal} onCheckedChange={setSwitchVal} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="单行输入" aria-label="单行输入" />
          <Textarea placeholder="多行输入" rows={2} aria-label="多行输入" />
        </div>
      </section>

      <Separator />
      <DesignSystemDemos />
      <Separator />

      <section className="space-y-4">
        <SectionTitle>空状态</SectionTitle>
        <EmptyState onSelectPrompt={text => setComposerVal(text)} />
      </section>

      <Separator />

      <section className="space-y-4">
        <SectionTitle>对话时间线与过程行</SectionTitle>
        <div className="max-w-2xl space-y-4">
          <UserMessage text="想拍一部科幻短片，深空货运站接收到求救信号。" at={new Date().toISOString()} />
          <ProcessLine run={SAMPLE_RUN} />
          <AssistantText text="已完成故事初稿 `story.md`，请查看或选择后续方向。" at={new Date().toISOString()} />
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <SectionTitle>停靠交互卡（提问 / 交稿）</SectionTitle>
        <div className="grid max-w-3xl gap-4">
          <QuestionCard
            question={{
              kind: "question",
              id: "q-demo",
              at: new Date().toISOString(),
              prompt: "故事结尾更倾向哪一种处理？",
              options: [
                { id: "o1", label: "留白告别", description: "保留最后一格空白时刻表" },
                { id: "o2", label: "明确重逢", description: "给出下次开航的明确时间" },
              ],
            }}
            onAnswer={() => {}}
          />
          <DeliveryCard
            delivery={{
              kind: "delivery",
              id: "d-demo",
              at: new Date().toISOString(),
              summary: "已整理角色设定与分镜草案，请确认是否采用。",
              files: [{ path: "story.md", hash: "111" }, { path: "board/S01.md", hash: "222" }],
            }}
            onAdopt={() => {}}
            onRequestChanges={() => {}}
          />
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <SectionTitle>系统提示与输入框</SectionTitle>
        <div className="max-w-2xl space-y-3">
          <SystemNotice type="error" title="运行失败" message="模型服务响应超时，请重试。" />
          <Composer value={composerVal} onChange={setComposerVal} onSend={() => {}} placeholder="描述你的想法…" />
          <Composer value="" onChange={() => {}} onSend={() => {}} running placeholder="正在运行…" onAbort={() => {}} />
        </div>
      </section>
    </div>
  );
}
