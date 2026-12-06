import { readFileSync } from "node:fs";
import { validateArtifact, type Artifacts } from "../src/contracts/index.js";
import { artifactFiles } from "../src/agent-v2/render.js";
import { renderCompiled } from "../src/agent-v2/check.js";

function load<S extends keyof Artifacts>(stage: S): Artifacts[S] {
  const value: unknown = JSON.parse(readFileSync(new URL(`../examples/sample-project/${stage}.json`, import.meta.url), "utf8"));
  validateArtifact(stage, value);
  return value;
}
const story = load("story"), script = load("script"), bible = load("bible"), board = load("board");
const files = artifactFiles({ story, script, bible, board });
const measure = (text: string) => {
  const chars = Array.from(text).length;
  return { chars, estimated_tokens: Math.ceil(chars / 2) };
};
console.log(JSON.stringify({
  pipeline_version: "reelloom-workspace-v1",
  method: "按文本 Unicode 码点计数，估算 token 为字符数除以二向上取整。",
  context_notes: "Agent 按需读单个文件或行范围。拼装由程序读取源稿，派生提示词保存在只读分镜板。",
  files: Object.fromEntries(Object.entries(files).map(([path, text]) => [path, measure(text)])),
  compiled: measure(renderCompiled(story.title, board)),
}, null, 2));
