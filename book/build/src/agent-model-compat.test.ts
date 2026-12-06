import assert from "node:assert/strict";
import { test } from "node:test";
import { withModelCompatibility } from "./agent/model.js";
import { readFileSync } from "node:fs";
import type { Model } from "@earendil-works/pi-ai";

test("Ollama 兼容参数原样保留 DeepSeek 模型，正式窗口与输出额度取配置", () => {
  const model = { provider: "ollama", api: "openai-completions" } as Model<"openai-completions">;
  assert.equal(withModelCompatibility(model).compat?.maxTokensField, "max_tokens");
  const config = JSON.parse(readFileSync(new URL("../pi-agent/models.json", import.meta.url), "utf8"));
  const deepseek = config.providers.deepseek.models[0];
  assert.equal(deepseek.contextWindow, 131_072);
  assert.equal(deepseek.maxTokens, 8192);
  const other = { ...model, provider: "deepseek" };
  assert.equal(withModelCompatibility(other), other);
});
