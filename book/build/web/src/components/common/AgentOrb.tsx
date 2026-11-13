import type { CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * AgentOrb · Agent 运行中加载态指示器
 *
 * 参照 AICSS Orbs 的几何粒子结构设计，使用原生 SVG + CSS 关键帧驱动。
 * 支持 14px（sm）与 20px（md）两档标准尺寸，颜色完全绑定主题 Token（text-primary / currentColor）。
 * 在 prefers-reduced-motion 下自动冻结为静态粒子星座。
 */
export interface AgentOrbProps {
  /** 尺寸档位：sm 为 14px，md 为 20px（默认）；亦可传自定义像素数值 */
  size?: "sm" | "md" | number;
  className?: string;
  /** 可访问性说明，默认「运行中」 */
  "aria-label"?: string;
  role?: string;
  /** 强制启用静态模式（测试或固定快照用） */
  reducedMotion?: boolean;
}

const PRESET_SIZES = {
  sm: 14,
  md: 20,
} as const;

export function AgentOrb({
  size = "md",
  className,
  "aria-label": ariaLabel = "运行中",
  role = "status",
  reducedMotion,
}: AgentOrbProps) {
  const systemReduced = useReducedMotion();
  const isReduced = reducedMotion ?? (systemReduced !== false && systemReduced !== null);

  const pixelSize = typeof size === "number" ? size : PRESET_SIZES[size] ?? PRESET_SIZES.md;

  const spinStyle: CSSProperties = isReduced
    ? {}
    : {
        transformOrigin: "10px 10px",
        animation: "agent-orb-spin 3.2s linear infinite",
      };

  const centerStyle: CSSProperties = isReduced
    ? {}
    : {
        transformOrigin: "10px 10px",
        animation: "agent-orb-breathe 2.4s ease-in-out infinite",
      };

  return (
    <span
      className={cn("inline-flex items-center justify-center shrink-0", className)}
      role={role}
      aria-label={ariaLabel}
      data-size={typeof size === "string" ? size : `${size}px`}
      data-reduced-motion={isReduced ? "true" : undefined}
    >
      <svg
        viewBox="0 0 20 20"
        width={pixelSize}
        height={pixelSize}
        fill="currentColor"
        className="text-primary block shrink-0"
        aria-hidden="true"
      >
        <style>{`
          @keyframes agent-orb-spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes agent-orb-breathe {
            0%, 100% { transform: scale(0.85); opacity: 0.7; }
            50% { transform: scale(1.15); opacity: 1; }
          }
          @media (prefers-reduced-motion: reduce) {
            .agent-orb-spin, .agent-orb-breathe {
              animation: none !important;
            }
          }
        `}</style>

        {/* 轨道底圈 */}
        <circle
          cx="10"
          cy="10"
          r="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="2 2"
          className="opacity-25"
        />

        {/* 核心微脉冲原点 */}
        <circle
          cx="10"
          cy="10"
          r="1.7"
          style={centerStyle}
          className="agent-orb-breathe opacity-90"
        />

        {/* 3 点旋转环绕群 */}
        <g style={spinStyle} className="agent-orb-spin">
          {/* 上点 */}
          <circle cx="10" cy="4" r="1.35" className="opacity-95" />
          {/* 右下点 */}
          <circle cx="15.2" cy="13" r="1.3" className="opacity-75" />
          {/* 左下点 */}
          <circle cx="4.8" cy="13" r="1.25" className="opacity-60" />
        </g>
      </svg>
    </span>
  );
}
