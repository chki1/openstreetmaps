"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

// Гар утасны доод самбар (bottom sheet): гурван зогсоол — хураасан / хагас / бүтэн.
// Бариулыг чирж эсвэл товшиж шилжүүлнэ. Чирэлтийн хурдыг харгалзан хамгийн ойрын зогсоолд тогтоно.

export type Detent = "peek" | "half" | "full";

const ORDER: Detent[] = ["peek", "half", "full"];
const FLICK_VELOCITY = 0.55; // px/ms
const TAP_SLOP = 6; // px

type Sizes = { panel: number; shell: number; peek: number };

type Gesture = {
  pointerId: number;
  startY: number;
  startOffset: number;
  lastY: number;
  lastT: number;
  velocity: number;
  moved: boolean;
};

export type SheetRefs = {
  /** Самбар (aside) өөрөө. */
  panelRef: RefObject<HTMLElement | null>;
  /** Хураасан үед харагдах толгой хэсэг (гарчиг + хайлт). */
  headRef: RefObject<HTMLDivElement | null>;
  /** Самбар ба газрын зургийг агуулах хүрээ. */
  shellRef: RefObject<HTMLDivElement | null>;
};

/**
 * Ref-үүдийг дуудагч компонент үүсгэж дамжуулна (React Compiler-ийн дүрмээр hook-оос буцаах
 * объектод ref байвал render-ийн үеэр уншиж буй мэт тооцогдоно).
 */
export function useSheet(compact: boolean, initialDetent: Detent, refs: SheetRefs) {
  const { panelRef, headRef, shellRef } = refs;

  const [detent, setDetent] = useState<Detent>(initialDetent);
  const [sizes, setSizes] = useState<Sizes>({ panel: 0, shell: 0, peek: 136 });
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!compact) return;
    const panel = panelRef.current;
    const head = headRef.current;
    const shell = shellRef.current;
    if (!panel || !head || !shell) return;
    // ResizeObserver нь ажиглаж эхлэхэд нэг удаа шууд дуудагдана.
    const ro = new ResizeObserver(() => {
      setSizes({ panel: panel.offsetHeight, shell: shell.offsetHeight, peek: head.offsetTop + head.offsetHeight });
    });
    ro.observe(panel);
    ro.observe(head);
    ro.observe(shell);
    return () => ro.disconnect();
  }, [compact, panelRef, headRef, shellRef]);

  /** Тухайн зогсоолд самбарын харагдах өндөр (px). */
  function visibleFor(d: Detent): number {
    if (d === "full") return sizes.panel;
    if (d === "half") return Math.min(sizes.panel, Math.max(sizes.peek + 180, Math.round(sizes.shell * 0.5)));
    return sizes.peek;
  }

  function offsetFor(d: Detent): number {
    return Math.max(0, sizes.panel - visibleFor(d));
  }

  const measured = compact && sizes.panel > 0;
  const currentOffset = drag ?? offsetFor(detent);
  const occlusion = measured ? Math.max(0, sizes.panel - currentOffset) : compact ? sizes.peek : 0;

  const style: CSSProperties | undefined = measured ? { transform: `translate3d(0, ${currentOffset}px, 0)` } : undefined;

  function nearest(offset: number): Detent {
    let best: Detent = "peek";
    let bestDist = Infinity;
    for (const d of ORDER) {
      const dist = Math.abs(offsetFor(d) - offset);
      if (dist < bestDist) {
        best = d;
        bestDist = dist;
      }
    }
    return best;
  }

  /** Доош (хураах чиглэл): одоогийн байрлалаас доош байх хамгийн ойрын зогсоол. */
  function below(offset: number): Detent {
    const candidates = ORDER.filter((d) => offsetFor(d) > offset + 1);
    if (candidates.length === 0) return "peek";
    return candidates.reduce((a, b) => (offsetFor(a) < offsetFor(b) ? a : b));
  }

  function above(offset: number): Detent {
    const candidates = ORDER.filter((d) => offsetFor(d) < offset - 1);
    if (candidates.length === 0) return "full";
    return candidates.reduce((a, b) => (offsetFor(a) > offsetFor(b) ? a : b));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (!measured || (e.pointerType === "mouse" && e.button !== 0)) return;
    gesture.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startOffset: offsetFor(detent),
      lastY: e.clientY,
      lastT: e.timeStamp,
      velocity: 0,
      moved: false,
    };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dy = e.clientY - g.startY;
    if (!g.moved) {
      if (Math.abs(dy) < TAP_SLOP) return;
      g.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const dt = Math.max(1, e.timeStamp - g.lastT);
    g.velocity = (e.clientY - g.lastY) / dt;
    g.lastY = e.clientY;
    g.lastT = e.timeStamp;
    setDrag(Math.min(offsetFor("peek"), Math.max(0, g.startOffset + dy)));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLElement>) {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.pointerId !== e.pointerId || !g.moved) return;
    suppressClick.current = true;
    const offset = Math.min(offsetFor("peek"), Math.max(0, g.startOffset + (e.clientY - g.startY)));
    const target = g.velocity > FLICK_VELOCITY ? below(offset) : g.velocity < -FLICK_VELOCITY ? above(offset) : nearest(offset);
    setDrag(null);
    setDetent(target);
  }

  function onPointerCancel() {
    gesture.current = null;
    setDrag(null);
  }

  /** Бариулыг товшиход: хураасан → хагас → бүтэн → хураасан. Чирэлтийн дараах click-ийг үл тооно. */
  function onHandleClick() {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    setDetent((d) => (d === "peek" ? "half" : d === "half" ? "full" : "peek"));
  }

  return {
    detent,
    setDetent,
    style,
    dragging: drag !== null,
    /** Самбарын одоо харагдаж буй өндөр: газрын зургийн товч, мэдэгдлийг үүнээс дээш байрлуулна. */
    occlusion,
    visibleFor,
    dragHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
    onHandleClick,
  };
}

export type SheetApi = ReturnType<typeof useSheet>;
