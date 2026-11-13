import assert from "node:assert/strict";
import { test } from "node:test";
import { stagePrompt } from "./agent/prompts.js";
import { STAGES } from "./contracts/index.js";

test("四阶段系统提示要求用户回复采用界面中文，不泄露内部状态、工具或字段名", () => {
  for (const stage of STAGES) {
    const prompt = stagePrompt(stage);
    assert.match(prompt, /回复用户时.*界面上的中文叫法.*不要写内部状态名、工具名、字段名/, stage);
    for (const mapping of [
      "pending_review →「待审阅」", "adopted →「已采用」", "changes_requested →「要求修改」",
      "finalize / finalize_draft →「汇总草稿」", "write_draft →「提交草稿」",
      "read_upstream →「读取上游产物」", "scene_id →「场号」", "shot_id →「镜号」",
    ]) assert.ok(prompt.includes(mapping), `${stage}: ${mapping}`);
    assert.match(prompt, /工具调用与产物 JSON 仍须使用原有名称和字段/, stage);
    assert.doesNotMatch(prompt, /再 finalize[。；]|然后 finalize[；。]|finalize 成功后|重复 finalize[。；]/, stage);
  }
});
