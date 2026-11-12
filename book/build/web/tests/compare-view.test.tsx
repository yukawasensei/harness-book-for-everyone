import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { sample } from "../../src/testing/fixtures.js";
import { CompareContent } from "../src/features/artifacts/components/CompareContent.js";
import { CompareView } from "../src/features/artifacts/components/CompareView.js";

test("正文默认折叠未变场次；只看变化时隐藏汇总和相同行，行内增删采用语义底色", () => {
  const before = sample("script");
  const after = structuredClone(before);
  after.scenes[1].lines.push({ kind: "dialogue", character: "陆岑", text: "明天再来。" });
  const render = (onlyChanged: boolean) => renderToStaticMarkup(
    <CompareContent stage="script" before={before} after={after} mode="text" onlyChanged={onlyChanged} />,
  );
  const all = render(false);
  assert.ok(all.includes("S01、S03 未变化"));
  assert.ok(all.includes('data-state="closed"'));
  assert.ok(all.includes("陆岑：明天再来。"));
  assert.ok(all.includes("概要："));
  assert.ok(!all.includes("&quot;text&quot;"));
  const changes = render(true);
  assert.ok(!changes.includes("未变化"));
  assert.ok(!changes.includes("概要："));
  assert.ok(changes.includes("bg-success-subtle text-success-text"));
  const removed = renderToStaticMarkup(<CompareContent stage="script" before={after} after={before} mode="text" onlyChanged />);
  assert.ok(removed.includes("bg-destructive-subtle text-destructive-text"));
});

test("JSON 模式仍显示字段名并保留只看变化行为；两版相同时说明没有差异", () => {
  const before = { title: "旧片名", genre: "短片" };
  const after = { ...before, title: "新片名" };
  const json = renderToStaticMarkup(<CompareContent stage="story" before={before} after={after} mode="json" onlyChanged />);
  assert.ok(json.includes("&quot;title&quot;"));
  assert.ok(!json.includes("&quot;genre&quot;"));
  const same = renderToStaticMarkup(<CompareContent stage="story" before={sample("story")} after={sample("story")} mode="text" onlyChanged />);
  assert.ok(same.includes("没有差异。"));
});

test("对比默认选中正文，提供 JSON、只看变化和加载状态；唯一版本给出说明", () => {
  const props = { path: "/api/projects/test", stage: "script" as const, version: 2, baseVersion: 1, currentValue: sample("script") };
  const html = renderToStaticMarkup(<CompareView {...props} />);
  assert.match(html, /aria-selected="true"[^>]*>正文<\/button>/);
  assert.ok(html.includes(">JSON</button>"));
  assert.ok(html.includes('aria-label="只看变化"'));
  assert.ok(html.includes("正在加载对比正文"));
  const first = renderToStaticMarkup(<CompareView {...props} baseVersion={null} />);
  assert.ok(first.includes("当前为唯一版本"));
});
