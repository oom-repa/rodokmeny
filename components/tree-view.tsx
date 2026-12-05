"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Interaktivní zobrazení SVG stromu: tažení = posun, kolečko / tlačítka = zoom, klik na kartu = volby.

export function TreeView({
  svg,
  width,
  height,
  names,
  kind,
  generations,
}: {
  svg: string;
  width: number;
  height: number;
  names: Record<string, string>;
  kind: string;
  generations: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const apply = () => {
    const { x, y, k } = view.current;
    if (inner.current) inner.current.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  };

  const fit = () => {
    const el = box.current!;
    const k = Math.min(el.clientWidth / width, el.clientHeight / height, 1.2);
    view.current = { k, x: (el.clientWidth - width * k) / 2, y: (el.clientHeight - height * k) / 2 };
    apply();
  };

  const zoom = (factor: number, cx: number, cy: number) => {
    const v = view.current;
    const k = Math.min(4, Math.max(0.1, v.k * factor));
    view.current = { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    apply();
  };

  useEffect(() => {
    fit();
    const el = box.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg]);

  return (
    <div className="relative">
      <div
        ref={box}
        data-testid="tree"
        className="h-[70vh] cursor-grab touch-none overflow-hidden rounded-xl border border-stone-300 bg-[#f6f0e1] select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
          view.current.x += dx;
          view.current.y += dy;
          d.x = e.clientX;
          d.y = e.clientY;
          apply();
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d?.moved) return;
          // Klik bez tažení: karta pod kurzorem (pointer capture mění target, proto elementFromPoint).
          const card = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-id]");
          setSelected(card?.getAttribute("data-id") ?? null);
        }}
      >
        <div
          ref={inner}
          style={{ width, height, transformOrigin: "0 0" }}
          className="[&_.card]:cursor-pointer [&_.card:hover_rect:first-child]:stroke-amber-700"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>

      <div className="absolute top-3 right-3 flex gap-1">
        <button className="btn" onClick={() => zoom(1.25, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} aria-label="Přiblížit">
          +
        </button>
        <button className="btn" onClick={() => zoom(0.8, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} aria-label="Oddálit">
          −
        </button>
        <button className="btn" onClick={fit}>
          Celý strom
        </button>
      </div>

      {selected && (
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 shadow-lg" data-testid="card-menu">
          <span className="font-serif text-lg font-semibold">{names[selected]}</span>
          <Link href={`/osoby/${selected}`} className="btn-primary">
            Otevřít detail
          </Link>
          <Link href={`/strom?osoba=${selected}&typ=${kind}&gen=${generations}`} className="btn">
            Strom od této osoby
          </Link>
          <button className="text-stone-400" onClick={() => setSelected(null)} aria-label="Zavřít">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
