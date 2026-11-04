import { formatJson } from "@/lib/json-diff";
import { CopyTextButton } from "@/components/common/CopyTextButton";

/** 只读源文件：格式化 JSON + 复制。 */
export function SourceView({ value }: { value: unknown }) {
  const text = formatJson(value);
  return (
    <div className="space-y-2" aria-label="源文件">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-[11px]">只读 · 格式化 JSON</p>
        <CopyTextButton text={text} label="复制 JSON" ariaLabel="复制源文件 JSON" />
      </div>
      <pre className="border-border bg-muted/30 max-h-[min(70vh,40rem)] overflow-auto rounded-md border p-3 font-mono text-[11px] leading-relaxed whitespace-pre">
        {text}
      </pre>
    </div>
  );
}
