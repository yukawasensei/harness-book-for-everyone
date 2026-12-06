export interface SplitFrontmatterResult {
  frontmatter: Record<string, unknown> | null;
  body: string;
}

function unquote(raw: string): string {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return s
      .slice(1, -1)
      .replace(/\\n/g, "\n")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function splitInlineArray(inner: string): unknown[] {
  const items: string[] = [];
  let cur = "";
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]!;
    if (quote) {
      if (ch === "\\" && quote === '"' && i + 1 < inner.length) {
        cur += ch + inner[i + 1]!;
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ",") {
      if (cur.trim()) items.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) items.push(cur.trim());
  return items.map(parseScalar);
}

function parseScalar(raw: string): unknown {
  const s = raw.trim();
  if (!s || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if (s.startsWith("[") && s.endsWith("]")) {
    return splitInlineArray(s.slice(1, -1));
  }
  return unquote(s);
}

function parseYamlMapping(yaml: string): Record<string, unknown> | null {
  const lines = yaml.split("\n");
  const root: Record<string, unknown> = {};
  let index = 0;

  function parseBlock(minIndent: number): Record<string, unknown> {
    const obj: Record<string, unknown> = {};
    while (index < lines.length) {
      const line = lines[index]!;
      if (!line.trim() || line.trim().startsWith("#")) {
        index += 1;
        continue;
      }
      const indent = line.search(/\S/);
      if (indent < minIndent) break;
      const kv = /^([A-Za-z0-9_.-]+)[ \t]*:[ \t]*(.*)$/.exec(line.trim());
      if (!kv) {
        index += 1;
        continue;
      }
      const key = kv[1]!;
      const rest = kv[2]!.trim();
      index += 1;
      if (rest) {
        obj[key] = parseScalar(rest);
        continue;
      }
      const list: unknown[] = [];
      let isList = false;
      let nested: Record<string, unknown> | null = null;
      while (index < lines.length) {
        const next = lines[index]!;
        if (!next.trim() || next.trim().startsWith("#")) {
          index += 1;
          continue;
        }
        const nextIndent = next.search(/\S/);
        if (nextIndent <= indent) break;
        const trimmed = next.trim();
        if (trimmed.startsWith("- ")) {
          isList = true;
          list.push(parseScalar(trimmed.slice(2)));
          index += 1;
        } else {
          nested = parseBlock(nextIndent);
          break;
        }
      }
      obj[key] = isList ? list : nested ?? "";
    }
    return obj;
  }

  try {
    Object.assign(root, parseBlock(0));
    return root;
  } catch {
    return null;
  }
}

export function splitFrontmatter(source: string): SplitFrontmatterResult {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.startsWith("---\n")) return { frontmatter: null, body: text };
  const closing = /^---[ \t]*$/m.exec(text.slice(4));
  if (!closing) return { frontmatter: null, body: text };
  const yaml = text.slice(4, closing.index + 4);
  if (/^---/m.test(yaml)) return { frontmatter: null, body: text };
  const frontmatter = parseYamlMapping(yaml);
  const body = text.slice(4 + closing.index + closing[0].length).replace(/^\n+/, "");
  return { frontmatter, body };
}

export function splitMarkdownSections(body: string, level = "##"): Map<string, string> {
  const headings = [...body.matchAll(new RegExp(`^${level}[ \\t]+(.+?)[ \\t]*$`, "gm"))];
  const map = new Map<string, string>();
  if (!headings.length) return map;
  headings.forEach((heading, idx) => {
    const name = heading[1]!.trim();
    const start = (heading.index ?? 0) + heading[0].length;
    const end = headings[idx + 1]?.index;
    map.set(name, body.slice(start, end).trim());
  });
  return map;
}
