import { useState } from "react";
import { TechnicalDetails } from "@/components/common/TechnicalDetails";
import { TreeRow } from "@/components/common/TreeRow";
import { Composer } from "@/features/chat";
import { FollowHighlightOverlay, useFollowHighlight } from "@/hooks/use-follow-highlight";

export function InteractionMotionDemos() {
  const [selectedRow, setSelectedRow] = useState("item-1");
  const [composerText, setComposerText] = useState("第一行文本\n第二行文本");
  const [composerSending, setComposerSending] = useState(false);

  const { containerRef, onPointerMove, onPointerLeave, isVisible, highlightStyle } =
    useFollowHighlight<HTMLDivElement>();

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">列表跟随悬停（TreeRow · Follow Highlight）</h2>
        <div className="border-border/80 bg-card max-w-sm rounded-lg border p-2">
          <div
            ref={containerRef}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            className="relative space-y-0.5"
          >
            <FollowHighlightOverlay isVisible={isVisible} style={highlightStyle} />
            {[
              { id: "item-1", label: "story.md" },
              { id: "item-2", label: "script/S01.md" },
              { id: "item-3", label: "bible/characters.md" },
              { id: "item-4", label: "board/S01.md" },
            ].map(item => (
              <TreeRow
                key={item.id}
                active={selectedRow === item.id}
                onClick={() => setSelectedRow(item.id)}
                className="cursor-pointer"
              >
                <span className="truncate">{item.label}</span>
              </TreeRow>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">折叠展开（Collapsible · TechnicalDetails）</h2>
        <div className="border-border/80 bg-card max-w-md rounded-lg border p-3">
          <TechnicalDetails label="查看模型调用技术详情">
            <pre className="font-mono text-xs whitespace-pre-wrap">
              {JSON.stringify({ model: "pi/qwen-2.5-coder", duration_ms: 1420, stop_reason: "stop" }, null, 2)}
            </pre>
          </TechnicalDetails>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">输入框自适应高度与按键语义（Composer）</h2>
        <div className="border-border/70 max-w-xl overflow-hidden rounded-lg border">
          <Composer
            value={composerText}
            onChange={setComposerText}
            onSend={async () => {
              setComposerSending(true);
              await new Promise(r => setTimeout(r, 400));
              setComposerSending(false);
              setComposerText("");
            }}
            sending={composerSending}
          />
        </div>
      </section>
    </div>
  );
}
