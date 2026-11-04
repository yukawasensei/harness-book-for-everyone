import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** 复制纯文本；成功后短暂显示「已复制」。 */
export function CopyTextButton({
  text,
  label = "复制",
  copiedLabel = "已复制",
  ariaLabel,
  className,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className={cn("h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground", className)}
      aria-label={ariaLabel ?? label}
      onClick={() => void handleCopy()}
    >
      {copied ? (
        <>
          <Check className="size-3 shrink-0 text-success" />
          <span className="text-success font-medium">{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="size-3 shrink-0" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}
