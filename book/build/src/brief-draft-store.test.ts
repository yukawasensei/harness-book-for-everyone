import assert from "node:assert/strict";
import { test } from "node:test";
import { ProjectStore } from "./project/store.js";
import { briefInput } from "./contracts/brief-input.js";
import { fixture } from "./testing/fixtures.js";

test("起草记录逐版关联新简报，跨实例读取问题与历史；缺必填的建议保持未确认", () => {
  const f = fixture();
  try {
    const id = f.project.id;
    assert.deepEqual(f.store.briefDrafts.read(id), { latest: null, history: [] });
    const question = { question: "是否揭开谜底？", options: ["保留悬念", "揭开"], recommended_index: 0 };
    const first = f.store.briefDrafts.save(id, "无齿钥匙", { genre: "悬疑", questions: [question] });
    assert.equal(first.version, 1); assert.equal(first.brief_version, 1);
    assert.deepEqual(first.questions, [question]); assert.equal(first.idea, "无齿钥匙");
    assert.deepEqual(briefInput(f.store.readBrief(id).brief), {});
    const second = f.store.briefDrafts.save(id, "钥匙的新建议", { genre: "喜剧", questions: [] });
    assert.equal(second.version, 2); assert.equal(second.brief_version, 2);
    const reloaded = new ProjectStore(f.dir);
    assert.deepEqual(reloaded.briefDrafts.read(id), { latest: second, history: [first, second] });
    assert.equal(reloaded.readBriefVersion(id, 1).genre, "悬疑");
    assert.equal(reloaded.readBriefVersion(id, 2).genre, "喜剧");
    assert.equal(f.store.saveBrief(id, { genre: "悬疑", sources: { genre: "user" } }), 3);
    assert.deepEqual(reloaded.readBriefVersion(id, 3), { genre: "悬疑", sources: { genre: "user" } });
    assert.throws(() => f.store.briefDrafts.save(id, "点子", { genre: "奇幻", questions: [{ ...question, recommended_index: 2 }] }), /推荐/);
    assert.deepEqual(f.store.readBrief(id).versions, [1, 2, 3]);
    assert.deepEqual(f.store.load(id).stages, f.project.stages);
  } finally { f.cleanup(); }
});
