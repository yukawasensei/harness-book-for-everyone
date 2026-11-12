import type { FormEvent } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DISCARD_ACTION_HINT, switchAdoptDescription } from "../lib/review-copy.js";

export function ReviewDialog({ open, version, adoptedVersion, busy, error, stage, adoptReason, discardReason, onCancel, onSubmit }: {
  open: "discard" | "adopt" | null;
  version: number;
  adoptedVersion?: number | null;
  busy: boolean;
  error: string;
  stage: Stage;
  adoptReason: string | null;
  discardReason: string | null;
  onCancel: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  if (!open) return null;
  const title = open === "adopt" ? "确认切换采用" : "确认丢弃";
  return (
    <Dialog open onOpenChange={val => { if (!val) onCancel(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{title} · v{version}</DialogTitle>
          <DialogDescription className="text-xs">
            {open === "adopt" ? switchAdoptDescription(adoptedVersion, version, stage) : DISCARD_ACTION_HINT}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          {error && <p role="alert" className="text-destructive text-xs">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onCancel}>取消</Button>
            <Button type="submit" size="sm" variant={open === "discard" ? "destructive" : "default"}
              disabled={busy || Boolean(open === "adopt" ? adoptReason : discardReason)}>{title}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
