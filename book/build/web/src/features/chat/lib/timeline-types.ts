import type {
  WorkspaceCheck,
  WorkspaceEventData,
  WorkspaceStopReason,
} from "@server/protocol";

export interface ProcessValidationItem {
  scope: string;
  check: WorkspaceCheck;
}

export interface ProcessToolStep {
  stepId: string;
  tool: string;
  title: string;
  status: "running" | "succeeded" | "failed" | "cancelled";
  detail?: string;
  durationMs?: number;
  validations: ProcessValidationItem[];
  errorMessage?: string;
}

export interface ProcessFileChange {
  changeId: string;
  path: string;
  beforeHash: string | null;
  afterHash: string | null;
  actor: "agent" | "user" | "system";
  stepId?: string;
  validations: ProcessValidationItem[];
}

export interface ProcessErrorItem {
  code: string;
  message: string;
  stepId?: string;
}

export interface ProcessRunEntry {
  kind: "process_run";
  id: string;
  runId: string;
  at: string;
  model?: string;
  status: "running" | "stopping" | "finished";
  stopReason?: WorkspaceStopReason;
  durationMs?: number;
  turns?: number;
  steps: ProcessToolStep[];
  fileChanges: ProcessFileChange[];
  validations: ProcessValidationItem[];
  errors: ProcessErrorItem[];
}

export interface UserMessageEntry {
  kind: "user_message";
  id: string;
  at: string;
  text: string;
  skillId?: string;
  refs?: string[];
}

export interface AssistantMessageEntry {
  kind: "assistant_message";
  id: string;
  messageId: string;
  runId: string | null;
  at: string;
  text: string;
  streaming: boolean;
  showHeader: boolean;
}

export interface QuestionResolvedEntry {
  kind: "question_resolved";
  id: string;
  questionId: string;
  at: string;
  prompt: string;
  optionLabel?: string;
  superseded?: boolean;
}

export interface DeliveryResolvedEntry {
  kind: "delivery_resolved";
  id: string;
  deliveryId: string;
  at: string;
  summary: string;
  files: WorkspaceEventData["delivery"]["files"];
  decision: "adopted" | "changes_requested" | "superseded";
  snapshotId?: string;
  nextStep?: string;
  note?: string;
}

export interface StandaloneErrorEntry {
  kind: "standalone_error";
  id: string;
  at: string;
  code: string;
  message: string;
}

export type TimelineEntry =
  | UserMessageEntry
  | ProcessRunEntry
  | AssistantMessageEntry
  | QuestionResolvedEntry
  | DeliveryResolvedEntry
  | StandaloneErrorEntry;

export interface PendingQuestionCard {
  kind: "question";
  id: string;
  at: string;
  prompt: string;
  options: { id: string; label: string; description?: string }[];
}

export interface PendingDeliveryCard extends Pick<WorkspaceEventData["delivery"], "id" | "summary" | "files" | "storyboard"> {
  kind: "delivery";
  at: string;
}

export type PendingCard = PendingQuestionCard | PendingDeliveryCard;

export interface AggregatedTimeline {
  entries: TimelineEntry[];
  pendingCard: PendingCard | null;
}
