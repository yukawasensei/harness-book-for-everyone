import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ProcessLine } from "../components/ProcessLine";
import { groupProcessFileChanges } from "./process-file-changes";
import { revealProcessDetails } from "./process-reading-lock";
import type { ProcessRunEntry } from "./timeline-types";

const paths = ["bible/C01.md", "board/S01.md", "brief.md", "script/S01.md", "story.md", "board/compiled/storyboard.md"];
const tools = ["edit_file", "edit_file", "edit_file", "edit_file", "edit_file", "check", "assemble_board", "deliver"];
const run: ProcessRunEntry = {
  kind: "process_run", id: "run:r1", runId: "r1", at: new Date().toISOString(), status: "running",
  steps: tools.map((tool, index) => ({ stepId: `s${index}`, tool, title: tool, status: "succeeded", validations: [] })),
  fileChanges: paths.map((path, index) => ({
    changeId: `c${index}`, path, beforeHash: "old", afterHash: "new", actor: "agent", validations: [],
  })),
  validations: [],
  errors: [],
};

test("展开的过程行渲染八步与六个文件，已结束轮次使用整轮 diff", () => {
  const html = renderToStaticMarkup(<ProcessLine run={run} />);
  assert.equal(html.match(/修改文件|校验内容|拼装分镜|提交交稿/g)?.length, 8);
  assert.equal(html.match(/查看对比/g)?.length, 6);
  for (const path of paths) assert.ok(html.includes(path));

  const repeated = { ...run.fileChanges[0], changeId: "again", beforeHash: "new", afterHash: "latest" };
  const finished: ProcessRunEntry = { ...run, status: "finished", fileChanges: [...run.fileChanges, repeated] };
  const rows = groupProcessFileChanges(finished);
  assert.deepEqual(rows.map(row => row.diff), paths.map(path => ({
    path, mode: "diff", base: "run:r1:before", target: "run:r1:after",
  })));
  assert.equal(rows[0].beforeHash, "old");
  assert.equal(rows[0].afterHash, "latest");
  assert.equal(groupProcessFileChanges(run)[0].diff.target, "change:c0:after");
});

test("手动展开底部过程行时，时间线滚动到详情开头", () => {
  const viewport = { scrollTop: 120, getBoundingClientRect: () => ({ top: 40, bottom: 420 }) };
  const root = {
    closest: () => viewport,
    getBoundingClientRect: () => ({ top: 370, bottom: 980 }),
  };
  revealProcessDetails(root as unknown as HTMLElement);
  assert.equal(viewport.scrollTop, 450);

  root.getBoundingClientRect = () => ({ top: 60, bottom: 260 });
  revealProcessDetails(root as unknown as HTMLElement);
  assert.equal(viewport.scrollTop, 450);
});

test("校验通过时只显示行尾灰字，不渲染告警块；有告警时才渲染", () => {
  const withCheck = (status: "ok" | "warning"): ProcessRunEntry => ({
    ...run,
    steps: [{
      stepId: "s0", tool: "edit_file", title: "edit_file", status: "succeeded",
      validations: [{ scope: "brief", check: { status, issues: status === "ok" ? [] : [{ path: "brief.md", message: "缺少字段" }] } as never }],
    }],
    fileChanges: [],
  });
  const ok = renderToStaticMarkup(<ProcessLine run={withCheck("ok")} />);
  assert.ok(ok.includes("校验通过"));
  assert.ok(!ok.includes("rounded-md border"));
  const warn = renderToStaticMarkup(<ProcessLine run={withCheck("warning")} />);
  assert.ok(warn.includes("rounded-md border"));
  assert.ok(warn.includes("缺少字段"));
});
