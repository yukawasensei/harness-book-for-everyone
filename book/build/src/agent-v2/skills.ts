import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseDocument } from "./markdown.js";

const titles = { brief: "简报起草", story: "故事", script: "剧本", bible: "设定集", board: "分镜", diagnose: "诊断" } as const;
const assets = resolve(import.meta.dirname, "../../skills");

export class WorkspaceSkills {
  private readonly docs = new Map(Object.entries(titles).map(([id, title]) => {
    const content = readFileSync(resolve(assets, id, "SKILL.md"), "utf8");
    return [id, { id, title, summary: String(parseDocument(content).frontmatter.description), content }];
  }));

  list() { return [...this.docs.values()].map(({ id, title, summary }) => ({ id, title, summary })); }

  get(id: string) { return this.docs.get(id); }

  read(path: string) {
    const match = /^skills\/([a-z]+)\/SKILL\.md$/.exec(path);
    return match && this.get(match[1])?.content || undefined;
  }
}
