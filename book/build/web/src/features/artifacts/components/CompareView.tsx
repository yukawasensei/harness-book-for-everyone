import { useEffect, useMemo, useState } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { api } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { diffFormattedJson, filterChangedLines, type DiffLine } from "@/lib/json-diff";
import { readerMessage } from "../lib/presentation.js";

const KIND_CLASS: Record<DiffLine["kind"], string> = {
  equal: "text-foreground",
  add: "bg-success/15 text-success",
  remove: "bg-destructive/15 text-destructive",
};

const KIND_MARK: Record<DiffLine["kind"], string> = {
  equal: " ",
  add: "+",
  remove: "-",
};

/** 所选版本 vs 基线版本的按行 JSON diff；可切换只看变化。 */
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
  const [baseValue, setBaseValue] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);

  useEffect(() => {
    if (baseVersion === null) {
      setBaseValue(null);
      setError("");
      return;
    }
    const controller = new AbortController();
    setBaseValue(null);
    setError("");
    void api<unknown>(`${path}/stages/${stage}/versions/${baseVersion}`, undefined, controller.signal)
      .then(value => { if (!controller.signal.aborted) setBaseValue(value); })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? readerMessage(err.message) : "读取对比版本失败");
        }
      });
    return () => controller.abort();
  }, [path, stage, baseVersion]);

  const lines = useMemo(() => {
    if (baseVersion === null || baseValue === null) return [];
    return filterChangedLines(diffFormattedJson(baseValue, currentValue), onlyChanged);
  }, [baseVersion, baseValue, currentValue, onlyChanged]);

  if (baseVersion === null) {
    return <p className="text-muted-foreground text-xs">没有可对比的来源版本（当前为唯一版本）。</p>;
  }
  if (error) return <p className="text-destructive text-xs" role="alert">{error}</p>;
  if (baseValue === null) {
    return <p className="text-muted-foreground text-xs">正在加载 v{baseVersion}…</p>;
  }

  return (
    <div className="space-y-2" aria-label="版本对比">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-[11px]">
          v{baseVersion} → v{version} · 格式化 JSON 按行对比
        </p>
        <label className="text-muted-foreground flex items-center gap-2 text-[11px]">
          <Switch checked={onlyChanged} onCheckedChange={setOnlyChanged} aria-label="只看变化" />
          只看变化
        </label>
      </div>
      <div className="border-border max-h-[min(70vh,40rem)] overflow-auto rounded-md border font-mono text-[11px] leading-relaxed">
        {lines.length === 0 ? (
          <p className="text-muted-foreground p-3 text-xs">没有差异。</p>
        ) : (
          <pre className="p-2">
            {lines.map((line, index) => (
              <div key={`${line.kind}:${line.left ?? ""}:${line.right ?? ""}:${index}`} className={cn("px-1", KIND_CLASS[line.kind])}>
                <span className="text-muted-foreground inline-block w-3 select-none">{KIND_MARK[line.kind]}</span>
                {line.text || " "}
              </div>
            ))}
          </pre>
        )}
      </div>
    </div>
  );
}
