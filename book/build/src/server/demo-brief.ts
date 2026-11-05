import type { Brief } from "../contracts/brief.js";

export const DEMO_BRIEF: Brief = {
  logline_hint: "一张空白时刻表，让三个陌生人在旧候船亭学会等待。",
  genre: "温情剧情短片", audience: "全年龄观众", target_minutes: 3,
  theme: "为未说完的告别留下时间", must_include: ["空白时刻表", "机械计时器"], avoid: ["解释性旁白"],
  visual_style: { medium: "手工纸偶", palette: "低饱和灰蓝与暖黄", lighting: "柔和自然光", era: "当代",
    exceptions: [{ target_id: "P01", rule: "保留真实金属与玻璃质感", reason: "计时器承载时间流逝的触觉记忆" }] },
  sources: { logline_hint: "user", genre: "user", audience: "user", target_minutes: "user",
    theme: "suggested", must_include: "user", avoid: "user",
    visual_style: { medium: "user", palette: "accepted", lighting: "user", era: "user", exceptions: "user" } },
};
