import type { Usage } from '@earendil-works/pi-ai';
import type { Artifacts, Stage } from '../contracts/index.js';
import type { CreativeCase } from './cases.js';
import type { Turn } from '../testing/fake-model.js';
export const ARMS = ['single', 'harness', 'harness-no-directions', 'harness+diagnosis'] as const;
export type Arm = typeof ARMS[number];
export type SelectionStrategy = 'D1' | 'third-party';
export interface CreativeOptions {
  fake: boolean; model?: { provider: string; id: string }; strategy?: SelectionStrategy;
  selectorModel?: { provider: string; id: string }; timeoutMs?: number; maxTokens?: number;
  singleText?: string; turns?: (stage: Stage, purpose: string) => Turn[];
}
export interface CallRecord {
  stage: Stage; purpose: string; model: string; model_config: unknown;
  input: unknown; output: unknown; entries: unknown; model_calls: number;
  duration_ms: number; usage: Usage | null; stop_reason: string; errors: string[];
  tools: string[]; tool_calls: number; rejected_calls: number;
}
export interface CreativeRecord {
  id: string; genre: string; arm: Arm; fake: boolean; model: string;
  spec: CreativeCase; confirmed_input: string; brief_version: number;
  protocol: string; prompt_version: string; assembly_template: string;
  artifacts: Partial<Artifacts>; raw: string; structure_pass: boolean;
  constraint_adherence: null; errors: string[]; stop_reason: string;
  calls: CallRecord[]; duration_ms: number; model_calls: number; usage: Usage | null;
  tool_calls: number; rejected_calls: number; project: string;
  selection: { strategy: SelectionStrategy | 'skip' | 'none'; option_id: string | null; duration_ms: number; result?: unknown };
}
