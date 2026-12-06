import type { IncomingMessage, ServerResponse } from "node:http";
import { body } from "./http.js";
import { missing, WorkspaceProblem, type ProjectWorkspace } from "../agent-v2/project.js";
import type { WorkspaceDiffVersion } from "./protocol.js";

export function invalid(error: string): never {
  throw new WorkspaceProblem(400, { code: "invalid_request", error });
}

export function stringField(value: unknown, name: string, max = 4096, empty = false): string {
  if (typeof value !== "string" || (!empty && !value.trim()) || value.length > max) invalid(`${name} 须为有效文本`);
  return value;
}

function hash(value: unknown, nullable: true): string | null;
function hash(value: unknown, nullable?: false): string;
function hash(value: unknown, nullable = false) {
  if (value === null && nullable) return null;
  if (typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value)) invalid("base_hash 须为文件版本哈希");
  return value;
}

function version(value: unknown): WorkspaceDiffVersion {
  if (typeof value !== "string" || !/^(workspace|snapshot:[a-zA-Z0-9_-]+|(?:run|change):[a-zA-Z0-9_-]+:(?:before|after))$/.test(value))
    invalid("diff 版本引用无效");
  return value as WorkspaceDiffVersion;
}

export async function routeWorkspaceFiles(
  project: ProjectWorkspace, route: string[], url: URL, request: IncomingMessage, response: ServerResponse,
  send: (status: number, value: unknown) => void, redact: (text: string) => string,
) {
  const method = request.method;
  switch (route.join("/")) {
    case "files":
      if (method === "GET") { send(200, project.tree()); return true; }
      break;
    case "file":
      if (method === "GET") { send(200, project.file(stringField(url.searchParams.get("path"), "path"))); return true; }
      if (method === "PUT") {
        const input = await body(request);
        send(200, project.save(stringField(input.path, "path"), stringField(input.content, "content", 65_536, true), hash(input.base_hash, true)));
        return true;
      }
      if (method === "DELETE") {
        const input = await body(request);
        send(200, project.delete(stringField(input.path, "path"), hash(input.base_hash)));
        return true;
      }
      break;
    case "file/move":
      if (method === "POST") {
        const input = await body(request);
        send(200, project.move(stringField(input.from, "from"), stringField(input.to, "to"), hash(input.base_hash)));
        return true;
      }
      break;
    case "diff":
      if (method === "GET") {
        send(200, project.diff(stringField(url.searchParams.get("path"), "path"), version(url.searchParams.get("base")), version(url.searchParams.get("target"))));
        return true;
      }
      break;
    case "snapshots":
      if (method === "GET") { send(200, project.snapshots()); return true; }
      break;
    case "board/assemble":
      if (method === "POST") {
        if (Object.keys(await body(request)).length) invalid("拼装请求体须为空对象");
        send(200, project.assemble()); return true;
      }
      break;
    case "board/export":
      if (method === "GET") {
        const id = url.searchParams.get("snapshot_id");
        const board = project.exportBoard(id === null ? undefined : stringField(id, "snapshot_id", 80));
        response.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": 'attachment; filename="storyboard.md"', "X-Reelloom-Stale": String(board.stale),
          "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        response.end(redact(board.content)); return true;
      }
      break;
  }
  if (route.length === 3 && route[0] === "snapshots" && route[2] === "restore" && method === "POST") {
    const input = await body(request);
    send(200, project.restore(route[1], stringField(input.path, "path"), hash(input.base_hash, true)));
    return true;
  }
  if (["file", "files", "snapshots", "diff", "board"].includes(route[0])) missing("文件接口不存在");
  return false;
}
