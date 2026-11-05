import type { Brief } from "@contracts";
import type { StoredBrief } from "@contracts/brief";

export type BriefException = NonNullable<NonNullable<Brief["visual_style"]>["exceptions"]>[number];

/** 新建展示草稿；占位值没有来源，只有实际编辑后才成为用户输入。 */
export function emptyBrief(): Brief {
  return {
    genre: "",
    audience: "",
    target_minutes: 3,
    theme: "",
    must_include: [],
    avoid: [],
    sources: {} as Brief["sources"],
  };
}

export function cloneBrief(brief: Brief): Brief {
  return structuredClone(brief);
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

/** 提交只保留实际填写的值；不把展示占位或默认时长补成 user 输入。 */
export function sanitizeBriefForSave(brief: Brief): StoredBrief {
  const next: StoredBrief = cloneBrief(brief);
  for (const key of ["logline_hint", "genre", "audience", "theme"] as const) {
    if (!next[key]?.trim()) {
      delete next[key];
      delete next.sources[key];
    } else next.sources[key] ??= "user";
  }
  for (const key of ["must_include", "avoid"] as const) {
    const items = (next[key] ?? []).map(s => s.trim()).filter(Boolean);
    if (items.length || next.sources[key] !== undefined) {
      next[key] = items;
      next.sources[key] ??= "user";
    } else delete next[key];
  }
  for (const key of ["target_minutes", "max_locations", "max_characters"] as const) {
    if (next[key] == null || next.sources[key] === undefined) {
      delete next[key];
      delete next.sources[key];
    }
  }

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

  return next;
}
