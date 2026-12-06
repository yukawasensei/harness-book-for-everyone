import { Lock, PenLine } from "lucide-react";
import { CopyTextButton } from "@/components/common/CopyTextButton";
import { splitFinalPrompt } from "./prompt-split";

function normalizePromptDisplay(text: string): string {
  return text
    .split("\n")
    .map(line => line.trimStart())
    .join("\n");
}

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
          className="prompt-model border-l-0 rounded-none bg-transparent p-0 text-sm space-y-1"
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <PenLine className="size-3 shrink-0" aria-hidden="true" />
            <span>AI 编写</span>
          </div>
          <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap break-words">
            {normalizePromptDisplay(modelPart)}
          </p>
        </section>

        {injectedPart && (
          <section
            aria-label="角色与场景外观（设定集原样带入）"
            className="prompt-injected rounded-r-md border-l-2 border-injected bg-adopted-subtle/75 px-3 py-2 text-sm space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-adopted-text">
              <Lock className="size-3 shrink-0" aria-hidden="true" />
              <span>设定集原样带入</span>
            </div>
            <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap break-words">
              {normalizePromptDisplay(injectedPart)}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
