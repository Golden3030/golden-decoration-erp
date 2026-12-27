"use client";

// ورقة الديكور التفاعلية: زووم، سحب القطع، ترتيبها أمام/خلف، وخط أبعاد
import React, { useEffect, useRef, useState } from "react";
import { decorFrame, readDims, readParts, type Part } from "@/lib/sheetDecor";
import type { CadElement } from "@/lib/cadTypes";
import { active, button } from "./panelStyles";

interface Props {
  pages: { title: string; svg: string }[];
  unit?: CadElement;
  onData: (id: string, data: Record<string, string>) => void;
}

type P = { x: number; y: number };
const FULL = { x: 0, y: 0, w: 420, h: 297 };
const OFFSET = 12; // موضع الرسم داخل الورقة (مم)

export default function DecorViewer({ pages, unit, onData }: Props) {
  const [page, setPage] = useState(0);
  const [view, setView] = useState(FULL);
  const [selected, setSelected] = useState<number | null>(null);
  const [measure, setMeasure] = useState(false);
  const [first, setFirst] = useState<P | null>(null);
  const [cursor, setCursor] = useState<P | null>(null);
  const [move, setMove] = useState<{ start: P; dx: number; dy: number } | null>(null);
  const pan = useRef<P | null>(null);
  const host = useRef<HTMLDivElement>(null);

  const index = Math.min(page, pages.length - 1);
  const onDrawing = index === 0 && Boolean(unit);
  const isTv = unit && unit.data?.type !== "molding";
  const parts = unit && isTv ? readParts(unit) : [];
  const dims = unit ? readDims(unit) : [];
  const f = unit ? decorFrame(unit) : { ox: 0, oy: 0, k: 1 };

  useEffect(() => {
    setPage(0); setSelected(null); setFirst(null); setMeasure(false); setView(FULL);
  }, [unit?.id]);

  const point = (clientX: number, clientY: number): P | null => {
    const svg = host.current?.querySelector("svg");
    const m = svg?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const zoom = (factor: number, at?: P) =>
    setView((v) => {
      const w = Math.min(420, Math.max(40, v.w / factor)), k = w / v.w;
      const c = at || { x: v.x + v.w / 2, y: v.y + v.h / 2 };
      return w >= 420 ? FULL : { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k };
    });

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, point(e.clientX, e.clientY) || undefined);
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [pages.length]);

  // التقاط أركان القطع ثم محاذاة أفقية/رأسية
  const snap = (p: P): P => {
    let q = { x: p.x - OFFSET, y: p.y - OFFSET };
    for (const part of parts) {
      for (const x of [part.x, part.x + part.w]) for (const y of [part.y, part.y + part.h]) {
        const corner = { x: f.ox + x * f.k, y: f.oy - y * f.k };
        if (Math.hypot(corner.x - q.x, corner.y - q.y) < 2) return corner;
      }
    }
    if (first) {
      if (Math.abs(q.x - first.x) < Math.abs(q.y - first.y) * 0.15) q = { x: first.x, y: q.y };
      if (Math.abs(q.y - first.y) < Math.abs(q.x - first.x) * 0.15) q = { x: q.x, y: first.y };
    }
    return q;
  };

  const save = (next: Part[]) => unit && onData(unit.id, { parts: JSON.stringify(next) });
  const order = (toFront: boolean) => {
    if (selected === null || !parts[selected]) return;
    const rest = parts.filter((_, i) => i !== selected);
    save(toFront ? [...rest, parts[selected]] : [parts[selected], ...rest]);
    setSelected(toFront ? rest.length : 0);
  };

  const down = (e: React.PointerEvent) => {
    const p = point(e.clientX, e.clientY);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (measure && onDrawing && unit) {
      const q = snap(p);
      if (!first) { setFirst(q); setCursor(q); return; }
      onData(unit.id, { dims: JSON.stringify([...dims, [first.x, first.y, q.x, q.y]]) });
      setFirst(null);
      return;
    }
    if (onDrawing && isTv) {
      const cm = { x: (p.x - OFFSET - f.ox) / f.k, y: (f.oy - (p.y - OFFSET)) / f.k };
      // القطعة الأمامية أولاً (آخر القائمة)
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        if (cm.x >= q.x && cm.x <= q.x + q.w && cm.y >= q.y && cm.y <= q.y + q.h) {
          setSelected(i);
          setMove({ start: p, dx: 0, dy: 0 });
          return;
        }
      }
      setSelected(null);
    }
    pan.current = { x: e.clientX, y: e.clientY };
  };

  const drag = (e: React.PointerEvent) => {
    const p = point(e.clientX, e.clientY);
    if (!p) return;
    if (first) setCursor(snap(p));
    if (move) setMove({ ...move, dx: p.x - move.start.x, dy: p.y - move.start.y });
    else if (pan.current) {
      const from = point(pan.current.x, pan.current.y);
      pan.current = { x: e.clientX, y: e.clientY };
      if (from) setView((v) => ({ ...v, x: v.x - (p.x - from.x), y: v.y - (p.y - from.y) }));
    }
  };

  const up = () => {
    pan.current = null;
    if (!move || selected === null) return;
    const dx = Math.round(move.dx / f.k), dy = Math.round(-move.dy / f.k);
    setMove(null);
    if (dx || dy) save(parts.map((q, i) => (i === selected ? { ...q, x: q.x + dx, y: q.y + dy } : q)));
  };

  if (!pages.length) {
    return <div className="bg-white text-gray-500 rounded-xl aspect-[420/297] flex items-center justify-center text-sm">ورقة بيضاء: أضف مكتبة تلفزيون أو بانوهات من القائمة.</div>;
  }

  let overlay = "";
  if (onDrawing && selected !== null && parts[selected]) {
    const q = parts[selected];
    overlay += `<rect x="${OFFSET + f.ox + q.x * f.k + (move?.dx || 0)}" y="${OFFSET + f.oy - (q.y + q.h) * f.k + (move?.dy || 0)}" width="${q.w * f.k}" height="${q.h * f.k}" fill="#facc15" fill-opacity="0.25" stroke="#ca8a04" stroke-width="0.8"/>`;
  }
  if (first && cursor) overlay += `<line x1="${first.x + OFFSET}" y1="${first.y + OFFSET}" x2="${cursor.x + OFFSET}" y2="${cursor.y + OFFSET}" stroke="#2563eb" stroke-width="0.6"/>`;
  const svg = pages[index].svg
    .replace('viewBox="0 0 420 297"', `viewBox="${view.x} ${view.y} ${view.w} ${view.h}"`)
    .replace(/<\/svg>$/, `${overlay}</svg>`);

  return (
    <div className="lg:sticky lg:top-2 space-y-2">
      <div className="flex flex-wrap gap-1.5 items-center">
        {pages.map((x, i) => <button key={x.title} type="button" className={i === index ? active : button} onClick={() => { setPage(i); setView(FULL); }}>{x.title}</button>)}
        <span className="w-px h-6 bg-[#243556]" />
        <button type="button" className={button} title="تكبير" onClick={() => zoom(1.3)}>+</button>
        <button type="button" className={button} title="تصغير" onClick={() => zoom(1 / 1.3)}>−</button>
        <button type="button" className={button} onClick={() => setView(FULL)}>كامل</button>
        {onDrawing && (
          <button type="button" className={measure ? active : button} onClick={() => { setMeasure(!measure); setFirst(null); }}>📏 خط أبعاد</button>
        )}
        {onDrawing && dims.length > 0 && unit && (
          <button type="button" className={button} onClick={() => onData(unit.id, { dims: JSON.stringify(dims.slice(0, -1)) })}>↶ حذف آخر بعد</button>
        )}
        {onDrawing && selected !== null && parts[selected] && (
          <>
            <span className="text-[11px] text-[#D4AF37]">{parts[selected].name}:</span>
            <button type="button" className={button} onClick={() => order(true)}>للأمام</button>
            <button type="button" className={button} onClick={() => order(false)}>للخلف</button>
            <button type="button" className={button} onClick={() => { save(parts.filter((_, i) => i !== selected)); setSelected(null); }}>حذف</button>
          </>
        )}
      </div>
      <div
        ref={host}
        className={`bg-white rounded-xl overflow-hidden select-none [&>svg]:block [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[82vh] ${measure ? "cursor-crosshair" : "cursor-grab"}`}
        style={{ touchAction: "none" }}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={up}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {onDrawing && <p className="text-[10px] text-gray-400">العجلة للتكبير، اسحب الفراغ للتحريك{isTv ? "، واسحب القطعة لنقلها ثم «للأمام / للخلف»" : ""}.</p>}
    </div>
  );
}
