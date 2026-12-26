"use client";

import React, { forwardRef, useId } from "react";
import { elementTag, type CadElement } from "@/lib/cadTypes";
import { ALL_MEP, mepSvg } from "@/lib/sheetMep";
import { ELEC, glyph as elecGlyph } from "@/lib/sheetElectrical";
import { PIPE_STYLE, PLUMB, plumbGlyph } from "@/lib/sheetPlumbing";

export interface Box { x: number; y: number; w: number; h: number }

interface Props {
  imageSrc: string;
  width: number;
  height: number;
  elements: CadElement[];
  underlay?: CadElement[]; // التعديل المعماري / الأثاث المعتمد من لوحات سابقة
  viewBox?: Box;
  highlightId?: string | null;
  unit?: number; // تُستخدم لعينات مفتاح الرموز
  className?: string;
}

const RUN_STYLE: Record<string, { color: string; dash?: boolean; width: number }> = {
  circuit: { color: "#d97706", dash: true, width: 1.5 },
  refrigerant: { color: "#7c3aed", width: 3 },
  condensate: { color: "#0891b2", dash: true, width: 2 },
  water_cold: { color: "#2563eb", width: 2.5 },
  water_hot: { color: "#dc2626", width: 2.5 },
  sewage: { color: "#78350f", width: 4 },
  led: { color: "#ca8a04", dash: true, width: 3 },
  el_led: { color: "#ca8a04", dash: true, width: 3 },
  curtain: { color: "#be185d", width: 5 },
  shadow_gap: { color: "#475569", dash: true, width: 2 },
  wall_tile: { color: "#0d9488", width: 6 },
  feature_wall: { color: "#a16207", width: 7 }
};

const SYMBOL_STYLE: Record<string, [string, string]> = {
  socket: ["S", "#d97706"], socket_gfi: ["GFI", "#d97706"], socket_data: ["D", "#4f46e5"],
  switch: ["SW", "#d97706"], switch_two: ["2W", "#d97706"], spot: ["+", "#ca8a04"], chandelier: ["✳", "#ca8a04"],
  ac_indoor: ["AC", "#0891b2"], ac_outdoor: ["OU", "#0891b2"], heater: ["WH", "#dc2626"], tv: ["TV", "#111827"],
  water_cold: ["C", "#2563eb"], water_hot: ["H", "#dc2626"], drain_point: ["FD", "#78350f"],
  wc_drain: ["WC", "#78350f"], elevation: ["▲", "#a16207"], niche: ["N", "#0d9488"], start_point: ["★", "#dc2626"]
};

// رموز الأثاث داخل صندوق w×h مركزه الأصل، وظهر القطعة لأعلى (rotation=0)
function Furniture({ kind, w, h, sw }: { kind: string; w: number; h: number; sw: number }) {
  const x = -w / 2;
  const y = -h / 2;
  const m = Math.min(w, h);
  const rect = (rx: number, ry: number, rw: number, rh: number, r = 0) => (
    <rect x={x + rx * w} y={y + ry * h} width={rw * w} height={rh * h} rx={r * m} fill="none" />
  );
  const circle = (cx: number, cy: number, r: number) => (
    <circle cx={x + cx * w} cy={y + cy * h} r={r * m} fill="none" />
  );
  let detail: React.ReactNode = null;
  switch (kind) {
    case "bed": detail = <>{rect(0.08, 0.05, 0.38, 0.2, 0.05)}{rect(0.54, 0.05, 0.38, 0.2, 0.05)}{rect(0, 0.33, 1, 0.67)}</>; break;
    case "sofa": case "armchair": detail = <>{rect(0, 0, 1, 0.28, 0.06)}{rect(0, 0.28, 0.12, 0.72)}{rect(0.88, 0.28, 0.12, 0.72)}</>; break;
    case "dining": detail = <>{rect(0.18, 0.25, 0.64, 0.5)}{[0.34, 0.66].map((c) => <React.Fragment key={c}>{circle(c, 0.12, 0.1)}{circle(c, 0.88, 0.1)}</React.Fragment>)}</>; break;
    case "wardrobe": detail = <path d={`M${x},${y} L${-x},${-y} M${-x},${y} L${x},${-y}`} />; break;
    case "stove": detail = <>{[0.3, 0.7].map((c) => <React.Fragment key={c}>{circle(c, 0.3, 0.14)}{circle(c, 0.7, 0.14)}</React.Fragment>)}</>; break;
    case "sink": case "basin": detail = <>{rect(0.15, 0.2, 0.7, 0.65, 0.25)}{circle(0.5, 0.52, 0.05)}</>; break;
    case "toilet": detail = <>{rect(0.15, 0, 0.7, 0.25)}<ellipse cx={0} cy={y + h * 0.63} rx={w * 0.32} ry={h * 0.34} fill="none" /></>; break;
    case "shower": detail = <>{circle(0.5, 0.5, 0.08)}<path d={`M${x},${y} L${-x},${-y} M${-x},${y} L${x},${-y}`} strokeDasharray={`${sw * 3}`} /></>; break;
    case "washer": detail = circle(0.5, 0.55, 0.32); break;
    case "tv_unit": detail = rect(0.2, 0.15, 0.6, 0.25); break;
    case "console": detail = <>{rect(0.08, 0.15, 0.84, 0.7)}{circle(0.5, 0.5, 0.18)}</>; break;
    case "nightstand": detail = <>{circle(0.5, 0.5, 0.32)}<path d={`M0,${y} V${-y} M${x},0 H${-x}`} /></>; break;
    case "chair": detail = rect(0, 0, 1, 0.2); break;
    case "oven": detail = <>{rect(0.1, 0.25, 0.8, 0.65)}{circle(0.25, 0.12, 0.05)}{circle(0.75, 0.12, 0.05)}</>; break;
    case "microwave": detail = rect(0.08, 0.15, 0.62, 0.7); break;
    case "hood": detail = <path d={`M${x},${y} L${x + w * 0.3},0 H${-x - w * 0.3} L${-x},${y}`} fill="none" />; break;
    case "dishwasher": detail = <>{circle(0.5, 0.55, 0.3)}{rect(0, 0, 1, 0.15)}</>; break;
    case "ac_unit": detail = <>{rect(0.04, 0.6, 0.92, 0.25)}</>; break;
    case "tv_screen": detail = <path d={`M${x},0 H${-x}`} />; break;
    case "water_heater": detail = <>{circle(0.5, 0.5, 0.4)}<path d={`M${x * 0.5},${y * 0.5} L${-x * 0.5},${-y * 0.5} M${-x * 0.5},${y * 0.5} L${x * 0.5},${-y * 0.5}`} /></>; break;
    case "exhaust_fan": detail = <><path d={`M${x},${y} L${-x},${-y} M${-x},${y} L${x},${-y}`} />{circle(0.5, 0.5, 0.3)}</>; break;
    case "kitchen_counter": detail = rect(0.03, 0.06, 0.94, 0.88); break;
  }
  return (
    <g stroke="#374151" strokeWidth={sw}>
      <rect x={x} y={y} width={w} height={h} rx={m * 0.05} fill="#fff" fillOpacity={0.85} />
      {detail}
    </g>
  );
}

const CadSheet = forwardRef<SVGSVGElement, Props>(function CadSheet(
  { imageSrc, width, height, elements, underlay = [], viewBox, highlightId, unit, className = "" },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const u = unit ?? Math.max(width, height) / 1000; // وحدة رسم متناسبة مع أبعاد المسقط
  const box = viewBox || { x: 0, y: 0, w: width, h: height };

  const px = (p: { x: number; y: number }) => ({ x: (p.x / 1000) * width, y: (p.y / 1000) * height });
  const path = (pts: CadElement["points"], close = false) =>
    pts.map(px).map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ") + (close ? " Z" : "");

  const text = (x: number, y: number, value: string, color: string, size = 11, angle = 0) => (
    <text
      x={x} y={y} fill={color} fontSize={size * u} fontWeight={400} textAnchor="middle" dominantBaseline="central"
      stroke="#fff" strokeWidth={3 * u} paintOrder="stroke" transform={angle ? `rotate(${angle} ${x} ${y})` : undefined}
      style={{ unicodeBidi: "plaintext" }}
    >
      {value}
    </text>
  );

  const zoneCorners = (pts: CadElement["points"]) => {
    if (pts.length > 2) return pts;
    const [a, b] = pts;
    return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  };

  const draw = (el: CadElement, asBuilt = false) => {
    const pts = el.points.map(px);
    const [a, b = pts[0]] = pts;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const upright = angle > 90 || angle <= -90 ? angle + 180 : angle;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

    function wallShape() {
        const t = (el.thickness || 10) * u;
        const demolition = el.kind === "demolition";
        const color = demolition ? "#dc2626" : "#15803d";
        const rect = { x: a.x, y: a.y - t / 2, width: len, height: t };
        return (
          <g transform={`rotate(${angle} ${a.x} ${a.y})`}>
            {asBuilt ? (
              // في اللوحات التالية: الحائط المهدوم يُمحى والجديد يظهر كحائط قائم
              <rect {...rect} {...(demolition ? { y: a.y - t * 0.7, height: t * 1.4 } : {})} fill={demolition ? "#fff" : "#374151"} />
            ) : (
              <>
                <rect {...rect} fill="#fff" fillOpacity={0.75} />
                <rect {...rect} fill={`url(#${uid}-${el.kind})`} stroke={color} strokeWidth={2 * u}
                  strokeDasharray={demolition ? `${8 * u} ${5 * u}` : undefined} />
              </>
            )}
          </g>
        );
      }
    function openingShape() {
        const color = asBuilt ? "#374151" : "#c026d3";
        const t = 10 * u;
        return (
          <g transform={`rotate(${angle} ${a.x} ${a.y})`} stroke={color} strokeWidth={2 * u} fill="none">
            <rect x={a.x} y={a.y - t / 2} width={len} height={t} fill="#fff" />
            {el.kind === "door" ? (
              // المفصلة عند النقطة الأولى، وrotation=180 يعكس جهة الفتح
              <g transform={el.rotation === 180 ? `translate(0 ${2 * a.y}) scale(1 -1)` : undefined}>
                <path d={`M${a.x},${a.y} v${-len} A${len},${len} 0 0 1 ${a.x + len},${a.y}`} />
              </g>
            ) : (
              <path d={`M${a.x},${a.y} h${len}`} />
            )}
          </g>
        );
      }

    if (ALL_MEP[el.kind]) {
      return <g dangerouslySetInnerHTML={{ __html: mepSvg(el, pts, u, `${uid}-gypsum`) }} />;
    }
    switch (el.type) {
      case "wall":
      case "opening": {
        const tag = !asBuilt && el.id !== "draft" ? elementTag(el, elements) : "";
        const off = 16 * u;
        const nx = len ? Math.abs((b.y - a.y) / len) : 0;
        const ny = len ? Math.abs((b.x - a.x) / len) : 1;
        return (
          <>
            {el.type === "wall" ? wallShape() : openingShape()}
            {tag && text(mid.x + nx * off, mid.y - ny * off, tag, el.type === "opening" ? "#c026d3" : el.kind === "demolition" ? "#dc2626" : "#15803d", 11)}
          </>
        );
      }
      case "furniture": {
        const w = Math.abs(b.x - a.x);
        const h = Math.abs(b.y - a.y);
        const turned = el.rotation === 90 || el.rotation === 270;
        return (
          <>
            <g transform={`translate(${mid.x} ${mid.y}) rotate(${el.rotation || 0})`}>
              <Furniture kind={el.kind} w={turned ? h : w} h={turned ? w : h} sw={1.5 * u} />
            </g>
            {!asBuilt && !el.tag && el.text && text(mid.x, mid.y, el.text, "#111827", 9)}
            {el.tag && (
              <>
                {text(mid.x, mid.y + h / 2 + 9 * u, el.tag, "#111827", 11)}
                {el.spec && (el.kind === "ac_unit" || el.kind === "tv_screen") && text(mid.x, mid.y + h / 2 + 20 * u, el.kind === "tv_screen" ? "(WALL MOUNT)" : `(${el.spec})`, "#111827", 8)}
              </>
            )}
          </>
        );
      }
      case "symbol": {
        if (PLUMB[el.kind]) {
          return (
            <>
              <g transform={`translate(${a.x} ${a.y})`} dangerouslySetInnerHTML={{ __html: plumbGlyph(el.kind, 9 * u) }} />
              {el.tag && text(a.x, a.y - 16 * u, el.tag, "#111827", 9)}
            </>
          );
        }
        if (ELEC[el.kind]) {
          return (
            <>
              <g transform={`translate(${a.x} ${a.y}) rotate(${el.rotation || 0})`} dangerouslySetInnerHTML={{ __html: elecGlyph(el.kind, 9 * u) }} />
              {el.kind === "el_db" && text(a.x, a.y + 16 * u, "DB", "#111827", 10)}
            </>
          );
        }
        const [glyph, color] = SYMBOL_STYLE[el.kind] || ["?", "#111"];
        return (
          <>
            <circle cx={a.x} cy={a.y} r={9 * u} fill="#fff" stroke={color} strokeWidth={1.8 * u} />
            {text(a.x, a.y, glyph, color, glyph.length > 2 ? 7 : 9)}
            {el.text && text(a.x, a.y + 17 * u, el.text, color, 9)}
          </>
        );
      }
      case "run": {
        const s = PIPE_STYLE[el.kind]
          ? { ...PIPE_STYLE[el.kind], width: el.kind === "pl_soil" ? 4 : 2.5 }
          : RUN_STYLE[el.kind] || { color: "#111", width: 2 };
        return (
          <>
            <path d={path(el.points)} fill="none" stroke={s.color} strokeWidth={s.width * u}
              strokeLinejoin="round" strokeDasharray={s.dash ? `${9 * u} ${5 * u}` : undefined} />
            {el.text && text(mid.x, mid.y - 9 * u, el.text, s.color, 9)}
          </>
        );
      }
      case "zone": {
        if (el.kind.startsWith("ceiling")) {
          const c = zoneCorners(el.points).map(px);
          const cx = Math.min(c[0].x, c[2].x) + 34 * u;
          const cy = Math.min(c[0].y, c[2].y) + 24 * u;
          return (
            <>
              <path d={path(zoneCorners(el.points), true)} fill="none" stroke={el.kind === "ceiling_cove" ? "#c026d3" : "#0891b2"} strokeWidth={1.8 * u} strokeDasharray={`${8 * u} ${5 * u}`} />
              {!asBuilt && el.tag && text(cx, cy - 7 * u, el.tag, "#111827", 11)}
              {!asBuilt && el.height && text(cx, cy + 7 * u, `(H=${el.height}m)`, "#111827", 9)}
            </>
          );
        }
        const corners = zoneCorners(el.points);
        const c = corners.map(px);
        const minX = Math.min(...c.map((p) => p.x)), maxX = Math.max(...c.map((p) => p.x));
        const minY = Math.min(...c.map((p) => p.y)), maxY = Math.max(...c.map((p) => p.y));
        const clip = `${uid}-${el.id}`;
        const tile = el.kind === "floor_tile";
        const color = tile ? "#0f766e" : "#9333ea";
        return (
          <>
            <clipPath id={clip}><path d={path(corners, true)} /></clipPath>
            <path d={path(corners, true)} fill={tile ? "none" : `url(#${uid}-gypsum)`} stroke={color} strokeWidth={2 * u} />
            {tile && (
              <g clipPath={`url(#${clip})`} stroke={color} strokeWidth={0.8 * u}>
                {Array.from({ length: (el.cols || 1) - 1 }, (_, i) => {
                  const x = minX + ((maxX - minX) * (i + 1)) / (el.cols || 1);
                  return <line key={`c${i}`} x1={x} x2={x} y1={minY} y2={maxY} />;
                })}
                {Array.from({ length: (el.rows || 1) - 1 }, (_, i) => {
                  const y = minY + ((maxY - minY) * (i + 1)) / (el.rows || 1);
                  return <line key={`r${i}`} y1={y} y2={y} x1={minX} x2={maxX} />;
                })}
              </g>
            )}
            {el.text && text((minX + maxX) / 2, (minY + maxY) / 2, el.text, color)}
          </>
        );
      }
      case "dimension":
        angle = upright;
        return (
          <g stroke="#111827" strokeWidth={u}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            {[a, b].map((p, i) => (
              <line key={i} x1={p.x - 5 * u} y1={p.y + 5 * u} x2={p.x + 5 * u} y2={p.y - 5 * u} strokeWidth={1.8 * u} />
            ))}
            <g stroke="none">{text(mid.x, mid.y, el.text || "", "#111827", 10, angle)}</g>
          </g>
        );
      default:
        if (el.kind === "room") {
          return (
            <g transform={`rotate(${el.rotation === 90 ? -90 : el.rotation === 270 ? 90 : 0} ${a.x} ${a.y})`}>
              {el.tag && text(a.x, a.y - 14 * u, el.tag, "#111827", 13)}
              {text(a.x, a.y, el.name || "", "#111827", 11)}
              {el.size && text(a.x, a.y + 13 * u, `${el.size} m`, "#111827", 9)}
            </g>
          );
        }
        if (el.kind === "door_tag" || el.kind === "window_tag") {
          return (
            <>
              <circle cx={a.x} cy={a.y} r={12 * u} fill="#fff" stroke="#111827" strokeWidth={u} />
              {text(a.x, a.y, el.tag || "", "#111827", 9)}
            </>
          );
        }
        return text(a.x, a.y, el.text || "", "#111827", 12);
    }
  };

  const hatch = (id: string, color: string, angle: number) => (
    <pattern id={`${uid}-${id}`} width={6 * u} height={6 * u} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <line x1={0} y1={0} x2={0} y2={6 * u} stroke={color} strokeWidth={1.5 * u} />
    </pattern>
  );

  const hit = [...underlay, ...elements].find((el) => el.id === highlightId);
  const hitPts = hit?.points.map(px) || [];

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      preserveAspectRatio="xMidYMid meet"
      direction="ltr"
      className={className}
    >
      <defs>
        {hatch("demolition", "#dc2626", 45)}
        {hatch("new", "#15803d", -45)}
        {hatch("gypsum", "#c084fc", 45)}
      </defs>
      <rect width={width} height={height} fill="#fff" />
      {imageSrc && <image href={imageSrc} width={width} height={height} />}
      {underlay.map((el) => (
        <g key={el.id}>{draw(el, true)}</g>
      ))}
      {elements.map((el) => (
        <g key={el.id}>{draw(el)}</g>
      ))}
      {hit && (
        <rect
          x={Math.min(...hitPts.map((p) => p.x)) - 12 * u}
          y={Math.min(...hitPts.map((p) => p.y)) - 12 * u}
          width={Math.max(...hitPts.map((p) => p.x)) - Math.min(...hitPts.map((p) => p.x)) + 24 * u}
          height={Math.max(...hitPts.map((p) => p.y)) - Math.min(...hitPts.map((p) => p.y)) + 24 * u}
          fill="#facc15" fillOpacity={0.25} stroke="#ca8a04" strokeWidth={3 * u}
        />
      )}
    </svg>
  );
});

export default CadSheet;
