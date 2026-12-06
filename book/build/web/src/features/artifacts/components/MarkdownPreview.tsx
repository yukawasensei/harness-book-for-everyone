import { createElement, type ReactNode } from "react";
import { Lexer, type Token, type Tokens } from "marked";
import { splitFrontmatter } from "../lib/frontmatter.js";

const FIELD_LABELS: Record<string, string> = {
  title: "标题",
  genre: "类型",
  audience: "受众",
  target_minutes: "目标时长",
  theme: "主题",
  logline_hint: "梗概提示",
  must_include: "必须包含",
  avoid: "避免",
  max_locations: "场景上限",
  max_characters: "角色上限",
  visual_style: "视觉风格",
  medium: "媒介",
  palette: "色调",
  lighting: "光影",
  era: "时代",
};

function formatMetaValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(formatMetaValue).join("、");
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${FIELD_LABELS[k] ?? k}：${formatMetaValue(v)}`)
      .join(" · ");
  }
  return String(value ?? "");
}

function TokenNode({ token }: { token: Token }): ReactNode {
  const nested = (tokens: Token[] = []) =>
    tokens.map((t, i) => <TokenNode key={i} token={t} />);
  switch (token.type) {
    case "space":
      return null;
    case "heading": {
      const t = token as Tokens.Heading;
      const cls =
        t.depth === 1
          ? "font-serif text-2xl font-bold text-foreground pt-2 pb-2 border-b border-border/70 mb-3"
          : t.depth === 2
            ? "font-serif text-lg font-semibold text-foreground pt-4 pb-1"
            : "font-serif text-base font-semibold text-foreground pt-3 pb-1";
      return createElement(`h${t.depth}`, { className: cls }, nested(t.tokens));
    }
    case "paragraph":
      return <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{nested((token as Tokens.Paragraph).tokens)}</p>;
    case "text":
    case "escape": {
      const t = token as Tokens.Text;
      return t.tokens ? nested(t.tokens) : t.text;
    }
    case "strong":
      return <strong className="font-semibold text-foreground">{nested((token as Tokens.Strong).tokens)}</strong>;
    case "em":
      return <em>{nested((token as Tokens.Em).tokens)}</em>;
    case "del":
      return <del>{nested((token as Tokens.Del).tokens)}</del>;
    case "codespan":
      return <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{(token as Tokens.Codespan).text}</code>;
    case "code":
      return (
        <pre className="overflow-x-auto rounded-lg border border-border/70 bg-paper-card p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
          {(token as Tokens.Code).text}
        </pre>
      );
    case "blockquote":
      return (
        <blockquote className="border-l-2 border-primary/40 bg-paper-card pl-3.5 py-1.5 text-sm text-foreground/90 rounded-r">
          {nested((token as Tokens.Blockquote).tokens)}
        </blockquote>
      );
    case "br":
      return <br />;
    case "hr":
      return <hr className="border-border my-4" />;
    case "link":
      return <span className="underline decoration-border underline-offset-2">{nested((token as Tokens.Link).tokens)}</span>;
    case "image":
      return <span className="text-muted-foreground text-xs">{(token as Tokens.Image).text}</span>;
    case "list": {
      const t = token as Tokens.List;
      return createElement(
        t.ordered ? "ol" : "ul",
        { className: `${t.ordered ? "list-decimal" : "list-disc"} pl-5 space-y-1 text-sm text-foreground` },
        t.items.map((item, i) => <li key={i}>{nested(item.tokens)}</li>),
      );
    }
    case "table": {
      const t = token as Tokens.Table;
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                {t.header.map((c, i) => (
                  <th key={i} className="border border-border bg-paper-card p-2 text-left font-medium">
                    {nested(c.tokens)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="border border-border p-2">{nested(c.tokens)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    default:
      return <span className="text-sm whitespace-pre-wrap">{token.raw}</span>;
  }
}

export function MarkdownPreview({ content }: { content: string }) {
  const { frontmatter, body } = splitFrontmatter(content);
  const metaEntries = frontmatter
    ? Object.entries(frontmatter).filter(
        ([key, val]) => key !== "sources" && val !== undefined && val !== null && val !== "",
      )
    : [];
  const tokens = Lexer.lex(body).filter(token => token.type !== "space");

  return (
    <div className="space-y-4 min-w-0 break-words">
      {metaEntries.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-b border-border/70 pb-4 text-xs sm:grid-cols-2">
          {metaEntries.map(([key, value]) => (
            <div key={key} className="flex flex-col gap-0.5 min-w-0">
              <dt className="font-medium text-muted-foreground">{FIELD_LABELS[key] ?? key}</dt>
              <dd className="text-sm text-foreground break-words">{formatMetaValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {tokens.length > 0 ? (
        <div className="space-y-3">
          {tokens.map((token, index) => (
            <TokenNode key={index} token={token} />
          ))}
        </div>
      ) : (
        metaEntries.length === 0 && <p className="text-xs text-muted-foreground">空白 Markdown 文件</p>
      )}
    </div>
  );
}
