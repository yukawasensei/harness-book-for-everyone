import { Layers } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  detectDomainKind,
  parseBibleEntryMarkdown,
  parseBoardSceneMarkdown,
  parseCompiledBoardMarkdown,
  parseScriptSceneMarkdown,
  parseStoryMarkdown,
} from "../lib/markdown-domain.js";
import { ArtifactPreview } from "./ArtifactPreview";
import { BibleEntryPreview } from "./BibleEntryPreview";
import { BoardPreview, BoardSceneSection } from "./board";
import { MarkdownPreview } from "./MarkdownPreview";

export function WorkspaceFilePreview({
  path,
  content,
  stale,
  onAssemble,
  assembling,
  onExport,
}: {
  path: string;
  content: string;
  stale?: boolean;
  onAssemble?: () => void;
  assembling?: boolean;
  onExport?: () => void;
}) {
  const kind = detectDomainKind(path);

  const renderInner = () => {
    if (kind === "story") {
      const story = parseStoryMarkdown(content);
      if (story) return <ArtifactPreview stage="story" value={story} />;
    }
    if (kind === "script") {
      const sceneId = /^script\/(S\d{2})\.md$/.exec(path)?.[1] ?? "";
      const scene = parseScriptSceneMarkdown(content, sceneId);
      if (scene) return <ArtifactPreview stage="script" value={{ scenes: [scene] }} />;
    }
    if (kind === "bible") {
      const id = /^bible\/([CLP]\d{2})\.md$/.exec(path)?.[1] ?? "";
      const parsed = parseBibleEntryMarkdown(content, id);
      if (parsed) return <BibleEntryPreview parsed={parsed} />;
    }
    if (kind === "board-scene") {
      const sceneId = /^board\/(S\d{2})\.md$/.exec(path)?.[1] ?? "";
      const parsed = parseBoardSceneMarkdown(content, sceneId);
      if (parsed) {
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
              <div>
                <div className="text-xs font-medium text-primary">单场分镜输入 · {parsed.sceneId}</div>
                <h2 className="font-serif text-xl font-bold text-foreground">{parsed.sceneId} 镜头输入</h2>
              </div>
              {onAssemble && (
                <Button type="button" variant="outline" size="sm" disabled={assembling} onClick={onAssemble} className="h-8 gap-1.5 text-xs">
                  <Layers className="size-3.5" aria-hidden />
                  <span>{assembling ? "拼装中…" : "拼装分镜板"}</span>
                </Button>
              )}
            </div>
            <BoardSceneSection sceneId={parsed.sceneId} shots={parsed.shots} />
          </div>
        );
      }
    }
    if (kind === "board-compiled") {
      const parsed = parseCompiledBoardMarkdown(content);
      if (parsed) {
        return (
          <BoardPreview
            board={parsed.board}
            title={parsed.title}
            isStale={stale}
            onReassemble={onAssemble}
            reassembleDisabled={assembling}
            onExport={onExport}
          />
        );
      }
    }

    return (
      <div className="space-y-4">
        {kind !== "markdown" && (
          <Alert variant="info">结构解析未通过，暂以通用 Markdown 预览。</Alert>
        )}
        <MarkdownPreview content={content} />
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-3xl rounded-lg border border-border/70 bg-paper p-5 shadow-card sm:p-6">
      {renderInner()}
    </div>
  );
}
