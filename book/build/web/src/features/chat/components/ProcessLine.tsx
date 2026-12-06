import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { AgentOrb } from "@/components/common/AgentOrb";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RunRecordDialog } from "@/features/runs";
import { cn } from "@/lib/utils";
import type { ProcessRunEntry } from "../lib/aggregate-timeline";
import { groupProcessFileChanges } from "../lib/process-file-changes";
import { formatRunDuration, getStopReasonLabel, type OpenFileTabRequest } from "../lib/labels";
import {
  findScrollViewport,
  resolveProcessOpenState,
  revealProcessDetails,
  shouldDeferProcessCollapse,
} from "../lib/process-reading-lock";
import { ProcessStepList } from "./ProcessStepList";

export function shouldRenderProcessLine(run: ProcessRunEntry): boolean {
  if (run.status === "running" || run.status === "stopping") return true;
  const hasDetails =
    run.steps.length > 0 ||
    groupProcessFileChanges(run).length > 0 ||
    run.validations.length > 0 ||
    run.errors.length > 0;
  if (hasDetails) return true;
  return Boolean(run.stopReason) && run.stopReason !== "stop";
}

export function ProcessLine({
  run,
  projectId,
  waitingForInput = false,
  onOpenFileTab,
}: {
  run: ProcessRunEntry;
  projectId?: string;
  waitingForInput?: boolean;
  onOpenFileTab?: (request: OpenFileTabRequest) => void;
}) {
  const active = run.status === "running" || run.status === "stopping";
  const rootRef = useRef<HTMLDivElement>(null);
  const [preference, setPreference] = useState<boolean>();
  const [settledOpen, setSettledOpen] = useState(active);
  const [liveElapsedMs, setLiveElapsedMs] = useState<number>(() => {
    const start = Date.parse(run.at);
    return Number.isFinite(start) ? Math.max(0, Date.now() - start) : 0;
  });

  useEffect(() => {
    if (!active) return;
    const start = Date.parse(run.at);
    if (!Number.isFinite(start)) return;
    const tick = () => setLiveElapsedMs(Math.max(0, Date.now() - start));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [active, run.at]);

  useLayoutEffect(() => {
    if (preference !== undefined) return;
    if (waitingForInput) {
      setSettledOpen(false);
      return;
    }
    if (active) {
      setSettledOpen(true);
      return;
    }
    if (!settledOpen) return;

    const rootEl = rootRef.current;
    if (!rootEl || !shouldDeferProcessCollapse(rootEl)) {
      setSettledOpen(false);
      return;
    }

    const viewport = findScrollViewport(rootEl);
    function checkRelease(focusTarget: Node | null = document.activeElement) {
      if (!rootEl || shouldDeferProcessCollapse(rootEl, focusTarget)) return;
      setSettledOpen(false);
    }
    function handleFocusOut(event: FocusEvent) {
      const nextFocus = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      checkRelease(nextFocus);
    }
    function handleRelease() {
      checkRelease();
    }

    rootEl.addEventListener("focusout", handleFocusOut);
    document.addEventListener("selectionchange", handleRelease);
    viewport?.addEventListener("scroll", handleRelease, { passive: true });
    return () => {
      rootEl.removeEventListener("focusout", handleFocusOut);
      document.removeEventListener("selectionchange", handleRelease);
      viewport?.removeEventListener("scroll", handleRelease);
    };
  }, [active, preference, settledOpen, waitingForInput]);

  const open = resolveProcessOpenState({
    preference,
    active,
    settledOpen,
    waitingForInput,
  });

  useLayoutEffect(() => {
    if (preference !== true) return;
    const root = rootRef.current;
    const panel = root?.querySelector('[data-slot="collapsible-content-panel"]');
    if (!root || !panel) return;
    const animations = panel.getAnimations();
    if (animations.length === 0) {
      revealProcessDetails(root);
      return;
    }
    let cancelled = false;
    // The collapsible animates its height inside the timeline's scroll viewport.
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (!cancelled) revealProcessDetails(root);
    });
    return () => { cancelled = true; };
  }, [preference]);

  if (!shouldRenderProcessLine(run)) return null;
  const fileChanges = groupProcessFileChanges(run);

  const durationLabel = active
    ? formatRunDuration(liveElapsedMs)
    : formatRunDuration(run.durationMs);
  const statusText = run.status === "stopping"
    ? "正在停止"
    : active
      ? (durationLabel ? `已运行 ${durationLabel}` : "正在运行")
      : (durationLabel ? `已运行 ${durationLabel}` : "本轮过程");

  const metaParts: string[] = [];
  if (run.steps.length > 0) metaParts.push(`${run.steps.length} 步`);
  if (fileChanges.length > 0) metaParts.push(`改动 ${fileChanges.length} 个文件`);
  const stopLabel = !active && run.stopReason && run.stopReason !== "stop"
    ? getStopReasonLabel(run.stopReason)
    : "";
  if (stopLabel) metaParts.push(stopLabel);

  const hasError = run.errors.length > 0 || run.steps.some(step => step.status === "failed");

  return (
    <div ref={rootRef} data-process-run={run.runId} className="w-full max-w-2xl">
      <Collapsible open={open} onOpenChange={setPreference}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              "text-ui hover:bg-accent inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 transition-colors duration-fast",
              hasError ? "text-error-text" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active ? <AgentOrb size={12} aria-label="运行中" /> : null}
            <span className="tabular-nums">{statusText}</span>
            {metaParts.length > 0 ? (
              <span className="text-muted-foreground/80 text-xs">
                · {metaParts.join(" · ")}
              </span>
            ) : null}
            <ChevronRight
              aria-hidden
              className={cn(
                "size-3.5 shrink-0 transition-transform duration-moderate ease-fluid",
                open && "rotate-90",
              )}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ProcessStepList
            steps={run.steps}
            fileChanges={fileChanges}
            validations={run.validations}
            errors={run.errors}
            onOpenFileTab={onOpenFileTab}
            footer={!active && projectId ? <RunRecordDialog projectId={projectId} recordId={run.runId} /> : undefined}
          />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
