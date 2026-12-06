import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WorkspaceProjects } from "./agent-v2/project.js";
import { WorkspaceSkills } from "./agent-v2/skills.js";
import { WorkspaceRuns } from "./server/runs.js";
import { configuredModelLabel, scrubSecrets } from "./agent/model.js";

const usage = "用法：new <title> | status <project> | run <project> <message> | answer <project> <question> <option> | adopt <project> <delivery>";

export async function main(args: string[], root = resolve(import.meta.dirname, "..")) {
  if (process.platform !== "linux") throw new Error("请在 Linux / WSL 中运行");
  const [command, id, ...rest] = args;
  if (!id || !["new", "status", "run", "answer", "adopt"].includes(command)) throw new Error(usage);
  const projects = new WorkspaceProjects(root, scrubSecrets);
  if (command === "new" && rest.length === 0) {
    console.log(JSON.stringify(projects.create(id).detail(), null, 2));
    return;
  }
  const project = projects.get(id);
  if (command === "status" && rest.length === 0) {
    console.log(JSON.stringify({ ...project.detail(), card: project.card, ...project.snapshots() }, null, 2));
    return;
  }
  if (command === "adopt" && rest.length === 1) {
    console.log(JSON.stringify(project.adopt(rest[0]).snapshot, null, 2));
    return;
  }
  if (command !== "run" && command !== "answer") throw new Error(usage);
  if (command === "run" && !rest.length || command === "answer" && rest.length !== 2) throw new Error(usage);
  const demo = process.env.HARNESS_DEMO === "1";
  const runs = new WorkspaceRuns({ demo, root, skills: new WorkspaceSkills(), modelLabel: configuredModelLabel(root, demo) });
  try {
    const request_id = randomUUID();
    if (command === "run") runs.send(project, { text: rest.join(" "), request_id });
    else runs.answer(project, rest[0], rest[1], request_id);
    const result = await runs.wait(project);
    console.log(JSON.stringify({ ...result, card: project.card }, null, 2));
    if (result?.reason === "error" || result?.reason === "length") process.exitCode = 1;
  } finally { await runs.close(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(scrubSecrets(error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  });
}
