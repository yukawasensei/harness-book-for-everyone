import type { IncomingMessage, ServerResponse } from "node:http";
import { parseStage } from "../contracts/index.js";
import { renderBoardMarkdown } from "../contracts/board-export.js";
import { scrubSecrets } from "../agent/model.js";
import type { ProjectStore } from "../project/store.js";
import type { StageRuns } from "./runs.js";
import { body, HttpError, validation } from "./http.js";

interface StageRoute {
  parts: string[]; method: string | undefined; id: string; url: URL;
  request: IncomingMessage; response: ServerResponse; store: ProjectStore; runs: StageRuns;
  threadFor: (value: unknown) => string; sanitize: (data: unknown) => unknown;
  respond: (status: number, data: unknown) => void;
}

/** 阶段运行、审阅和历史导出复用同一套路由边界。 */
export async function routeStage(route: StageRoute): Promise<boolean> {
  const { parts, method, id, url, request, response, store, runs, threadFor, sanitize, respond } = route;
  if (parts.length < 6 || parts[3] !== "stages") return false;
  const send = (status: number, data: unknown) => { respond(status, data); return true; };
  const stage = validation(() => parseStage(parts[4]));
  if (parts.length === 8 && parts[5] === "versions" && parts[7] === "diagnosis") {
    if (!/^[1-9][0-9]*$/.test(parts[6]) || !Number.isSafeInteger(Number(parts[6]))) throw new HttpError(400, "版本号必须为正整数");
    const version = Number(parts[6]);
    if (method === "GET") return send(200, validation(() => store.readDiagnoses(id, stage, version)));
    if (method === "POST") {
      const input = await body(request);
      return send(202, await runs.start(id, stage, "", undefined, { diagnosisVersion: version, threadId: threadFor(input.thread_id) }));
    }
  }
  if (stage === "story" && parts[5] === "directions") {
    if (parts.length === 6 && method === "GET") return send(200, store.readDirections(id));
    if (parts.length === 7 && parts[6] === "select" && method === "POST") {
      const input = await body(request); runs.assertIdle(id);
      const state = validation(() => store.selectDirection(id, input));
      runs.timeline.add(id, { kind: "assistant_note", notice_kind: "info", direction_set: state.current_version,
        text: state.selection?.skipped ? "用户已明确跳过故事方向选择。" : `已选择故事方向 ${state.selection?.selected_option_id}。` });
      runs.notify(id); return send(200, state);
    }
  }
  if (parts.length === 6 && parts[5] === "rating" && method === "POST") {
    const input = await body(request); runs.assertIdle(id);
    if (typeof input.version !== "number" || !Number.isSafeInteger(input.version)) throw new HttpError(400, "评分版本号必须为整数");
    validation(() => store.saveRating(id, stage, input.version as number, { scores: input.scores, note: input.note }));
    runs.notify(id); return send(200, runs.detail(id));
  }
  if (parts.length === 6 && parts[5] === "run" && method === "POST") {
    const input = await body(request);
    const instructions = input.instructions ?? "";
    if (typeof instructions !== "string" || instructions.length > 8000) throw new HttpError(400, "补充要求需为最多 8000 字文本");
    const reviseFrom = input.revise_from;
    if (reviseFrom !== undefined && (typeof reviseFrom !== "number" || !Number.isSafeInteger(reviseFrom) || reviseFrom < 1)) {
      throw new HttpError(400, "revise_from 必须为正整数版本号");
    }
    if (input.staging !== undefined && input.staging !== "resume" && input.staging !== "restart") throw new HttpError(400, "暂存选择必须是 resume 或 restart");
    return send(202, await runs.start(id, stage, instructions, reviseFrom as number | undefined, { confirmed: input.confirmed === true, staging: input.staging as "resume" | "restart" | undefined, threadId: threadFor(input.thread_id) }));
  }
  if (parts.length === 6 && ["confirm-valid", "reassemble"].includes(parts[5]) && method === "POST") {
    const input = await body(request); runs.assertIdle(id);
    const threadId = threadFor(input.thread_id);
    runs.timeline.prepare(id);
    runs.timeline.prepare(id, threadId);
    let reassembled: number | undefined;
    validation(() => {
      if (parts[5] === "reassemble") {
        if (stage !== "board") throw new Error("只有分镜板可重新拼装");
        reassembled = store.reassembleBoard(id, input.confirmed === true);
      } else {
        if (typeof input.reason !== "string" || input.reason.length > 8000) throw new Error("请填写最多 8000 字的理由");
        store.confirmValid(id, stage, input.reason, input.confirmed === true);
      }
    });
    if (reassembled !== undefined) runs.timeline.add(id, { kind: "review_request", stage: "board", version: reassembled }, threadId);
    runs.notify(id, threadId); return send(200, runs.detail(id));
  }
  if (parts.length === 6 && ["adopt", "discard", "request-changes"].includes(parts[5]) && method === "POST") {
    const input = await body(request);
    runs.assertIdle(id);
    if (typeof input.version !== "number" || !Number.isSafeInteger(input.version) || input.version < 1) {
      throw new HttpError(400, "版本号必须为正整数");
    }
    let note = input.note;
    if (note !== undefined && (typeof note !== "string" || note.length > 8000)) throw new HttpError(400, "审阅意见需为最多 8000 字文本");
    if (parts[5] === "request-changes" && input.diagnosis_issue_ids === undefined && (typeof note !== "string" || !note.trim())) throw new HttpError(400, "修改意见不能为空");
    const previous = store.load(id).stages[stage];
    const firstAdoption = previous.adopted_version === null;
    const wasAdopted = previous.adopted_version === input.version && previous.status === "adopted";
    // 先持久化旧项目的最小时间线，避免审阅后合成重复的决定。
    const threadId = threadFor(input.thread_id);
    runs.timeline.prepare(id);
    runs.timeline.prepare(id, threadId);
    validation(() => {
      const version = input.version as number;
      if (parts[5] === "adopt") store.adopt(id, stage, version, input.confirmed === true);
      else if (parts[5] === "discard") store.discard(id, stage, version, note as string | undefined);
      else {
        const reviewed = store.requestChanges(id, stage, version, note as string | undefined, input.diagnosis_issue_ids, input.diagnosis_id);
        note = reviewed.stages[stage].reviews?.[version]?.note;
      }
    });
    if (parts[5] !== "adopt" || !wasAdopted) runs.timeline.add(id, {
      kind: "review_decision", stage, version: input.version as number,
      decision: parts[5] === "adopt" ? "adopted" : parts[5] === "discard" ? "discarded" : "changes_requested",
      ...(typeof note === "string" ? { note } : {}),
    }, threadId);
    if (parts[5] === "adopt" && firstAdoption) await runs.autoAdvance(id, stage, threadId);
    runs.notify(id, threadId);
    return send(200, runs.detail(id));
  }
  if (parts.length === 8 && parts[5] === "versions" && parts[7] === "impact" && method === "GET") {
    if (stage !== "bible") throw new HttpError(400, "只有设定集支持版本影响分析");
    if (!/^[1-9][0-9]*$/.test(parts[6]) || !Number.isSafeInteger(Number(parts[6]))) throw new HttpError(400, "版本号必须为正整数");
    return send(200, validation(() => store.bibleImpact(id, Number(parts[6]))));
  }
  if (parts.length === 8 && parts[5] === "versions" && parts[7] === "export" && method === "GET") {
    if (stage !== "board") throw new HttpError(400, "只有分镜板支持 Markdown 导出");
    if (!/^[1-9][0-9]*$/.test(parts[6]) || !Number.isSafeInteger(Number(parts[6]))) throw new HttpError(400, "版本号必须为正整数");
    if (url.searchParams.get("format") !== "markdown" || [...url.searchParams].length !== 1) throw new HttpError(400, "导出仅接受 format=markdown");
    const version = Number(parts[6]);
    const board = validation(() => store.readVersion(id, "board", version));
    const project = store.load(id);
    const source = project.provenance?.board?.[version];
    // 在渲染之前脱敏，以免敏感文本跨越 Markdown 围栏边界。
    const markdown = validation(() => renderBoardMarkdown(sanitize(board) as typeof board, version, {
      title: sanitize(project.title) as string,
      basedOn: source?.original_based_on ?? source?.based_on ?? {},
    }));
    response.writeHead(200, {
      "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="board-v${version}.md"`,
      "X-Content-Type-Options": "nosniff",
    });
    response.end(scrubSecrets(markdown));
    return true;
  }
  if (parts.length === 7 && parts[5] === "versions" && method === "GET") {
    if (!/^[1-9][0-9]*$/.test(parts[6])) throw new HttpError(400, "版本号必须为正整数");
    return send(200, validation(() => store.readVersion(id, stage, Number(parts[6]))));
  }
  return false;
}
