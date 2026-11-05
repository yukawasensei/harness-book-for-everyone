import { redactTrace } from "./trace-secrets.js";

export type ServerLogger = (entry: Record<string, unknown>) => void;

/** 默认 stderr JSONL；只写诊断字段，不附带请求头、请求体或事件内容。 */
export function writeServerLog(entry: Record<string, unknown>, secrets: string[] = []) {
  const error = entry.error instanceof Error
    ? { name: entry.error.name, message: entry.error.message, stack: entry.error.stack }
    : entry.error;
  let line = JSON.stringify(redactTrace({ ...entry, ...(error === undefined ? {} : { error }), timestamp: new Date().toISOString() }));
  // trace-secrets 内复用 scrubSecrets；额外遮盖不带敏感键名的已配置 hosted 令牌。
  for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) {
    line = line.split(JSON.stringify(secret).slice(1, -1)).join("[REDACTED]");
  }
  process.stderr.write(line + "\n");
}
