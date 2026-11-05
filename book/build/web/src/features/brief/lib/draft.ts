import type { Brief } from "@contracts";
import { normalizeBrief } from "./normalize-brief";

export type BriefException = NonNullable<NonNullable<Brief["visual_style"]>["exceptions"]>[number];

/** 新建空简报草稿：必填字段给占位空串，来源一律 user。 */
export function emptyBrief(): Brief {
  return {
    genre: "",
    audience: "",
    target_minutes: 3,
    theme: "",
    must_include: [],
    avoid: [],
    sources: {
      genre: "user",
      audience: "user",
      target_minutes: "user",
      theme: "user",
      must_include: "user",
      avoid: "user",
    },
  };
}

export function cloneBrief(brief: Brief): Brief {
  return structuredClone(brief);
}

const REQUIRED_TEXT: ReadonlyArray<{ key: "genre" | "audience" | "theme"; label: string }> = [
  { key: "genre", label: "类型" },
  { key: "audience", label: "受众" },
  { key: "theme", label: "主题" },
];

/** 保存前检查必填文本/时长；缺省时抛出中文错误，避免静默崩溃。 */
export function briefRequiredFieldError(brief: Brief): string | null {
  const missing = REQUIRED_TEXT
    .filter(({ key }) => !String(brief[key] ?? "").trim())
    .map(({ label }) => label);
  if (
    brief.target_minutes == null
    || !Number.isFinite(brief.target_minutes)
    || brief.target_minutes <= 0
  ) {
    missing.push("目标时长");
  }
  return missing.length ? `请填写必填字段：${missing.join("、")}` : null;
}

export function setStringList(brief: Brief, key: "must_include" | "avoid", items: string[]): Brief {
  return { ...brief, [key]: items, sources: { ...brief.sources, [key]: brief.sources[key] ?? "user" } };
}

export function addStringListItem(brief: Brief, key: "must_include" | "avoid"): Brief {
  return setStringList(brief, key, [...brief[key], ""]);
}

export function removeStringListItem(brief: Brief, key: "must_include" | "avoid", index: number): Brief {
  return setStringList(brief, key, brief[key].filter((_, i) => i !== index));
}

export function updateStringListItem(
  brief: Brief,
  key: "must_include" | "avoid",
  index: number,
  value: string,
): Brief {
  return setStringList(brief, key, brief[key].map((item, i) => (i === index ? value : item)));
}

function ensureStyle(brief: Brief): NonNullable<Brief["visual_style"]> {
  return brief.visual_style ?? {};
}

export function setExceptions(brief: Brief, exceptions: BriefException[]): Brief {
  const visual_style = { ...ensureStyle(brief), exceptions };
  const visualSources = {
    ...brief.sources.visual_style,
    exceptions: brief.sources.visual_style?.exceptions ?? "user",
  };
  return {
    ...brief,
    visual_style,
    sources: { ...brief.sources, visual_style: visualSources },
  };
}

export function addException(brief: Brief): Brief {
  const list = ensureStyle(brief).exceptions ?? [];
  return setExceptions(brief, [...list, { target_id: "C01", rule: "", reason: "" }]);
}

export function removeException(brief: Brief, index: number): Brief {
  const list = ensureStyle(brief).exceptions ?? [];
  return setExceptions(brief, list.filter((_, i) => i !== index));
}

export function updateException(
  brief: Brief,
  index: number,
  patch: Partial<BriefException>,
): Brief {
  const list = ensureStyle(brief).exceptions ?? [];
  return setExceptions(
    brief,
    list.map((item, i) => (i === index ? { ...item, ...patch } : item)),
  );
}

/** 提交前去掉空可选字段，避免校验把空串当无效；必填缺失时抛出中文提示。 */
export function sanitizeBriefForSave(brief: Brief): Brief {
  const next = cloneBrief(normalizeBrief(brief));
  if (!next.logline_hint?.trim()) {
    delete next.logline_hint;
    delete next.sources.logline_hint;
  }
  next.must_include = next.must_include.map(s => s.trim()).filter(Boolean);
  next.avoid = next.avoid.map(s => s.trim()).filter(Boolean);
  if (next.max_locations == null) delete next.sources.max_locations;
  if (next.max_characters == null) delete next.sources.max_characters;

  if (next.visual_style) {
    const style = { ...next.visual_style };
    const styleSources = { ...next.sources.visual_style };
    for (const key of ["medium", "palette", "lighting", "era"] as const) {
      if (!style[key]?.trim()) {
        delete style[key];
        delete styleSources?.[key];
      }
    }
    if (style.exceptions) {
      style.exceptions = style.exceptions.filter(
        item => item.target_id.trim() && item.rule.trim() && item.reason.trim(),
      );
      if (!style.exceptions.length) {
        delete style.exceptions;
        if (styleSources) delete styleSources.exceptions;
      }
    }
    if (Object.keys(style).length === 0) {
      delete next.visual_style;
      delete next.sources.visual_style;
    } else {
      next.visual_style = style;
      next.sources.visual_style = styleSources;
    }
  }

  const requiredError = briefRequiredFieldError(next);
  if (requiredError) throw new Error(requiredError);

  for (const key of ["genre", "audience", "theme", "target_minutes", "must_include", "avoid"] as const) {
    if (next.sources[key] === undefined) next.sources[key] = "user";
  }
  return next;
}
