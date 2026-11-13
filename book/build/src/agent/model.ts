import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Api, Model } from "@earendil-works/pi-ai";

export const DEFAULT_MODEL = "ollama/qwen3.8:27b";

/** 已确认 Ollama 兼容端点只把 max_tokens 映射到 num_predict；不改变调用预算。 */
export function withModelCompatibility<T extends Model<Api>>(model: T): T {
  if (model.provider !== "ollama" || model.api !== "openai-completions") return model;
  return { ...model, compat: { ...model.compat, maxTokensField: "max_tokens" } };
}

/** 仅由 run 调用；new/status/adopt 不依赖模型、网络或密钥。 */
export function configuredModel(root: string): { provider: string; id: string } {
  try { process.loadEnvFile(resolve(root, ".env")); }
  catch (error) {
    // eslint-disable-next-line preserve-caught-error -- .env 解析错误可能含凭据，保留安全消息而不暴露 cause。
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("无法加载本包 .env，请检查格式与权限");
  }
  const full = process.env.MODEL_ID ?? DEFAULT_MODEL;
  const slash = full.indexOf("/");
  const provider = slash < 0 ? "ollama" : full.slice(0, slash);
  const id = slash < 0 ? full : full.slice(slash + 1);
  const config = JSON.parse(readFileSync(resolve(root, "pi-agent/models.json"), "utf8")) as {
    providers: Record<string, { models: { id: string }[] }>;
  };
  if (!config.providers[provider]?.models.some(m => m.id === id)) throw new Error("MODEL_ID 未在本包 pi-agent/models.json 配置");
  if (provider === "deepseek" && !process.env.DEEPSEEK_API_KEY?.trim()) {
    throw new Error("DeepSeek 需要 DEEPSEEK_API_KEY；放在 book/build/.env 或环境变量中");
  }
  return { provider, id };
}

export function scrubSecrets(text: string): string {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return text;
  for (const value of [JSON.stringify(key).slice(1, -1), key].sort((a, b) => b.length - a.length)) {
    text = text.split(value).join("[REDACTED]");
  }
  return text;
}

/** 只读展示用模型名；仅在服务启动时调用一次，复用 configuredModel 加载 .env 并在异常时回退。 */
export function configuredModelLabel(root: string, demo = false): string {
  if (demo) return "演示模式 · 离线";
  let provider: string;
  let id: string;
  try {
    ({ provider, id } = configuredModel(root));
  } catch {
    const full = process.env.MODEL_ID ?? DEFAULT_MODEL;
    const slash = full.indexOf("/");
    provider = slash < 0 ? "ollama" : full.slice(0, slash);
    id = slash < 0 ? full : full.slice(slash + 1);
  }
  let displayName = id;
  try {
    const config = JSON.parse(readFileSync(resolve(root, "pi-agent/models.json"), "utf8")) as {
      providers?: Record<string, { models?: { id: string; name?: string }[] }>;
    };
    const found = config.providers?.[provider]?.models?.find(m => m.id === id);
    if (found?.name) displayName = found.name.replace(/\s+Local$/i, "").trim();
  } catch { /* 测试临时目录可能无 pi-agent/models.json，回退 id */ }
  if (provider === "ollama") return `${displayName} · 本地模型`;
  if (provider === "deepseek") return `${displayName} · 云端模型`;
  return `${displayName} · ${provider}`;
}
