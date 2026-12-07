import type { ProjectWorkspace } from "../agent-v2/project.js";
import { artifactFiles, briefMarkdown } from "../agent-v2/render.js";
import { COMPILED_BOARD } from "../agent-v2/workspace.js";
import { fakeArtifacts } from "../creative/fake.js";
import type { CreativeCase } from "../creative/cases.js";
import type { Turn } from "../testing/fake-model.js";
import type { WorkspaceEventData } from "./protocol.js";

const original = "林宁";
const demoSpec: CreativeCase = {
  id: "workspace-demo", genre: "剧情", idea: "末班车前，林宁在候车亭发现旧时刻表被雨水冲模糊了。",
  brief: {
    genre: "剧情", audience: "普通观众", target_minutes: 1, theme: "给人留出确认的机会",
    must_include: [original, "候车亭", "旧时刻表"], avoid: [],
    sources: { genre: "user", audience: "user", target_minutes: "user", theme: "user", must_include: "user", avoid: "user" },
  },
};

export function demoDraft(spec = demoSpec): Turn[] {
  const artifacts = artifactFiles(fakeArtifacts(spec));
  return [
    { call: "write_file", args: { path: "brief.md", content: briefMarkdown(spec.brief, spec.idea) } },
    ...Object.entries(artifacts).map(([path, content]) => ({ call: "write_file", args: { path, content } })),
    { call: "check", args: { scope: "all" } },
    { call: "assemble_board", args: {} },
    { call: "deliver", args: {
      files: ["brief.md", ...Object.keys(artifacts), COMPILED_BOARD],
      summary: "简报、故事、剧本、设定集和分镜已整理，可查看后采用。",
      next_step: "把主角改名为叶澄",
    } },
  ];
}

export function workspaceDemo(project: ProjectWorkspace, message: WorkspaceEventData["message"]): Turn[] {
  if (message.question_id) {
    const quiet = message.text === "从等待入手";
    const idea = quiet ? demoSpec.idea : "林宁在候车亭帮一位赶末班车的陌生人核对旧时刻表。";
    return demoDraft({ ...demoSpec, idea });
  }
  if (project.content(COMPILED_BOARD) !== undefined) {
    const rename = /(?:改名[成叫为]|更名为|改[成为])\s*[“「『"']?(\p{Script=Han}{2,4}?)(?=$|[\s，。；、！？,.!?;”」』"']|并(?:同步|更新|修改))/u.exec(message.text)?.[1];
    if (!rename && !message.delivery_id && !message.text.includes("改名")) return [{ text: "这是固定的离线演示。可以查看文件，或试试让林宁改名为叶澄。" }];
    const name = rename ?? "叶澄";
    const lead = /^name:\s*"?([^"\n]+)"?/m.exec(project.content("bible/C01.md") ?? "")?.[1]?.trim() ?? original;
    const files = project.capture().map(({ path }) => path).filter(path =>
      path !== COMPILED_BOARD && project.content(path)?.includes(lead));
    return [
      ...files.map(path => ({ call: "edit_file", args: { path, old_text: lead, new_text: name, replace_all: true } })),
      { call: "check", args: { scope: "all" } },
      { call: "assemble_board", args: {} },
      { call: "deliver", args: { files: [...files, COMPILED_BOARD], summary: `主角现名${name}，已同步稿件并重拼分镜。` } },
    ];
  }
  return [{ call: "ask_user", args: { question: "这个短片想从哪一处开始？", options: [
    { label: "从等待入手", description: "留在候车亭，观察主角如何核对时刻表。" },
    { label: "从陌生人入手", description: "靠一次临时求助推动主角作选择。" },
  ] } }];
}
