import { useEffect, useState } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { api, apiText } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { Alert } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readerMessage } from "../lib/presentation.js";
import { CompareContent } from "./CompareContent";

type Loaded<T> = { key: string; value?: T; error?: string };

/** 所选版本 vs 来源版本；默认正文，可回到原 JSON 对比。 */
export function CompareView({
  path,
  stage,
  version,
  baseVersion,
  currentValue,
}: {
  path: string;
  stage: Stage;
  version: number;
  baseVersion: number | null;
  currentValue: unknown;
}) {
  const [base, setBase] = useState<Loaded<unknown>>({ key: "" });
  const [markdown, setMarkdown] = useState<Loaded<[string, string]>>({ key: "" });
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [mode, setMode] = useState<"text" | "json">("text");
  const baseKey = `${path}/${stage}/${baseVersion}`;
  const markdownKey = `${baseKey}/${version}`;

  useEffect(() => {
    if (baseVersion === null) return;
    const controller = new AbortController();
    setBase({ key: baseKey });
    void api<unknown>(`${path}/stages/${stage}/versions/${baseVersion}`, undefined, controller.signal)
      .then(value => { if (!controller.signal.aborted) setBase({ key: baseKey, value }); })
      .catch(err => {
        if (!controller.signal.aborted) {
          setBase({ key: baseKey, error: err instanceof Error ? readerMessage(err.message) : "读取对比版本失败" });
        }
      });
    return () => controller.abort();
  }, [path, stage, baseVersion, baseKey]);

  useEffect(() => {
    if (stage !== "board" || mode !== "text" || baseVersion === null) return;
    let active = true;
    setMarkdown({ key: markdownKey });
    const url = (v: number) => `${path}/stages/board/versions/${v}/export?format=markdown`;
    void Promise.all([apiText(url(baseVersion)), apiText(url(version))])
      .then(value => { if (active) setMarkdown({ key: markdownKey, value }); })
      .catch(err => {
        if (active) setMarkdown({ key: markdownKey, error: err instanceof Error ? readerMessage(err.message) : "读取分镜正文失败" });
      });
    return () => { active = false; };
  }, [path, stage, baseVersion, version, markdownKey, mode]);

  if (baseVersion === null) {
    return <p className="text-muted-foreground text-xs">没有可对比的来源版本（当前为唯一版本）。</p>;
  }
  function content() {
    const source = stage === "board" && mode === "text" ? markdown : base;
    const key = stage === "board" && mode === "text" ? markdownKey : baseKey;
    if (source.key !== key || (source.value === undefined && !source.error)) {
      return <p className="text-muted-foreground p-3 text-xs">正在加载对比正文…</p>;
    }
    if (source.error) return <Alert variant="destructive">{source.error}</Alert>;
    const before = stage === "board" && mode === "text" ? markdown.value?.[0] : base.value;
    const after = stage === "board" && mode === "text" ? markdown.value?.[1] : currentValue;
    return <CompareContent stage={stage} before={before} after={after} mode={mode} onlyChanged={onlyChanged} />;
  }

  return (
    <Tabs value={mode} onValueChange={value => setMode(value === "json" ? "json" : "text")} aria-label="版本对比">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          v{baseVersion} → v{version} · {mode === "text" ? "正文对比" : "格式化 JSON 按行对比"}
        </p>
        <TabsList className="h-7.5 bg-muted/40 p-0.5" aria-label="对比格式">
          <TabsTrigger value="text" className="px-2 py-1 text-xs">正文</TabsTrigger>
          <TabsTrigger value="json" className="px-2 py-1 text-xs">JSON</TabsTrigger>
        </TabsList>
        <label className="text-muted-foreground flex items-center gap-2 text-xs">
          <Switch checked={onlyChanged} onCheckedChange={setOnlyChanged} aria-label="只看变化" />
          只看变化
        </label>
      </div>
      {(["text", "json"] as const).map(value => (
        <TabsContent key={value} value={value} className="border-border max-h-[min(70vh,40rem)] overflow-auto rounded-md border">
          {value === mode && content()}
        </TabsContent>
      ))}
    </Tabs>
  );
}
