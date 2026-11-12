import type { Stage } from "../../../../../src/contracts/index.js";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { diffFormattedJson, filterChangedLines, type DiffLine } from "@/lib/json-diff";
import { readableTextGroups } from "../lib/readable-text";
import { diffTextGroups, inlineDiffLines, type GroupDiff } from "../lib/readable-diff";

const KIND_CLASS = { equal: "text-foreground", add: "bg-success/10", remove: "bg-destructive/10" };
const INLINE_CLASS = { equal: "", add: "bg-success-subtle text-success-text", remove: "bg-destructive-subtle text-destructive-text" };
const KIND_MARK = { equal: " ", add: "+", remove: "-" };

function CompareLines({ lines, onlyChanged, json = false }: { lines: DiffLine[]; onlyChanged: boolean; json?: boolean }) {
  const inline = json ? lines.map(line => ({ ...line, parts: [{ text: line.text, changed: true }] })) : inlineDiffLines(lines);
  return (
    <div className={cn(json ? "font-mono text-xs leading-relaxed" : "font-sans text-sm leading-relaxed")}>
      {inline.filter(line => !onlyChanged || line.kind !== "equal").map((line, index) => (
        <div key={index} className={cn("flex px-2 py-1", KIND_CLASS[line.kind])}>
          <span aria-hidden="true" className="text-muted-foreground w-4 shrink-0 select-none font-mono text-xs">{KIND_MARK[line.kind]}</span>
          <span className={cn("min-w-0 whitespace-pre-wrap break-words", json && "break-all")}>
            {line.parts.map((part, partIndex) => (
              <span key={partIndex} className={part.changed ? INLINE_CLASS[line.kind] : undefined}>{part.text || " "}</span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

function CompareGroup({ group, onlyChanged }: { group: GroupDiff; onlyChanged: boolean }) {
  return (
    <section aria-label={`${group.category ?? ""}${group.label}对比`}>
      <h4 className="bg-muted/40 border-border border-b px-2 py-1 text-xs font-medium">
        {group.category && `${group.category} · `}{group.label}
      </h4>
      <CompareLines lines={group.lines} onlyChanged={onlyChanged} />
    </section>
  );
}

/** CompareView 的纯展示部分；JSON 沿用原逐行算法，正文按稳定 ID 分组。 */
export function CompareContent({ stage, before, after, onlyChanged, mode }: {
  stage: Stage; before: unknown; after: unknown; onlyChanged: boolean; mode: "text" | "json";
}) {
  if (mode === "json") {
    const lines = filterChangedLines(diffFormattedJson(before, after), onlyChanged);
    return lines.length ? <CompareLines lines={lines} onlyChanged={false} json /> : <NoChanges />;
  }
  const { changed, unchanged } = diffTextGroups(readableTextGroups(stage, before), readableTextGroups(stage, after));
  return (
    <div className="divide-border divide-y">
      {!changed.length && <NoChanges />}
      {changed.map((group, index) => <CompareGroup key={`${group.id}:${index}`} group={group} onlyChanged={onlyChanged} />)}
      {!onlyChanged && unchanged.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="h-auto max-w-full justify-start whitespace-normal text-left text-xs">
              {unchanged.map(group => group.label).join("、")} 未变化
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            {unchanged.map(group => <CompareGroup key={group.id} group={group} onlyChanged={false} />)}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function NoChanges() {
  return <p className="text-muted-foreground p-3 text-xs">没有差异。</p>;
}
