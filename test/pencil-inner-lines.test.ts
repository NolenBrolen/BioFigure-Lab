// Animal (mosaic) pencil icons draw inner lines only where two clearly different colors meet,
// so parts like an organ or an implant stay readable while soft fur stripes get no line.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

type Edge = { pts: [number, number][] };
type Item = { kind: string; edges?: Edge[] };
const root = join(import.meta.dirname, "..");
const { analyzeSvg } = (await import(pathToFileURL(join(root, "scripts", "pencil", "pencil-svg.js")).href)) as {
  analyzeSvg: (svg: string, opts: { mosaic?: boolean; inner?: object }) => Item[];
};
const { render, STYLES } = (await import(pathToFileURL(join(root, "scripts", "pencil", "pencil.js")).href)) as {
  render: (items: Item[], style: object, seed: number) => string;
  STYLES: { id: string }[];
};

// A tan body with a dark-brown patch (clear edge) and a barely darker tan patch (soft edge).
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<path fill="#b8a58f" d="M10 10L118 10L118 118L10 118Z"/>
<path fill="#5a4a3c" d="M20 20L50 20L50 50L20 50Z"/>
<path fill="#b3a08a" d="M70 70L100 70L100 100L70 100Z"/>
</svg>`;

// Points along an SVG path made of M/m/L/l commands (the pencil output writes relative, compact
// numbers), sampled along each line so a stroke counts where it passes, not only at its corners.
function pointsOf(d: string): [number, number][] {
  const out: [number, number][] = [];
  let x = 0, y = 0, cmd = "M";
  const toks = d.match(/[MmLlZz]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  for (let i = 0; i < toks.length; ) {
    const tok = toks[i++] ?? "";
    if (/[MmLlZz]/.test(tok)) { cmd = tok; continue; }
    const a = +tok, b = +(toks[i++] ?? 0);
    const rel = cmd === "m" || cmd === "l";
    const nx = rel ? x + a : a, ny = rel ? y + b : b;
    if (cmd === "l" || cmd === "L") for (let t = 0.1; t < 1; t += 0.1) out.push([x + (nx - x) * t, y + (ny - y) * t]);
    x = nx; y = ny;
    out.push([x, y]);
    if (cmd === "m") cmd = "l"; else if (cmd === "M") cmd = "L";
  }
  return out;
}

const innerPoints = (items: Item[]) => items.filter((it) => it.kind === "inner-lines").flatMap((it) => it.edges ?? []).flatMap((e) => e.pts);
const near = (p: [number, number], x0: number, y0: number, x1: number, y1: number) => p[0] > x0 - 2 && p[0] < x1 + 2 && p[1] > y0 - 2 && p[1] < y1 + 2;

describe("inner lines on animal pencil icons", () => {
  it("draws a line around a clearly different patch, none around a soft one", () => {
    const pts = innerPoints(analyzeSvg(svg, { mosaic: true }));
    expect(pts.some((p) => near(p, 20, 20, 50, 50))).toBe(true);
    expect(pts.some((p) => near(p, 70, 70, 100, 100))).toBe(false);
  });

  it("a detail area brings out soft edges inside its box only", () => {
    const area = { box: [60, 60, 110, 110], contrast: 1, minArea: 0, minRun: 1 };
    const pts = innerPoints(analyzeSvg(svg, { mosaic: true, inner: { areas: [area] } }));
    expect(pts.some((p) => near(p, 70, 70, 100, 100))).toBe(true);
    expect(pts.some((p) => near(p, 20, 20, 50, 50))).toBe(true);
  });

  it("is only used for mosaic artwork", () => {
    expect(innerPoints(analyzeSvg(svg, {}))).toEqual([]);
  });

  it("draws a thin dark line between two same-color parts when drawn lines are on", () => {
    // A dark base under two equal gray halves that leave a thin gap at x = 64 (a pupa segment line).
    const seg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<path fill="#080808" d="M20 40L108 40L108 88L20 88Z"/>
<path fill="#cdcdcd" d="M21 41L63.8 41L63.8 87L21 87Z"/>
<path fill="#cdcdcd" d="M64.2 41L107 41L107 87L64.2 87Z"/>
</svg>`;
    const onLine = (pts: [number, number][]) => pts.some((p) => Math.abs(p[0] - 64) < 1.5 && p[1] > 50 && p[1] < 78);
    expect(onLine(innerPoints(analyzeSvg(seg, { mosaic: true })))).toBe(false);
    expect(onLine(innerPoints(analyzeSvg(seg, { mosaic: true, inner: { gapLines: true } })))).toBe(true);
  });

  it("scribbles every branch of a shape, not only the widest part", () => {
    // One piece: a wide body with a thin arm beside it, joined at the bottom (like a frog's arm).
    // Every scribble line through the arm also crosses the wider body, which used to win.
    const u = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<path fill="#999999" d="M14 20L96 20L96 100L104 100L104 20L112 20L112 108L14 108Z"/>
</svg>`;
    const scribble = STYLES.find((st) => st.id === "color-scribble")!;
    const svgOut = render(analyzeSvg(u, { mosaic: true }), scribble, 7);
    // The patch scribble is the 1.3-wide strokes; collect their points.
    const ds = [...svgOut.matchAll(/<path d="([^"]*)"[^>]*stroke-width="1\.3"/g)].map((m) => m[1]).join(" ");
    const pts = pointsOf(ds);
    // Scribble along the whole length of each part: every 5-unit band of height gets strokes.
    const bands = (x0: number, x1: number) => new Set(pts.filter(([x, y]) => x > x0 && x < x1 && y > 25 && y < 75).map(([, y]) => Math.floor((y - 25) / 5))).size;
    expect(bands(16, 94)).toBe(10);
    expect(bands(104, 112)).toBe(10);
  });
});
