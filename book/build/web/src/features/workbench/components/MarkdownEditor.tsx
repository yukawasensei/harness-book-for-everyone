import { useEffect, useRef } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";

type MarkdownExtensionConfig = NonNullable<NonNullable<Parameters<typeof markdown>[0]>["extensions"]>;

const yamlFrontmatter: MarkdownExtensionConfig = {
  defineNodes: [
    { name: "Frontmatter", block: true },
    { name: "FrontmatterMark", style: tags.meta },
    { name: "FrontmatterKey", style: tags.propertyName },
  ],
  parseBlock: [{
    name: "Frontmatter",
    before: "HorizontalRule",
    parse(cx, line) {
      // 顶层 Document 的 cx.depth 为 1，仅文档首行 --- 开启 frontmatter 块
      if (cx.lineStart !== 0 || cx.depth > 1 || !/^---[ \t]*$/.test(line.text)) return false;
      const from = cx.lineStart;
      const children = [cx.elt("FrontmatterMark", from, from + line.text.length)];
      let end = from + line.text.length;
      while (cx.nextLine()) {
        if (/^(?:---|\.\.\.)[ \t]*$/.test(line.text)) {
          const markEnd = cx.lineStart + line.text.length;
          children.push(cx.elt("FrontmatterMark", cx.lineStart, markEnd));
          end = markEnd;
          cx.nextLine();
          break;
        }
        const keyMatch = /^([ \t]*[A-Za-z0-9_.-]+)(?=:)/.exec(line.text);
        if (keyMatch) {
          const leading = keyMatch[1].length - keyMatch[1].trimStart().length;
          children.push(cx.elt("FrontmatterKey", cx.lineStart + leading, cx.lineStart + keyMatch[1].length));
        }
        end = cx.lineStart + line.text.length;
      }
      cx.addElement(cx.elt("Frontmatter", from, end, children));
      return true;
    },
  }],
};

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "var(--paper)",
    color: "var(--foreground)",
    fontSize: "0.875rem",
    fontFamily: "var(--font-mono)",
    fontVariantLigatures: "none",
    fontFeatureSettings: '"liga" 0, "calt" 0, "dlig" 0',
  },
  ".cm-scroller": {
    overflow: "auto",
    lineHeight: "1.6",
    padding: "0.75rem 0",
    fontFamily: "var(--font-mono)",
  },
  ".cm-content": {
    padding: "0 0.75rem 2rem 0.5rem",
    caretColor: "var(--foreground)",
    fontFamily: "var(--font-mono)",
    fontVariantLigatures: "none",
    fontFeatureSettings: '"liga" 0, "calt" 0, "dlig" 0',
  },
  ".cm-gutters": {
    backgroundColor: "var(--paper)",
    color: "var(--muted-foreground)",
    borderRight: "1px solid var(--border)",
    paddingRight: "0.25rem",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "var(--accent)",
    color: "var(--foreground)",
  },
  ".cm-activeLine": {
    backgroundColor: "var(--accent)",
  },
  "&.cm-focused": {
    outline: "none",
  },
});

const markdownHighlight = HighlightStyle.define([
  { tag: tags.heading, fontWeight: "700", color: "var(--foreground)" },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.link, textDecoration: "underline", color: "var(--secondary-foreground)" },
  { tag: tags.monospace, color: "var(--secondary-foreground)" },
  { tag: tags.propertyName, color: "var(--secondary-foreground)" },
  { tag: tags.meta, color: "var(--muted-foreground)" },
  { tag: tags.quote, color: "var(--muted-foreground)" },
]);

export function MarkdownEditor({
  value,
  readOnly = false,
  jumpTarget,
  onChange,
  onSave,
}: {
  value: string;
  readOnly?: boolean;
  jumpTarget?: { line: number; nonce: number } | null;
  onChange: (nextValue: string) => void;
  onSave: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const readOnlyCompRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const applyingExternalRef = useRef(false);

  onChangeRef.current = onChange;
  onSaveRef.current = onSave;

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const readOnlyCompartment = readOnlyCompRef.current;
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        markdown({ extensions: [yamlFrontmatter] }),
        syntaxHighlighting(markdownHighlight),
        editorTheme,
        EditorView.contentAttributes.of({ spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
        EditorView.lineWrapping,
        readOnlyCompartment.of([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
        keymap.of([
          {
            key: "Mod-s",
            run: () => {
              onSaveRef.current();
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of(update => {
          if (!update.docChanged || applyingExternalRef.current) return;
          onChangeRef.current(update.state.doc.toString());
        }),
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // 仅在挂载时初始化 CodeMirror 实例；后续同步通过 dispatch/Compartment 完成。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (view.state.doc.toString() === value) return;
    applyingExternalRef.current = true;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    });
    applyingExternalRef.current = false;
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: readOnlyCompRef.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !jumpTarget) return;
    const lineNum = Math.min(Math.max(1, jumpTarget.line), view.state.doc.lines);
    const lineInfo = view.state.doc.line(lineNum);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: "center" }),
    });
    view.focus();
  }, [jumpTarget]);

  return (
    <div
      ref={hostRef}
      aria-label="Markdown 编辑器"
      className="h-full min-h-72 w-full overflow-hidden rounded-lg border border-border bg-paper"
    />
  );
}
