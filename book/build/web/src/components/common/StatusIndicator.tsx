import { cn } from "@/lib/utils";

/** 运行与状态指示：涵盖工作区待处理态及现有审阅/工序展示态。 */
export type ProcessStatus =
  | "locked"
  | "ready"
  | "running"
  | "pending_review"
  | "adopted"
  | "stale"
  | "waiting";

export type ReviewStatus =
  | "pending"
  | "adopted"
  | "discarded"
  | "changes_requested";

export type StatusIndicatorValue =
  | { kind: "process"; status: ProcessStatus }
  | { kind: "review"; status: ReviewStatus };

type Tone = "success" | "warning" | "primary" | "muted" | "destructive";

const PROCESS_LABELS: Record<ProcessStatus, string> = {
  locked: "锁定",
  ready: "可运行",
  running: "进行中",
  pending_review: "待审阅",
  adopted: "已采用",
  stale: "待更新",
  waiting: "待处理",
};

const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "待审阅",
  adopted: "已采用",
  discarded: "已丢弃",
  changes_requested: "要求修改",
};

const PROCESS_TONE: Record<ProcessStatus, Tone> = {
  locked: "muted",
  ready: "muted",
  running: "primary",
  pending_review: "primary",
  adopted: "success",
  stale: "warning",
  waiting: "warning",
};

const REVIEW_TONE: Record<ReviewStatus, Tone> = {
  pending: "primary",
  adopted: "success",
  discarded: "muted",
  changes_requested: "warning",
};

const DOT_CLASS: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  primary: "bg-primary",
  muted: "bg-muted-foreground/40",
  destructive: "bg-destructive",
};

const TEXT_CLASS: Record<Tone, string> = {
  success: "text-success-text",
  warning: "text-warning-text",
  primary: "text-primary",
  muted: "text-muted-foreground",
  destructive: "text-destructive-text",
};

export function statusLabel(value: StatusIndicatorValue): string {
  return value.kind === "process"
    ? PROCESS_LABELS[value.status]
    : REVIEW_LABELS[value.status];
}

function toneOf(value: StatusIndicatorValue): Tone {
  return value.kind === "process"
    ? PROCESS_TONE[value.status]
    : REVIEW_TONE[value.status];
}

/** 小圆点 + 可选中文状态文案；颜色只走语义 token。
 * showLabel `"auto"`：祖先 `@container` 够宽才显示文案（文件树窄栏用）。 */
export function StatusIndicator({
  value,
  showLabel = true,
  className,
}: {
  value: StatusIndicatorValue;
  showLabel?: boolean | "auto";
  className?: string;
}) {
  const tone = toneOf(value);
  const label = statusLabel(value);
  const auto = showLabel === "auto";
  const visible = showLabel === true;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1", className)} title={label}>
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASS[tone])} aria-hidden />
      {visible || auto ? (
        <>
          <span className={cn(
            "text-xs leading-none",
            TEXT_CLASS[tone],
            auto && "hidden @[12rem]:inline",
          )}>{label}</span>
          {auto ? <span className="sr-only @[12rem]:hidden">{label}</span> : null}
        </>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );
}
