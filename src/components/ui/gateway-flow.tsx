"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type NeuformMode = "dark" | "light";
type NeuformModePreference = NeuformMode | "auto";

export type GatewayFlowProps = {
  mode?: NeuformModePreference;
  speed?: number;
  size?: number;
  density?: number;
  opacity?: number;
  className?: string;
  style?: CSSProperties;
};

const LIGHT_PAPER = "#f4f6fa";
const DARK_PAPER = "#070b14";

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function readAutomaticMode(): NeuformMode {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return "light";
  }
  const root = document.documentElement;
  if (root.classList.contains("dark")) return "dark";
  const declared = root.dataset.scheme ?? root.dataset.theme;
  if (declared === "dark" || declared === "light") return declared;
  if (root.style.colorScheme === "dark") return "dark";
  if (root.style.colorScheme === "light") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function useAutomaticMode(enabled: boolean): NeuformMode {
  const [mode, setMode] = useState<NeuformMode>("light");

  useEffect(() => {
    if (!enabled || typeof document === "undefined") return undefined;
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setMode(readAutomaticMode());
    const observer = new MutationObserver(update);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class", "style", "data-scheme", "data-theme"],
    });
    media.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, [enabled]);

  return mode;
}

export default function GatewayFlow({
  mode = "auto",
  speed = 1,
  size = 1,
  density = 1,
  opacity = 1,
  className,
  style,
}: GatewayFlowProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const autoMode = useAutomaticMode(mode === "auto");
  const resolvedMode: NeuformMode = mode === "auto" ? autoMode : mode;

  const safeSpeed = clamp(speed, 0.1, 3);
  const safeSize = clamp(size, 0.4, 3);
  const safeDensity = clamp(density, 0.25, 2.5);
  const safeOpacity = clamp(opacity, 0.05, 1);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const numPaths = Math.max(12, Math.round(72 * safeDensity));
    let paths: Array<{
      isLeft: boolean;
      startY: number;
      t: number;
      pSpeed: number;
    }> = [];

    const buildPaths = (w: number, h: number) => {
      paths = Array.from({ length: numPaths }, (_, i) => ({
        isLeft: i % 2 === 0,
        startY: (i / numPaths) * h * 1.4 - h * 0.2,
        t: Math.random(),
        pSpeed: 0.0014 + Math.random() * 0.0018,
      }));
      width = w;
      height = h;
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPaths(w, h);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const getBezierPoint = (
      t: number,
      p0: { x: number; y: number },
      p1: { x: number; y: number },
      p2: { x: number; y: number },
      p3: { x: number; y: number }
    ) => {
      const u = 1 - t;
      return {
        x:
          u ** 3 * p0.x +
          3 * u ** 2 * t * p1.x +
          3 * u * t ** 2 * p2.x +
          t ** 3 * p3.x,
        y:
          u ** 3 * p0.y +
          3 * u ** 2 * t * p1.y +
          3 * u * t ** 2 * p2.y +
          t ** 3 * p3.y,
      };
    };

    const strokeColor =
      resolvedMode === "dark"
        ? "rgba(255, 255, 255, 0.24)"
        : "rgba(30, 58, 138, 0.22)";
    const particleColor =
      resolvedMode === "dark"
        ? "rgba(191, 219, 254, 0.72)"
        : "rgba(37, 99, 235, 0.65)";

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const centerX = width / 2;
      const centerY = height / 2;

      for (let i = 0; i < paths.length; i++) {
        const path = paths[i];
        const p0 = { x: path.isLeft ? 0 : width, y: path.startY };
        const p1 = {
          x: path.isLeft ? centerX * 0.5 : width - centerX * 0.5,
          y: path.startY,
        };
        const p2 = {
          x: path.isLeft ? centerX * 0.8 : width - centerX * 0.8,
          y: centerY,
        };
        const p3 = { x: centerX, y: centerY };

        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.15 * safeSize;
        ctx.setLineDash([1.5, 4.5]);
        ctx.stroke();
        ctx.setLineDash([]);

        path.t += path.pSpeed * safeSpeed;
        if (path.t > 1) {
          path.t = 0;
          path.startY += (Math.random() - 0.5) * 10;
        }

        const pos = getBezierPoint(path.t, p0, p1, p2, p3);
        ctx.fillStyle = particleColor;
        ctx.fillRect(pos.x - 1.5, pos.y - 1.5, 3, 3);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [resolvedMode, safeDensity, safeSize, safeSpeed]);

  const bg = resolvedMode === "dark" ? DARK_PAPER : LIGHT_PAPER;

  return (
    <div
      ref={containerRef}
      className={["relative h-full w-full overflow-hidden transition-colors duration-500", className]
        .filter(Boolean)
        .join(" ")}
      style={{ background: bg, opacity: safeOpacity, ...style }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            resolvedMode === "dark"
              ? "radial-gradient(circle at 50% 50%, rgba(37, 99, 235, 0.12) 0%, rgba(7, 11, 20, 0) 72%)"
              : "radial-gradient(circle at 50% 50%, rgba(37, 99, 235, 0.08) 0%, rgba(244, 246, 250, 0) 72%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
