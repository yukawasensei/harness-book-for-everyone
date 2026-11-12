import { CopyTextButton } from "@/components/common/CopyTextButton";
import { splitFinalPrompt } from "./prompt-split";

export function BoardPromptSection({
  shotId,
  shotPart,
  finalPrompt,
}: {
  shotId: string;
  shotPart: string;
  finalPrompt: string;
}) {
  const { modelPart, injectedPart } = splitFinalPrompt(finalPrompt, shotPart);

  return (
    <div className="space-y-2 pt-1 border-t border-border/60">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-foreground">画面提示词</h4>
        <CopyTextButton
          text={finalPrompt}
          label="复制提示词"
          ariaLabel={`复制 ${shotId} 提示词`}
        />
      </div>

      <div className="rounded-lg bg-muted/30 p-3 space-y-2.5 text-sm">
        <section
          aria-label="镜头描写（AI 编写）"
          className="prompt-model border-l-0 p-0 rounded-none bg-transparent text-sm leading-relaxed space-y-1"
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-model">
            <span className="size-1.5 rounded-full bg-model shrink-0" aria-hidden="true" />
            <span>AI 写的</span>
          </div>
          <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap break-words">
            {modelPart}
          </p>
        </section>

        {injectedPart && (
          <section
            aria-label="角色与场景外观（设定集原样带入）"
            className="prompt-injected border-l-0 p-0 rounded-none bg-transparent text-sm leading-relaxed space-y-1 pt-2 border-t border-border/40"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-injected">
              <span className="size-1.5 rounded-full bg-injected shrink-0" aria-hidden="true" />
              <span>设定集原样带入</span>
            </div>
            <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap break-words">
              {injectedPart}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
