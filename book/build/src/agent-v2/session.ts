import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { InMemoryCredentialStore, type Model } from "@earendil-works/pi-ai";
import {
  createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager,
  type AgentSession, type CompactionSettings, type ExtensionFactory,
} from "@earendil-works/pi-coding-agent";
import { configuredModel, withModelCompatibility } from "../agent/model.js";
import { createWorkspaceTools, type TurnTools } from "./tools.js";
import { optional } from "./history.js";
import type { ProjectWorkspace } from "./project.js";
import type { WorkspaceSkills } from "./skills.js";

export const systemPrompt = `你是短片创作工作区的协作助手。使用工作区相对路径。项目想法和约束保存在 brief.md。
按任务需要用 read_file 读取 skills/brief/SKILL.md、skills/story/SKILL.md、skills/script/SKILL.md、skills/bible/SKILL.md、skills/board/SKILL.md、skills/diagnose/SKILL.md。
文件是创作来源。按用户意图增补和修改，不自动推进工序。写后有校验结果，必要时继续修正。
工序顺序：简报 → 故事 → 剧本 → 设定集 → 分镜。默认每轮只完成一道工序，写完并通过校验后立即用 deliver 交稿，列出交付路径和简体中文摘要。
用户明确要求一次做到某一步（如“直接出完整分镜”）时，按要求连续完成多道工序后交稿。
用户要求方向选择时用 ask_user 在本轮结束；返工完成后也用 deliver 交稿。
交稿时用 next_step 以用户口吻写下一道工序的 1–40 字指令，如“写故事”“写剧本”“整理设定集”“画分镜”。采用后由工作区显示建议，等待用户回复确认或提出修改，再按用户意图行动。
交付完整分镜前先通过校验并调用 assemble_board，这次交稿可以省略 next_step。分镜摘要不要写镜数和总时长，程序会从分镜文件计算并展示。
修改已有稿用 search_files 定位后用 edit_file 应用精确替换。批量改名字时同时检查简报、故事、剧本、设定和分镜，重拼已存在的分镜。用简体中文交流。`;

const offlineModel: Model<"openai-completions"> = {
  id: "workspace-demo", name: "Workspace Demo", provider: "openai", api: "openai-completions",
  baseUrl: "http://127.0.0.1", input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  reasoning: false, contextWindow: 131_072, maxTokens: 8192,
};

export function compactionForWindow(contextWindow: number): CompactionSettings {
  if (contextWindow > 32_768) return { enabled: true };

  // Compact early and leave room for the summary, tool context and the next response.
  return {
    enabled: true,
    reserveTokens: Math.floor(contextWindow * 5 / 8),
    keepRecentTokens: Math.floor(contextWindow / 8),
  };
}

export async function createWorkspaceSession(options: {
  root: string; project: ProjectWorkspace; skills: WorkspaceSkills; turn: TurnTools; offline: boolean;
  selected?: { provider: string; id: string };
}): Promise<AgentSession> {
  const { root, project, skills, turn, offline } = options;
  const workspace = project.workspace;
  const agentDir = resolve(root, "pi-agent");
  const selected = offline ? undefined : options.selected ?? configuredModel(root);
  const modelRuntime = await ModelRuntime.create({
    credentials: new InMemoryCredentialStore(),
    modelsPath: resolve(agentDir, "models.json"),
    modelsStorePath: resolve(agentDir, "models-store.json"),
    refreshOnCreate: false,
  });
  if (offline) await modelRuntime.setRuntimeApiKey(offlineModel.provider, "offline-demo");
  const configured = selected ? modelRuntime.getModel(selected.provider, selected.id) : offlineModel;
  if (!configured) throw new Error("模型未在本包 pi-agent/models.json 配置");
  const settingsManager = SettingsManager.inMemory({
    compaction: compactionForWindow(configured.contextWindow),
    retry: { enabled: false, provider: { maxRetries: 0 } },
  });
  const replacePrompt: ExtensionFactory = pi => {
    pi.on("before_agent_start", async () => ({ systemPrompt }));
  };
  const resourceLoader = new DefaultResourceLoader({
    cwd: workspace.root, agentDir, settingsManager,
    noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
    systemPrompt, appendSystemPromptOverride: () => [],
    extensionFactories: [{ name: "workspace-system-prompt", factory: replacePrompt }],
  });
  const directory = workspace.systemPath("session", true);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = workspace.systemPath("session/conversation.jsonl");
  const sessionManager = optional(() => workspace.readSystem("session/conversation.jsonl")) === undefined
    ? SessionManager.create(workspace.root, directory) : SessionManager.open(file, directory, workspace.root);
  sessionManager.setSessionFile(file);
  await resourceLoader.reload();
  const customTools = createWorkspaceTools(project, skills, turn);
  const { session } = await createAgentSession({
    cwd: workspace.root, agentDir, model: withModelCompatibility(configured), modelRuntime, settingsManager,
    resourceLoader, thinkingLevel: "off", noTools: "all", tools: customTools.map(tool => tool.name),
    customTools, sessionManager,
  });
  session.agent.toolExecution = "sequential";
  const active = session.getActiveToolNames().sort();
  if (active.join() !== customTools.map(tool => tool.name).sort().join()) {
    session.dispose();
    throw new Error("会话工具与工作区工具清单不符");
  }
  return session;
}
