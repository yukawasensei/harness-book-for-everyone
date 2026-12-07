import { Type } from "@earendil-works/pi-ai";
import { defineTool } from "@earendil-works/pi-coding-agent";
import { randomUUID } from "node:crypto";
import type { WorkspaceEventData } from "../server/protocol.js";
import type { ChangeSource, ProjectWorkspace } from "./project.js";
import type { WorkspaceSkills } from "./skills.js";
import { COMPILED_BOARD } from "./workspace.js";

const result = (details: object) => ({ content: [{ type: "text" as const, text: JSON.stringify(details) }], details });
const text = (text: string) => ({ content: [{ type: "text" as const, text }], details: {} });
const path = Type.String({ description: "工作区相对路径。目录用 . 表示根目录。" });
const scope = Type.Union([
  Type.Literal("brief"), Type.Literal("story"), Type.Literal("script"), Type.Literal("bible"),
  Type.Literal("board"), Type.Literal("all"),
]);

export interface TurnTools {
  source(step: string): ChangeSource;
  question(data: WorkspaceEventData["question"]): void;
  deliver(data: WorkspaceEventData["delivery"]): void;
}

export function createWorkspaceTools(project: ProjectWorkspace, skills: WorkspaceSkills, turn: TurnTools) {
  const workspace = project.workspace;
  return [
    defineTool({
      name: "list_dir", label: "列出目录",
      description: "列出工作区某一目录的直属条目。",
      parameters: Type.Object({ path }),
      async execute(_, { path }) { return result(workspace.list(path)); },
    }),
    defineTool({
      name: "read_file", label: "读取文件",
      description: "按工作区相对路径读取文本。start_line 和 end_line 从 1 开始，含首尾；过长结果截断。可读项目指定的技能文件。",
      parameters: Type.Object({ path, start_line: Type.Optional(Type.Integer({ minimum: 1 })), end_line: Type.Optional(Type.Integer({ minimum: 1 })) }),
      async execute(_, args) {
        const skill = skills.read(args.path);
        return text(skill ?? workspace.readRange(args.path, args.start_line, args.end_line));
      },
    }),
    defineTool({
      name: "write_file", label: "写入文件",
      description: "新建或覆盖工作区文本，按需建父目录，返回写后校验。一次写一场，避免输出截断。",
      parameters: Type.Object({ path, content: Type.String() }),
      async execute(id, { path, content }) {
        const { hash, check } = project.save(path, content, undefined, turn.source(id));
        return result({ path, hash, check });
      },
    }),
    defineTool({
      name: "edit_file", label: "编辑文件",
      description: "精确匹配 old_text 并替换。有歧义时返回位置；用更长片段或显式设 replace_all: true。",
      parameters: Type.Object({
        path, old_text: Type.String({ minLength: 1 }), new_text: Type.String(), replace_all: Type.Optional(Type.Boolean()),
      }),
      async execute(id, args) {
        return result(project.edit(args.path, args.old_text, args.new_text, args.replace_all ?? false, turn.source(id)));
      },
    }),
    defineTool({
      name: "delete_file", label: "删除文件",
      description: "删除工作区内一个可编辑文件，返回写后校验。选择此工具前核对文件路径。",
      parameters: Type.Object({ path }),
      async execute(id, { path }) { return result(project.delete(path, undefined, turn.source(id))); },
    }),
    defineTool({
      name: "search_files", label: "搜索文件",
      description: "在指定文件或目录下的 Markdown 中搜索字面词，返回至多 60 条含路径和行号的匹配。",
      parameters: Type.Object({ path, query: Type.String({ minLength: 1 }) }),
      async execute(_, args) { return result(workspace.search(args.path, args.query)); },
    }),
    defineTool({
      name: "check", label: "校验产物",
      description: "校验 Markdown 的结构、引用和镜头输入；scope 默认 all。按返回的字段和提示修复。",
      parameters: Type.Object({ scope: Type.Optional(scope) }),
      async execute(id, args) { return result(project.check(args.scope ?? "all", turn.source(id))); },
    }),
    defineTool({
      name: "assemble_board", label: "拼装分镜",
      description: `运行完整校验，成功时由程序写入 ${COMPILED_BOARD}。修改拼装输入后请重拼。`,
      parameters: Type.Object({}),
      async execute(id) {
        const { file, check } = project.assemble(turn.source(id));
        return result({ path: file?.path, check });
      },
    }),
    defineTool({
      name: "ask_user", label: "向用户提问",
      description: "提供一个必须由用户决定的问题与 2–4 个选项。调用成功后结束当前轮。",
      parameters: Type.Object({ question: Type.String({ minLength: 1, maxLength: 1000 }), options: Type.Array(Type.Object({
        label: Type.String({ minLength: 1, maxLength: 200 }), description: Type.Optional(Type.String({ maxLength: 2000 })),
      }), { minItems: 2, maxItems: 4 }) }),
      async execute(id, args) {
        turn.source(id);
        const prompt = args.question.trim();
        const options = args.options.map((option, index) => ({ ...option, id: String(index + 1), label: option.label.trim() }));
        if (!prompt || options.some(option => !option.label) || new Set(options.map(option => option.label)).size !== options.length)
          throw new Error("请输入非空问题与互不相同的非空选项");
        turn.question({ id: randomUUID(), prompt, options });
        return text("已向用户提问");
      },
    }),
    defineTool({
      name: "deliver", label: "交稿",
      description: "列出交付文件的相对路径和摘要。程序会补列本轮写过的文件。调用成功后结束当前轮并等待审阅。",
      parameters: Type.Object({
        files: Type.Array(path, { minItems: 1, maxItems: 200 }),
        summary: Type.String({ minLength: 1, maxLength: 4000 }),
        next_step: Type.Optional(Type.String({ description: "建议的下一道工序。用用户口吻写一句指令，去掉首尾空白后 1–40 字，如‘写剧本’。完整分镜交付可省略。" })),
      }),
      async execute(id, args) {
        const { run_id } = turn.source(id);
        const summary = args.summary.trim();
        if (!summary) throw new Error("请输入交稿摘要");
        const nextStep = args.next_step?.trim();
        if (nextStep !== undefined && (!nextStep || Array.from(nextStep).length > 40)) {
          throw new Error("next_step 去掉首尾空白后须为 1–40 字");
        }
        const files = project.deliveryFiles(args.files, run_id);
        const storyboard = project.deliveryStoryboard(files);
        turn.deliver({ id: randomUUID(), summary, files, ...(storyboard ? { storyboard } : {}),
          ...(nextStep === undefined ? {} : { next_step: nextStep }) });
        return text("已提交审阅");
      },
    }),
  ];
}
