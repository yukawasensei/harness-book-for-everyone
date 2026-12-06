import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { configuredModel, scrubSecrets } from "../src/agent/model.js";
import { WorkspaceProjects } from "../src/agent-v2/project.js";
import { briefMarkdown } from "../src/agent-v2/render.js";
import { verifyDelivery } from "../src/agent-v2/check.js";
import { WorkspaceSkills } from "../src/agent-v2/skills.js";
import { WorkspaceRuns } from "../src/server/runs.js";
import { demoDraft, workspaceDemo } from "../src/server/demo.js";
import { COMPILED_BOARD } from "../src/agent-v2/workspace.js";
import { RunRecords } from "../src/project/run-records.js";
import { redactTrace } from "../src/server/trace-secrets.js";
import type { WorkspaceEvent } from "../src/server/protocol.js";

const root = resolve(import.meta.dirname, "..");

async function main() {
  const fake = process.env.EVAL_FAKE === "1";
  const selected = fake ? undefined : configuredModel(root);
  const directory = join(root, "evals/runs/local/b2-backend",
    `${selected?.provider ?? "offline"}-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}`);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const projects = new WorkspaceProjects(directory, text => String(redactTrace(text.replaceAll(root + "/", ""))));
  const project = projects.create("候车亭短片");
  const modelLabel = selected ? `${selected.provider}/${selected.id}` : "offline-script";
  const runs = new WorkspaceRuns({ root, skills: new WorkspaceSkills(), selected, modelLabel,
    script: fake ? (project, message) => project.content(COMPILED_BOARD) === undefined ? demoDraft() : workspaceDemo(project, message) : undefined });
  const idea = "末班车前，志愿者发现候车亭的时刻表被雨水冲得模糊。她想重写，陌生来客却要她留一格空白。";
  project.save("brief.md", briefMarkdown({
    genre: "剧情", audience: "普通观众", target_minutes: 1, max_locations: 1, max_characters: 2,
    sources: { genre: "user", audience: "user", target_minutes: "user", max_locations: "user", max_characters: "user" },
  }, idea));
  const evidence = { model: modelLabel, project: project.meta.id, session: `projects/${project.meta.id}/.reelloom/session/conversation.jsonl`,
    attempts: [] as Array<Record<string, unknown>>, passed: false };
  const resultPath = join(directory, "summary.json");
  const save = () => writeFileSync(resultPath, scrubSecrets(JSON.stringify(evidence, null, 2)) + "\n", { mode: 0o600 });
  console.log("证据目录", relative(root, directory));
  save();

  async function turn(name: string, text: string, refs?: string[]) {
    const accepted = runs.send(project, { text, request_id: name, refs });
    const result = await runs.wait(project);
    const record = new RunRecords(project).read(accepted.run_id);
    const events = project.history.events.filter(event => event.run_id === accepted.run_id);
    const ending = events.find(event => event.type === "run_finished");
    const delivery = events.find((event): event is Extract<WorkspaceEvent, { type: "delivery" }> => event.type === "delivery");
    const trace = record.events.flatMap(event => event.event ? [event.event] : []);
    const observedLength = trace.some(event => event.type === "assistant" && event.stop_reason === "length");
    const attempt = { name, run_id: accepted.run_id, stop_reason: result?.reason, duration_ms: ending?.data.duration_ms,
      turns: result?.turns, tokens: result?.usage?.totalTokens, observed_length: observedLength, compactions: record.compactions,
      errors: trace.find(event => event.type === "run_end")?.errors, delivery: delivery?.data.files.map(file => file.path),
      trace: `projects/${project.meta.id}/.reelloom/runs/${accepted.run_id}.jsonl` };
    evidence.attempts.push(attempt);
    save();
    console.log(JSON.stringify({ name, reason: result?.reason, turns: result?.turns, tokens: result?.usage?.totalTokens, observedLength }));
    return { result, delivery, observedLength };
  }

  try {
    const start = await turn("generate", `${idea} 直接完成一部约一分钟的原创短片，无需追问。主角叫林宁。用一场和 2–4 个镜头，按需查阅工作区技能，从故事写到分镜。使用 check 和 assemble_board 后，以 deliver 提交编译分镜及相关稿件。`, ["brief.md"]);
    const first = verifyDelivery(project.workspace);
    evidence.attempts[0].verification = first.result;
    save();
    if (start.result?.reason === "error" && !start.result?.usage) throw new Error("首轮运行失败，详见运行记录");
    const previous = project.capture().filter(file => project.content(file.path)?.includes("林宁"));
    const rename = await turn("rename", "同一个短片，把主角林宁全局改成叶澄。同步所有相关文件，包括简报、故事、剧本、设定和分镜，重拼后交稿。");
    const revised = verifyDelivery(project.workspace);
    const remaining = project.capture().filter(file => project.content(file.path)?.includes("林宁")).map(file => file.path);
    const synchronized = previous.length > 0 && previous.every(file => project.content(file.path)?.includes("叶澄"));
    evidence.attempts[1].verification = { check: revised.result, synchronized, remaining, original_paths: previous.map(file => file.path) };
    save();

    const prompts = [
      "只读核对，故事标题是什么？", "只读核对，主角现在叫什么？", "只读核对，主要场景是什么？",
      "只读列出工作区中的剧本场次。", "只读核对，设定集里的主要道具是什么？", "只读校验分镜的镜头编号。",
      "只读核对，分镜第一镜的景别和动作是什么？", "只读核对，主角在结尾作了什么选择？",
      "用两句中文概括当前短片，保持文件原样。",
    ];
    for (const [index, prompt] of prompts.entries()) await turn(`continuity-${index + 1}`, prompt);
    evidence.passed = Boolean(start.delivery && first.result.ok && rename.delivery && revised.result.ok &&
      synchronized && !remaining.length && evidence.attempts.length === 11 &&
      evidence.attempts.every(attempt => !attempt.observed_length && attempt.stop_reason !== "error" && attempt.stop_reason !== "aborted"));
    if (!evidence.passed) process.exitCode = 1;
  } finally {
    await runs.close();
    save();
  }
}

await main().catch(error => {
  console.error(String(redactTrace(String(error))));
  process.exitCode = 1;
});
