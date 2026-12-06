import type { Usage } from "@earendil-works/pi-ai";
import type { SceneChanges } from "../contracts/index.js";

// 旧共享协议的类型引用。
export declare function runStage(): Promise<{
  stop_reason: string;
  errors: string[];
  duration_ms: number;
  turns: number;
  max_turns: number;
  tool_calls: number;
  rejected_calls: number;
  coerced_args: number;
  usage: Usage | undefined;
  scene_changes?: SceneChanges;
}>;
