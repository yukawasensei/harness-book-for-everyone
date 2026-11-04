import { scrubSecrets } from "../agent/model.js";

function sensitive(key: string) {
  const normalized = key.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return /apikey|accesskey|secret|password|passwd|credential|privatekey|clientkey|signingkey|authorization|cookie|headers|environment|accesstoken|refreshtoken|authtoken|sessiontoken/.test(normalized)
    || /^(?:token|tokens|env|processenv)$/.test(normalized);
}
// 限制键名匹配长度，普通长 ASCII 提示词也必须保持线性扫描。
const assignment = /\b((?:[\w.-]{0,80}(?:api[_-]?key|access[_-]?key|secret|password|passwd|token)[\w.-]{0,80}|authorization|proxy-authorization|cookie|set-cookie)\s*["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;&}\]\r\n]+)/gi;

/** trace 含完整提示词与工具结果，结构脱敏在截断之前完成；不读取其他环境变量。 */
export function redactTrace(value: unknown, depth = 0): unknown {
  // JSON 可以合法嵌套很深，先阻止递归栈溢出；同样不返回未检查的子树。
  if (depth > 40) return "[REDACTED: nesting limit]";
  if (typeof value === "string") {
    let text = scrubSecrets(value);
    if (/^\s*[\[{]/.test(text)) {
      try { return JSON.stringify(redactTrace(JSON.parse(text), depth + 1)); } catch { /* 非 JSON 文本继续按模式脱敏。 */ }
    }
    text = text.replace(/\b((?:authorization|proxy-authorization|cookie|set-cookie|x-api-key|headers|environment|process\.env)\s*[:=])[^\r\n]*/gi, "$1 [REDACTED]");
    text = text.replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9_~+/.=-]+/gi, "[REDACTED]");
    text = text.replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, "$1[REDACTED]@");
    text = text.replace(assignment, "$1[REDACTED]");
    return text.replace(/\bsk-[A-Za-z0-9_-]{8,}/g, "[REDACTED]")
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED]");
  }
  if (Array.isArray(value)) return value.map(item => redactTrace(item, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) =>
    [scrubSecrets(key), sensitive(key) ? "[REDACTED]" : redactTrace(item, depth + 1)]));
  return value;
}
