import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TooltipProvider } from "../src/components/ui/tooltip.js";
import { ArtifactTabHeader } from "../src/features/artifacts/components/ArtifactTabHeader.js";
import { SourceView } from "../src/features/artifacts/components/SourceView.js";
import { useReviewFlow } from "../src/features/artifacts/hooks/use-review-flow.js";
import { sample } from "../../src/testing/fixtures.js";

test("标签头保留源文件视图，四工序原始 JSON 完整可读并可复制", () => {
  function Header() {
    const flow = useReviewFlow({ stage: "story", version: 1, loaded: true, busy: false,
      demo: false, runReason: null, onReview: async () => true, onRevise() {} });
    return <ArtifactTabHeader
      stage="story" versions={[1]} version={1} view="source" canCompare={false}
      canExpand={false} onExpand={() => {}} onViewChange={() => {}} onVersionChange={() => {}} flow={flow}
      more={{ runReason: null, reassembleReason: null, onOpenRating() {}, onRun() {},
        onConfirmValid() {}, onReassemble() {}, onExport() {} }}
    />;
  }
  const header = renderToStaticMarkup(<TooltipProvider><Header /></TooltipProvider>);
  assert.match(header, /<button[^>]*role="tab"[^>]*aria-selected="true"[^>]*aria-label="源文件"/);
  for (const stage of ["story", "script", "bible", "board"] as const) {
    const value = sample(stage);
    const html = renderToStaticMarkup(<SourceView value={value} />);
    assert.match(html, /aria-label="源文件"/);
    assert.match(html, /只读 · 格式化 JSON/);
    assert.match(html, /aria-label="复制源文件 JSON"/);
    const expected = renderToStaticMarkup(<pre>{`${JSON.stringify(value, null, 2)}\n`}</pre>);
    assert.equal(html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/)?.[1], expected.slice(5, -6), stage);
  }
});
