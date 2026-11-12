import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import {
  looksLikeUpstreamBlock,
  primaryAdoptLabel,
  reviewDisableReasons,
  reviewLabels,
  stageNames,
} from "../lib/presentation.js";

export type ReviewOpen = "discard" | "adopt" | null;

/** 审阅按钮禁用原因与弹窗状态；头部与 ReviewPanel 共用。 */
export function useReviewFlow({
  stage, state, version, loaded, busy, implemented = true,
  runReason, onReview,
}: {
  stage: Stage;
  implemented?: boolean;
  state?: StageState;
  version: number | null;
  loaded: boolean;
  busy: boolean;
  demo: boolean;
  runReason: string | null;
  onReview: (operation: "adopt" | "discard" | "request-changes", note?: string) => Promise<boolean>;
  /** Legacy callers may pass this; revision submission now uses submitRevision. */
  onRevise?: () => void;
}) {
  const [open, setOpen] = useState<ReviewOpen>(null);
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => { setOpen(null); }, [stage, version]);

  const review = version === null ? null : state?.reviews?.[version];
  const status = review?.status ?? (state?.adopted_version === version && version !== null ? "adopted" : "pending");
  const current = state?.adopted_version === version && version !== null;
  const hasAdoptedVersion = state?.adopted_version != null;
  const adoptLabel = primaryAdoptLabel(stage, hasAdoptedVersion, version);

  const reason = !implemented ? `${stageNames[stage]}暂未开放，当前没有可审阅版本。`
    : version === null ? "尚无版本，请先运行阶段。"
      : busy || submitting ? reviewDisableReasons.busy
        : !loaded ? "请等版本内容加载完成后再审阅。"
          : status !== "pending" && status !== "adopted" ? `此版本${reviewLabels[status]}，不能重复审阅。` : null;

  const adoptReason = reason ?? (busy ? reviewDisableReasons.busy
    : !loaded ? "请等待版本内容加载。"
      : current ? reviewDisableReasons.adopted
        : status === "discarded" ? reviewDisableReasons.discarded
          : looksLikeUpstreamBlock(runReason) ? reviewDisableReasons.upstream
            : runReason);

  const discardReason = current ? "当前版本已采用，不可丢弃。" : reason;

  async function submit(operation: "adopt" | "discard") {
    if (inFlight.current || (operation === "adopt" ? adoptReason : discardReason)) return false;
    inFlight.current = true;
    setSubmitting(true);
    try { return await onReview(operation); }
    finally { inFlight.current = false; setSubmitting(false); }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!open || version === null) return;
    if (await submit(open)) setOpen(null);
  }

  function requestAdopt() {
    if (adoptReason || inFlight.current) return;
    if (hasAdoptedVersion) setOpen("adopt");
    else void submit("adopt");
  }

  return {
    open, setOpen, submitting,
    review, status, current, adoptLabel, reason, adoptReason, discardReason,
    handleSubmit, requestAdopt,
  };
}

export type ReviewFlow = ReturnType<typeof useReviewFlow>;
