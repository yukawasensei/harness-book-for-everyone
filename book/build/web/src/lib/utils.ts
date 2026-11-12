import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * globals.css 定义了两个自定义字号 `text-2xs`、`text-ui`。默认的 tailwind-merge 不认识它们，
 * 会把它们当成文字颜色，从而把同一元素上的 `text-primary-foreground` 等颜色类合并掉。
 * 这里把它们登记为字号，避免实心按钮丢失反色文字。
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["2xs", "ui"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
