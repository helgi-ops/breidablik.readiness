"use client";

/**
 * Percentile radar for react-pdf (kit tokens), shared by the Transfer report and the Player profile PDF.
 * Draws only axes that have a percentile; a radar needs at least three. `sideAnchor` anchors labels
 * left/right of the chart so long labels sit outside it (use it with a wider `width`). `fill` (default)
 * makes the chart share a row with a sibling; pass `fill={false}` when it stands alone in a column.
 */

import { Text, View, Svg, Polygon, Line, Circle } from "@react-pdf/renderer";
import { C, clean, fb } from "@/components/pdf/brand";

export type PdfRadarMetric = { label: string; percentile: number };

const svgText = (size: number) => ({ ...fb(400), fontSize: size });

export function RadarSvg({ metrics, title, color, width = 210, height = 160, radius = 54, labelSize = 6.25, sideAnchor = false, fill = true }: {
  metrics: PdfRadarMetric[]; title: string; color: string;
  width?: number; height?: number; radius?: number; labelSize?: number; sideAnchor?: boolean; fill?: boolean;
}) {
  const N = metrics.length;
  if (N < 3) return null;
  const W = width, H = height, cx = W / 2, cy = H / 2 + 2, R = radius;
  const ang = (i: number) => (-90 + (i * 360) / N) * (Math.PI / 180);
  const pt = (i: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * R;
    return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))] as const;
  };
  const ringPts = (pct: number) => metrics.map((_, i) => pt(i, pct).join(",")).join(" ");
  const playerPts = metrics.map((m, i) => pt(i, m.percentile).join(",")).join(" ");
  return (
    <View style={fill ? { alignItems: "center", flex: 1 } : { alignItems: "center", width: W }}>
      <Text style={[fb(600), { fontSize: 8.5, marginBottom: 1 }]}>{clean(title)}</Text>
      <Svg width={W} height={H}>
        {[25, 50, 75, 100].map((pct) => <Polygon key={pct} points={ringPts(pct)} fill="none" stroke={C.rule} strokeWidth={0.6} />)}
        {metrics.map((_, i) => { const [x, y] = pt(i, 100); return <Line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={C.rule} strokeWidth={0.5} />; })}
        <Polygon points={playerPts} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={1.3} />
        {metrics.map((m, i) => { const [x, y] = pt(i, m.percentile); return <Circle key={i} cx={x} cy={y} r={1.6} fill={color} />; })}
        {metrics.map((m, i) => {
          const [lx, ly] = pt(i, 100);
          const [ox, oy] = [lx + (lx - cx) * 0.12, ly + (ly - cy) * 0.12];
          const [tx, ty] = sideAnchor ? [ox, oy] : pt(i, 124);
          const dx = tx - cx;
          const anchor = !sideAnchor || Math.abs(dx) < 3 ? "middle" : dx > 0 ? "start" : "end";
          return <Text key={i} x={tx} y={ty + 2} style={svgText(labelSize)} fill={C.mute} textAnchor={anchor}>{clean(m.label)}</Text>;
        })}
      </Svg>
    </View>
  );
}
