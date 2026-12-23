---
name: book-illustration
description: >-
  Add or change the labelled teaching diagrams in book/images used by the Chinese
  and English editions. Use when a chapter needs a new picture or a label changes.
  Lab diagrams use harness-diagram instead.
---

# Book diagrams

Every picture teaches one thing: a flow, a structure, a comparison, a timeline, a decision, or how a number grows. If a picture only decorates, leave it out. The cover is the only exception.

## Rules

| Rule | Value |
|---|---|
| Size | 1600 × 900 WebP, under about 110 KB |
| Background, text, lines | Neutral only: `#F5F5F5`, `#1C1C1C`, `#5C5C5C`, `#BDBDBD`, white |
| Blue `#2F66C8` | The model |
| Yellow `#F0B12E` | The harness and its tools |
| Red `#CF3F2C` | Blocked or stopped |
| Purple `#7B4FA3` | A person |
| Green | Not used |
| Text | 30 px or larger, about 15 short labels at most |
| Files | `chNN-name-zh.webp` and `chNN-name-en.webp`, same layout, translated labels |

The site has several color themes, so color belongs only on shapes, and its meaning stays the same in every chapter.

## How to change one

1. Labels live in `book/images/src/zh.json` and `en.json`. Layout lives in `book/images/src/chNN.py`.
2. Build with `book/images/src/build.py`. See `book/images/src/README.md` for the font, browser and commands.
3. Put the picture right after the paragraph that explains its terms, with alt text that says everything the picture shows, and a one-line italic caption that says what to take from it. Update both editions.

## Check before using

- Shrink it to 700 px wide: every label is still readable.
- Follow each arrow from start to end. No line crosses a label, and every branch has its yes or no.
- Cover the chapter text. The picture should still make sense on its own.
- Names, numbers and terms match the chapter exactly.
