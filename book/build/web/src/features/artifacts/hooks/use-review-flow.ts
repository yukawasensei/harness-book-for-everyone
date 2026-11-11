import { useEffect, useState, type FormEvent } from "react";
import type { Stage } from "../../../../../src/contracts/index.js";
import type { StageState } from "../../../../../src/workflow/index.js";
import {
  demoChangeNote,
  demoRevisionNotice,
  looksLikeQuota,
  looksLikeUpstreamBlock,
  primaryAdoptLabel,
  reviewDisableReasons,
  reviewLabels,
  stageNames,
} from "../lib/presentation.js";
import { submitRequestChangesAndRevise } from "../lib/review-submit.js";

export type ReviewOpen = "changes" | "discard" | "adopt" | null;

/** 审阅按钮禁用原因与弹窗状态；头部与 ReviewPanel 共用。 */
export function useReviewFlow({
  stage, state, version, loaded, busy, implemented = true,
  runReason, demo, onReview, onRevise,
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
  onRevise: () => void;
}) {
  const [open, setOpen] = useState<ReviewOpen>(null);
  const exampleNote = demoChangeNote(stage);
  const [note, setNote] = useState(demo ? exampleNote : "");

  useEffect(() => {
    setOpen(null);
    setNote(demo ? demoChangeNote(stage) : "");
  }, [stage, version, demo]);

  const review = version === null ? null : state?.reviews?.[version];
  const status = review?.status ?? (state?.adopted_version === version && version !== null ? "adopted" : "pending");
  const current = state?.adopted_version === version && version !== null;
  const hasAdoptedVersion = state?.adopted_version != null;
  const adoptLabel = primaryAdoptLabel(stage, hasAdoptedVersion);

  const reason = !implemented ? `${stageNames[stage]}暂未开放，当前没有可审阅版本。`
    : version === null ? "尚无版本，请先运行阶段。"
      : busy ? reviewDisableReasons.busy
        : !loaded ? "请等版本内容加载完成后再审阅。"
          : status !== "pending" && status !== "adopted" ? `此版本${reviewLabels[status]}，不能重复审阅。` : null;

  const adoptReason = busy ? reviewDisableReasons.busy
    : !loaded ? "请等待版本内容加载。"
      : current ? reviewDisableReasons.adopted
        : status === "discarded" ? reviewDisableReasons.discarded
          : looksLikeUpstreamBlock(runReason) ? reviewDisableReasons.upstream
            : runReason;

  const discardReason = current ? "当前版本已采用，不可丢弃。" : reason;
  const changesReason = busy ? reviewDisableReasons.busy
    : looksLikeQuota(runReason) ? reviewDisableReasons.quota
      : status === "changes_requested" ? null
        : reason;
  const editedDemoNotice = demoRevisionNotice(demo, note, stage);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!open || version === null) return;
    if (open === "changes") {
      if (await submitRequestChangesAndRevise(note, onReview, onRevise)) setOpen(null);
      return;
    }
    const op = open === "adopt" ? "adopt" : "discard";
    if (await onReview(op)) setOpen(null);
  }

  function requestAdopt() {
    if (state?.adopted_version !== null) setOpen("adopt");
    else void onReview("adopt");
  }

  return {
    open, setOpen, note, setNote, exampleNote, editedDemoNotice,
    review, status, current, adoptLabel, reason, adoptReason, discardReason, changesReason,
    handleSubmit, requestAdopt,
  };
}

export type ReviewFlow = ReturnType<typeof useReviewFlow>;
