import { createElement, type ReactNode } from 'react';
import type { Token, Tokens } from 'marked';
/** 只生成 React 文本与排版节点，原始 HTML、链接和图片均不执行或请求资源。 */
export function MarkdownToken({ token }: { token: Token }): ReactNode {
  const nested = (tokens: Token[] = []) => tokens.map((t, i) => <MarkdownToken key={i} token={t} />);
  switch (token.type) {
    case 'space': return null;
    case 'heading': {
      const t = token as Tokens.Heading;
      return createElement(`h${t.depth}`, { className: 'text-base font-semibold text-foreground pt-3 pb-1' }, nested(t.tokens));
    }
    case 'paragraph': return <p className="whitespace-pre-wrap leading-relaxed">{nested((token as Tokens.Paragraph).tokens)}</p>;
    case 'text': case 'escape': {
      const t = token as Tokens.Text;
      return t.tokens ? nested(t.tokens) : t.text;
    }
    case 'strong': return <strong className="font-semibold">{nested((token as Tokens.Strong).tokens)}</strong>;
    case 'em': return <em>{nested((token as Tokens.Em).tokens)}</em>;
    case 'del': return <del>{nested((token as Tokens.Del).tokens)}</del>;
    case 'codespan': return <code className="rounded bg-muted px-1 font-mono text-xs">{(token as Tokens.Codespan).text}</code>;
    case 'code': return <pre className="rounded-lg border border-border/70 bg-card p-3 font-mono text-xs whitespace-pre-wrap break-words">{(token as Tokens.Code).text}</pre>;
    case 'blockquote': return <blockquote className="border-l border-border pl-3 text-muted-foreground">{nested((token as Tokens.Blockquote).tokens)}</blockquote>;
    case 'br': return <br />;
    case 'hr': return <hr className="border-border" />;
    case 'link': return nested((token as Tokens.Link).tokens);
    case 'image': return <span>{(token as Tokens.Image).text}</span>;
    case 'list': {
      const t = token as Tokens.List;
      return createElement(t.ordered ? 'ol' : 'ul', { className: `${t.ordered ? 'list-decimal' : 'list-disc'} pl-5 space-y-1` },
        t.items.map((item, i) => <li key={i}>{nested(item.tokens)}</li>));
    }
    case 'table': {
      const t = token as Tokens.Table;
      return <div className="overflow-x-auto"><table className="w-full border-collapse text-xs"><thead><tr>{t.header.map((c, i) => <th key={i} className="border border-border p-2 text-left">{nested(c.tokens)}</th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border border-border p-2">{nested(c.tokens)}</td>)}</tr>)}</tbody></table></div>;
    }
    default: return <span className="whitespace-pre-wrap">{token.raw}</span>;
  }
}
