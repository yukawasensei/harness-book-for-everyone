import { useState } from "react";
import { TreeRow } from "@/components/common/TreeRow";
import { TechnicalDetails } from "@/components/common/TechnicalDetails";
import { Composer } from "@/features/chat";
import { useFollowHighlight, FollowHighlightOverlay } from "@/hooks/use-follow-highlight";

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
        <p className="text-muted-foreground text-xs">
          同一容器内共享轻 hover 背景平滑滑向指针所在行（moderate 160ms），移出淡出（fast-exit 60ms）；选中底持续显示，键盘焦点独立描边。
        </p>

        <div className="max-w-sm rounded-lg border border-border/80 bg-card p-2">
          <div
            ref={containerRef}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            className="relative space-y-0.5"
          >
            <FollowHighlightOverlay isVisible={isVisible} style={highlightStyle} />
            {[
              { id: "item-1", label: "剧本草稿 v1 (场次 1-4)" },
              { id: "item-2", label: "分镜板草稿 S01-01" },
              { id: "item-3", label: "角色设定集 · 老钟表匠" },
              { id: "item-4", label: "道具设定 · 机械怀表" },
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
        <h2 className="text-sm font-semibold">折叠展开与箭头协调动效（Collapsible · TechnicalDetails）</h2>
        <p className="text-muted-foreground text-xs">
          高度展开与收起由 `--radix-collapsible-content-height` 驱动（moderate 160ms，ease-fluid），箭头旋转同步协调，支持中途反向打断。
        </p>

        <div className="max-w-md rounded-lg border border-border/80 bg-card p-3">
          <TechnicalDetails label="查看模型调用技术详情">
            <pre className="font-mono text-2xs whitespace-pre-wrap">
              {JSON.stringify({ model: "pi/qwen-2.5-coder", duration_ms: 1420, stop_reason: "end_turn" }, null, 2)}
            </pre>
          </TechnicalDetails>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">输入框自适应高度与按键语义（Composer）</h2>
        <p className="text-muted-foreground text-xs">
          高度随输入行数增长（起始约 2 行，增长至约 8 行后内部滚动）；聚焦只增强外框；发送时按钮尺寸固定且有加载状态。
        </p>

        <div className="max-w-xl rounded-lg border border-border/70 overflow-hidden">
          <Composer
            value={composerText}
            onChange={setComposerText}
            onSend={async () => {
              setComposerSending(true);
              await new Promise(r => setTimeout(r, 1500));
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
