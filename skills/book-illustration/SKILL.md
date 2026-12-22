---
name: book-illustration
description: >-
  Generate or replace the wordless chapter illustrations in book/images that both
  the Chinese and English editions share. Use when adding a chapter picture or
  redrawing one. Lab diagrams with labels use harness-diagram instead.
---

# Book illustrations

One picture, one metaphor, no words. The horse and its harness run through the whole book.

## Rules

| Rule | Value |
|---|---|
| Size | 1600 × 900 WebP, opaque, under about 110 KB |
| Paper | `#F0F3F1`, the same in every corner |
| Inks | Green `#104E38` (dominant), brick red `#A44F3B` (one focal object only), ochre `#B58A32` (small hardware) |
| Text | None: no letters, numbers, or marks that look like them |
| Subject | One compact, centered object group; readable at 640 px wide |

## Prompt

Put this fixed paragraph first, then a blank line, then one paragraph describing the scene.

```text
Use case: illustration-story. A single original wordless chapter plate for a witty beginner's book. Wide horizontal 16:9 full-bleed canvas (1600 x 900). Midcentury Bauhaus screen print on cool pale paper, economical cut-paper geometry, powerful curved silhouettes, precise straight cuts, a few bold paper-colour knockout seams separating overlapping parts. Solid matte planes with fine irregular pinholes and subtle dry ink grain inside the ink, slightly tactile print edges. No modelling, no shading. Exactly three spot inks: dominant deep bottle green #104E38, muted brick red #A44F3B reserved for ONE focal element, a little ochre #B58A32 for small hardware or details. All negative space, highlights and the entire uninterrupted background are uniform cool near-white paper #F0F3F1, identical in every corner. No other hues, no black or cream. One compact, centered visual metaphor, about 65% of canvas width and 72% height, generous quiet air all around. Big shapes, thick sturdy strokes readable at thumbnail size. No frame, ground line, cast shadow, decoration, captions, letters, numbers, marks resembling text, logos or watermarks. No gradients, glow, glossy surfaces, glass, 3D render, blue, purple, robot faces or circuits.
```

In the scene paragraph, say what is happening, name the single brick-red object, say how the parts connect, and say where to leave space.

## Export

Keep the generated PNG outside the repo. Map its four solid colors to the exact hex values above (keep the grain and edge transitions), scale so the subject fills roughly 65% of the width, center it on 1600 × 900 paper, and save as WebP.

## Check before using

- Shrink to 640 px: is the action still clear? Then zoom in: hands have five fingers, legs have hooves, levers and straps connect to something.
- Exactly one red focal object. No stray marks that read as text.
- The alt text describes what is drawn; the caption says what it means. Update both editions.
