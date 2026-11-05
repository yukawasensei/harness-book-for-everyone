import type { Brief } from "../contracts/brief.js";

export const brief = (): Brief => ({
  genre: "现实主义悬疑", audience: "成年观众", target_minutes: 3, theme: "学会等待",
  must_include: ["无齿黄铜钥匙"], avoid: ["解释旁白"], max_locations: 1,
  visual_style: { medium: "纸偶", palette: "冷灰", lighting: "一盏暖台灯", era: "当代",
    exceptions: [{ target_id: "P01", rule: "保留真实黄铜材质", reason: "核心道具需要真实质感" }] },
  sources: { genre: "user", audience: "accepted", target_minutes: "user", theme: "suggested",
    must_include: "user", avoid: "accepted", max_locations: "user",
    visual_style: { medium: "user", palette: "accepted", lighting: "user", era: "suggested", exceptions: "user" } },
});

