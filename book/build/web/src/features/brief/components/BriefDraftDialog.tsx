import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/** 输入一句点子并启动简报起草。 */
export function BriefDraftDialog({
  open,
  onOpenChange,
  initialIdea,
  busy,
  submitting,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialIdea: string;
  busy: boolean;
  submitting: boolean;
  error: string | null;
  onSubmit: (idea: string) => void;
}) {
  const [idea, setIdea] = useState(initialIdea);

  useEffect(() => {
    if (open) setIdea(initialIdea);
  }, [open, initialIdea]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const text = idea.trim();
    if (!text || busy || submitting) return;
    onSubmit(text);
  }

  const disabled = busy || submitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">根据点子起草</DialogTitle>
          <DialogDescription className="text-xs">
            模型只填建议字段，确认前不会进入生成。中栏会显示起草步骤。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Textarea
            aria-label="点子"
            value={idea}
            maxLength={8000}
            disabled={disabled}
            onChange={e => setIdea(e.target.value)}
            placeholder="用一句话写下故事点子"
            rows={4}
            className="resize-none text-sm"
          />
          {error && (
            <p className="text-destructive text-xs" role="alert">{error}</p>
          )}
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-xs"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              type="submit"
              size="sm"
              className="text-xs"
              disabled={disabled || !idea.trim()}
              loading={submitting}
            >
              开始起草
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
