import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { configuredModel } from "../src/agent/model.js";
import { verifyDelivery } from "../src/agent-v2/check.js";
import { optional } from "../src/agent-v2/history.js";
import { WorkspaceProjects, type ProjectWorkspace } from "../src/agent-v2/project.js";
import { briefMarkdown } from "../src/agent-v2/render.js";
import { WorkspaceSkills } from "../src/agent-v2/skills.js";
import { COMPILED_BOARD } from "../src/agent-v2/workspace.js";
import { loadCreativeCases, type CreativeCase } from "../src/creative/cases.js";
import { checkRename, stopForRepeatedFailure, summarizeTurns, type BaselineTurn } from "../src/eval/agent-baseline.js";
import { RunRecords } from "../src/project/run-records.js";
import { traceLines } from "../src/project/trace-reader.js";
import { demoDraft, workspaceDemo } from "../src/server/demo.js";
import type { WorkspaceEvent } from "../src/server/protocol.js";
import { WorkspaceRuns, type WorkspaceRunResult } from "../src/server/runs.js";
import { redactTrace } from "../src/server/trace-secrets.js";

const root = resolve(import.meta.dirname, "..");
const DEFAULT_REPEAT = 3;
const MAX_PROJECTS = 8;

interface EvalCase extends CreativeCase {
  title: string;
  source: string;
  old_name: string;
  new_name: string;
}

function loadCases(): EvalCase[] {
  const source = "evals/fixtures/topic.json";
  const topic = JSON.parse(readFileSync(join(root, source), "utf8")) as { title: string; logline: string; genre: string; audience: string };
  const comedy = loadCreativeCases(root).find(spec => spec.id === "comedy");
  if (!comedy) throw new Error("缺少礼仪喜剧用例");

  return [{
    id: "ferry", source, title: topic.title, genre: topic.genre, idea: topic.logline,
    old_name: "何蔚", new_name: "叶澄",
    brief: {
      genre: topic.genre, audience: topic.audience, target_minutes: 1,
      theme: "给人留出开口和等待的时间", must_include: ["何蔚", "旧候船亭", "时刻表"], avoid: [],
      max_locations: 1, max_characters: 3,
      sources: { genre: "user", audience: "user", target_minutes: "user", theme: "user", must_include: "user",
        avoid: "user", max_locations: "user", max_characters: "user" },
    },
  }, {
    ...comedy, source: "evals/creative/cases.json#comedy", title: "礼仪喜剧",
    old_name: comedy.brief.must_include[0], new_name: "江遥",
  }];
}

function clean(text: string): string {
  return String(redactTrace(text)).replaceAll(root + "/", "");
}

function captureText(project: ProjectWorkspace) {
  return new Map(project.capture().map(({ path }) => [path, project.content(path) ?? ""]));
}

type AcceptanceTurn = Omit<BaselineTurn, "observed_length"> & { observed_length: boolean | null };

export function observeLength(
  project: ProjectWorkspace, runId: string, result: Pick<WorkspaceRunResult, "reason" | "turns">,
): boolean | null {
  if (result.reason === "length") return true;
  const path = project.workspace.systemPath(`runs/${runId}.jsonl`);
  const scan = { truncated: false };
  let first: Record<string, unknown> | undefined, last: Record<string, unknown> | undefined;
  let turns = 0, complete = true;
  const foundLength = optional(() => {
    for (const { event } of traceLines(path, scan)) {
      if (!event) { complete = false; continue; }
      first ??= event;
      last = event;
      if (event.type !== "assistant") continue;
      if (event.stop_reason === "length") return true;
      turns++;
      if (event.turn !== turns || typeof event.stop_reason !== "string") complete = false;
    }
  });
  if (foundLength) return true;
  if (scan.truncated || !complete || first?.type !== "run_start" || first.run_id !== runId ||
      last?.type !== "run_end" || last.run_id !== runId || last.stop_reason !== result.reason ||
      last.turns !== result.turns || turns !== result.turns) return null;
  return false;
}

function summarizeAcceptanceTurns(turns: AcceptanceTurn[], planned: number) {
  const length_unknown = turns.filter(turn => turn.observed_length === null).length;
  const summary = summarizeTurns(turns.map(turn => ({ ...turn, observed_length: turn.observed_length === true })), planned);
  return { ...summary, length_observed: length_unknown ? null : summary.length_observed, length_unknown };
}

async function runTurn(
  runs: WorkspaceRuns, project: ProjectWorkspace, phase: "generate" | "rename", text: string, refs?: string[],
): Promise<AcceptanceTurn> {
  const { run_id } = runs.send(project, { text, request_id: phase, refs });
  const result = await runs.wait(project);
  const events = project.history.events.filter(event => event.run_id === run_id);
  const ending = events.find(event => event.type === "run_finished");
  if (!result || !ending) throw new Error(`运行 ${run_id} 缺少结束记录`);

  const delivery = events.find((event): event is Extract<WorkspaceEvent, { type: "delivery" }> => event.type === "delivery");
  const delivered_files = delivery?.data.files.map(file => file.path) ?? [];
  const verification = verifyDelivery(project.workspace);
  const delivered = result.reason === "awaiting_review" && delivered_files.includes(COMPILED_BOARD) && verification.result.ok;
  const record = new RunRecords(project).read(run_id);
  const observed_length = observeLength(project, run_id, result);
  const rawErrors = record.events.find(({ event }) => event?.type === "run_end")?.event?.errors;
  const errors = Array.isArray(rawErrors) ? rawErrors.filter((error): error is string => typeof error === "string") : [];
  const finding = verification.check.errors[0];
  let failure: string | null = null;
  if (observed_length) failure = "length";
  else if (result.reason === "error") failure = clean(errors.at(-1)?.split("\n")[0] ?? "error");
  else if (result.reason !== "stop" && result.reason !== "awaiting_review") failure = result.reason;
  else if (finding) failure = `structure: ${finding.file} ${finding.field} ${finding.message}`;
  else if (!delivered) failure = verification.result.errors[0]?.message ?? "未交付编译分镜";
  else if (observed_length === null) failure = "length_unknown";

  return { run_id, trace: `projects/${project.meta.id}/.reelloom/runs/${run_id}.jsonl`,
    stop_reason: result.reason, duration_ms: ending.data.duration_ms, turns: result.turns, usage: result.usage ?? null,
    observed_length, compactions: record.compactions ?? [], errors, check: verification.check,
    assembly: verification.result, delivered_files, delivered, failure };
}

type Rename = AcceptanceTurn & ReturnType<typeof checkRename>;
interface Attempt {
  case_id: string;
  repeat: number;
  project: string;
  session: string;
  generation: AcceptanceTurn;
  rename: Rename | null;
  rename_skipped: string | null;
  failure: string | null;
}

async function main() {
  const { values } = parseArgs({ options: {
    repeat: { type: "string", default: String(DEFAULT_REPEAT) },
    "update-baseline": { type: "boolean" },
  } });
  const repeat = Number(values.repeat);
  const fake = process.env.EVAL_FAKE === "1";
  const cases = loadCases();
  const planned = cases.length * repeat;
  if (!Number.isSafeInteger(planned) || !Number.isInteger(repeat) || repeat < 1) throw new Error("--repeat 须为正整数");
  if (!fake && planned > MAX_PROJECTS) throw new Error("真实模型每批最多 8 个端到端项目（--repeat 至多 4）");
  if (values["update-baseline"] && repeat !== DEFAULT_REPEAT) throw new Error("写入基线要求 --repeat 3");

  const selected = fake ? undefined : configuredModel(root);
  const config = fake ? "offline" : selected?.provider === "ollama" ? "qwen" : "deepseek";
  const model = selected ? `${selected.provider}/${selected.id}` : "offline-script";
  const directory = join(root, "evals/runs/local/c1-eval",
    `${config}-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const resultPath = join(directory, "summary.json");
  const attempts: Attempt[] = [];
  let stopped: string | null = null;
  function save() {
    const renames = attempts.flatMap(attempt => attempt.rename ? [attempt.rename] : []);
    const evidence = {
      pipeline_version: "reelloom-agent-v1", model, config, fake, thinking: "off",
      token_source: fake ? "scripted" : "sdk_provider_usage_including_cache", run_dir: relative(root, directory),
      planned, repeat, case_specs: cases, stopped, attempted: attempts.length,
      passed: attempts.filter(attempt => attempt.rename && !attempt.failure).length,
      generation: summarizeAcceptanceTurns(attempts.map(attempt => attempt.generation), planned),
      rename: { ...summarizeAcceptanceTurns(renames, planned), synchronized: renames.filter(rename => rename.synchronized).length },
      attempts,
    };
    writeFileSync(resultPath, JSON.stringify(evidence, null, 2) + "\n", { mode: 0o600 });
    return evidence;
  }

  console.log("证据", relative(root, resultPath));
  save();
  const projects = new WorkspaceProjects(directory, clean);
  let previousFailure: string | null = null;
  for (const spec of cases) {
    for (let index = 1; index <= repeat; index++) {
      const project = projects.create(spec.title);
      const projectPath = `projects/${project.meta.id}`;
      project.save("brief.md", briefMarkdown(spec.brief, spec.idea));
      const runs = new WorkspaceRuns({ root, skills: new WorkspaceSkills(), selected, modelLabel: model,
        script: fake ? (workspace, message) => message.text.startsWith("同会话改名：")
          ? workspaceDemo(workspace, message) : demoDraft(spec) : undefined });
      try {
        const generation = await runTurn(runs, project, "generate",
          `按 brief.md 直接创作原创短片。点子：${spec.idea}\n主角叫${spec.old_name}。无需追问，` +
          "用一场和 2–4 个镜头完成故事、剧本、设定集和分镜。全量校验、拼装后用 deliver 交付简报、稿件和编译分镜。",
          ["brief.md"]);
        const attempt: Attempt = { case_id: spec.id, repeat: index, project: projectPath,
          session: `${projectPath}/.reelloom/session/conversation.jsonl`, generation, rename: null,
          rename_skipped: generation.failure, failure: generation.failure };
        attempts.push(attempt);
        save();
        if (!generation.failure) {
          const before = captureText(project);
          const rename = await runTurn(runs, project, "rename",
            `同会话改名：把主角${spec.old_name}改名为${spec.new_name}。同步工作区所有相关文件（含 brief.md），` +
            "保留剧情和角色 ID，检查旧名无残留，重拼分镜并交稿。");
          const names = checkRename(before, captureText(project), spec.old_name, spec.new_name);
          const failure = rename.failure ?? (names.synchronized ? null : "改名未同步");
          attempt.rename = { ...rename, ...names, failure };
          attempt.failure = failure;
        }
        if (stopForRepeatedFailure(previousFailure, attempt.failure)) stopped = attempt.failure;
        previousFailure = attempt.failure;
        console.log(JSON.stringify({ case: spec.id, repeat: index, generate: generation.stop_reason,
          rename: attempt.rename?.stop_reason ?? null, failure: attempt.failure }));
        save();
      } finally {
        await runs.close();
      }
      if (stopped) break;
    }
    if (stopped) break;
  }

  const evidence = save();
  if (values["update-baseline"] && evidence.attempted === planned) {
    const baseline = join(root, "evals/baselines", `agent-v1-${config}.json`);
    writeFileSync(baseline, JSON.stringify(evidence, null, 2) + "\n");
    console.log("基线", relative(root, baseline));
  }
  if (evidence.passed !== planned) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch(error => {
    console.error(clean(String(error)));
    process.exitCode = 1;
  });
}
