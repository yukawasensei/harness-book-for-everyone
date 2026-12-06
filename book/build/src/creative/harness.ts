import { randomUUID } from "node:crypto";
import { verifyDelivery } from "../agent-v2/check.js";
import { COMPILED_BOARD } from "../agent-v2/workspace.js";
import { RunRecords } from "../project/run-records.js";
import { demoDraft } from "../server/demo.js";
import { WorkspaceRuns, type WorkspaceScript } from "../server/runs.js";
import type { WorkspaceAccepted } from "../server/protocol.js";
import type { Turn } from "../testing/fake-model.js";
import { confirmedInput } from "./input.js";
import { invoke, type Runtime } from "./call.js";
import { fakeDirections } from "./fake.js";
import type { CreativeRecord, Arm } from "./types.js";

export async function runHarness(r: Runtime, arm: Arm, record: CreativeRecord) {
  const project = r.project;
  const options = r.options;
  const directions = () => ({
    call: "ask_user", args: { question: "想从哪个故事方向开始？",
      options: fakeDirections(r.spec).options.map(option => ({ label: option.title, description: option.logline })) },
  } satisfies Turn);
  const script: WorkspaceScript | undefined = options.fake ? (_project, message) => {
    if (message.delivery_id) return options.turns?.("board", "revision") ?? [
      { call: "write_file", args: { path: "diagnosis.md", content: "复核结尾的可见选择，并保留一次确认动作。" } },
      ...demoDraft(r.spec),
    ];
    if (message.text.includes("先提问")) return options.turns?.("story", "directions") ?? [directions()];
    return options.turns?.("board", "stage") ?? demoDraft(r.spec);
  } : undefined;
  const runs = new WorkspaceRuns({ root: r.root, skills: r.skills, modelLabel: record.model, selected: options.model,
    script, timeoutMs: options.timeoutMs, maxTokens: options.maxTokens });
  const stats = new RunRecords(project);
  async function collect(accepted: WorkspaceAccepted, purpose: string) {
    const start = Date.now();
    const result = await runs.wait(project);
    const entries = stats.read(accepted.run_id).events.flatMap(row => row.event ? [row.event] : []);
    const events = project.history.events.filter(event => event.run_id === accepted.run_id);
    const first = entries.find(entry => entry.type === "run_start");
    const last = entries.find(entry => entry.type === "run_end");
    const tools = Array.isArray(first?.tools) ? first.tools as string[] : [];
    const executions = events.filter(event => event.type === "tool" && event.data.status !== "running");
    const errors = Array.isArray(last?.errors) ? last.errors.filter((error): error is string => typeof error === "string") : [];
    const reason = result?.reason ?? "runtime_error";
    r.calls.push({ stage: purpose === "directions" ? "story" : "board", purpose, model: record.model,
      model_config: { ...(typeof first?.context_notes === "object" ? first.context_notes : {}), maxRetries: 0 },
      input: { prompt: first?.prompt, context_notes: first?.context_notes }, output: entries
        .filter(entry => entry.type === "assistant" && typeof entry.text === "string")
        .map(entry => ({ content: [{ type: "text", text: entry.text }] })),
      entries, model_calls: result?.turns ?? 0, duration_ms: typeof last?.duration_ms === "number" ? last.duration_ms : Date.now() - start,
      usage: result?.usage ?? null, stop_reason: reason, errors, tools, tool_calls: executions.length,
      rejected_calls: executions.filter(event => event.type === "tool" && event.data.status === "failed").length });
    return { reason, card: project.card };
  }
  try {
    const request = confirmedInput(r.spec);
    const draft = "请按确认简报完成故事、逐场剧本、设定与分镜，完整校验拼装后用 deliver 交付。";
    let delivery;
    if (arm === "harness-no-directions") {
      record.selection.strategy = "skip";
      delivery = await collect(runs.send(project, { text: `${request}\n${draft}`, request_id: randomUUID() }), "draft");
    } else {
      const proposed = await collect(runs.send(project, { text: `${request}\n先提问：用 ask_user 提供故事方向。用户选择后，${draft}`, request_id: randomUUID() }), "directions");
      if (proposed.reason !== "waiting_for_user" || proposed.card?.type !== "question") throw new Error("方向未提交");
      const card = proposed.card;
      const selectionStarted = performance.now(), strategy = options.strategy ?? "D1";
      record.selection.strategy = strategy;
      let option = card.data.options[0];
      if (strategy === "third-party") {
        const selector = options.selectorModel;
        if (!selector || `${selector.provider}/${selector.id}` === record.model.replace(/^fake:/, "")) throw new Error("第三方选择须配置不同的 selectorModel");
        const result = await invoke(r, "story", "selection", { model: selector,
          prompt: `${request}\n候选：${JSON.stringify(card.data.options)}\n只选一个，返回 JSON {"option_id":"选项ID","reason":"理由"}。`,
          direct: { system: "你是独立方向选择者，只比较已确认简报适配度。", fakeText: '{"option_id":"2","reason":"适配单室规模"}' } });
        if (result.stop_reason !== "stop") throw new Error("第三方选择失败");
        const value = JSON.parse(result.text) as { option_id?: string; reason?: string };
        const chosen = card.data.options.find(item => item.id === value.option_id);
        if (!chosen || typeof value.reason !== "string" || !value.reason.trim()) throw new Error("第三方选择结果不合法");
        option = chosen;
        record.selection.result = value;
      }
      record.selection.option_id = `D${option.id}`;
      record.selection.duration_ms = Math.round(performance.now() - selectionStarted);
      delivery = await collect(runs.answer(project, card.data.id, option.id, randomUUID()), "draft");
    }
    if (delivery.reason !== "awaiting_review" || delivery.card?.type !== "delivery") throw new Error("分镜未交稿");
    if (arm === "harness+diagnosis") {
      delivery = await collect(runs.revise(project, delivery.card.data.id,
        "按诊断技能检查成稿，把影响最大的一项建议记到 diagnosis.md。处理发现的关键问题，校验重拼后交稿。",
        randomUUID()), "diagnosis-revision");
      if (delivery.reason !== "awaiting_review" || delivery.card?.type !== "delivery") throw new Error("诊断返工未交稿");
    }
    const { result, story, script: scriptArtifact, bible, board } = verifyDelivery(project.workspace);
    if (!result.ok || !story || !scriptArtifact || !bible || !board ||
        !delivery.card.data.files.some(file => file.path === COMPILED_BOARD)) {
      throw new Error(`交付结构或拼装未通过：${JSON.stringify(result.errors)}`);
    }
    project.adopt(delivery.card.data.id);
    record.artifacts = { story, script: scriptArtifact, bible, board };
  } finally { await runs.close(); }
}
