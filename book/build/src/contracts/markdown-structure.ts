export class MarkdownError extends Error {
  constructor(readonly field: string, message: string, readonly shot?: string) { super(message); }
}

export function sections(body: string, level: string, field: string): Map<string, string> {
  const headings = [...body.matchAll(new RegExp(`^${level}[ \\t]+(.+?)[ \\t]*$`, "gm"))];
  if (!headings.length || body.slice(0, headings[0].index).trim()) {
    throw new MarkdownError(field, `正文须从 ${level} 标题开始`);
  }
  const result = new Map<string, string>();
  headings.forEach((heading, index) => {
    const [, name] = heading;
    if (result.has(name)) throw new MarkdownError(field, `重复的正文小节 ${name}`);
    result.set(name, body.slice(heading.index + heading[0].length, headings[index + 1]?.index).trim());
  });
  return result;
}

export function checkFileId(value: unknown, expected: string, field: string) {
  if (value !== expected) throw new MarkdownError(field, `${field} 须与文件名一致（${expected}）`);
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
