/**
 * The Sandbox (REQUIREMENTS §8): every gadget, free placement, Go and Stop.
 * Drag a gadget from the tray onto the scene, drag it around, tap it to
 * rotate, flip or remove it. Go runs the machine; Stop puts everything back.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WORLD, type Gadget, type Layout, type Placement } from '@timmy/shared';
import { FRAME_BODIES, SAMPLE_MACHINE, buildScene, gadgetBody, type Content } from '@timmy/content';
import { Run, TICK_HZ, angleOfStep, type BodySpec } from '@timmy/sim';
import { SpriteCache, bodyRadius, drawBackdrop, drawGadget, drawGroundShadow, type DrawItem } from '../render/renderer.ts';
import { drawAmbient, makeAmbient, type Ambient } from '../render/backdrop.ts';
import { Fx, type FxBody } from '../render/fx.ts';
import { toScreen, toWorld, type View } from '../render/view.ts';
import { GadgetIcon } from '../ui/GadgetIcon.tsx';
import {
  ClearIcon,
  RotateDeviceIcon,
  FlipIcon,
  PlayIcon,
  RotateLeftIcon,
  RotateRightIcon,
  StopIcon,
  TrashIcon,
  UndoIcon,
} from '../ui/icons.tsx';
import { bodyBounds, hitBody } from './geometry.ts';
import { loadLayout, saveLayout } from './storage.ts';

/** Tray height: roomy on tablets, compact on phones in landscape. */
const trayHeight = (h: number) => (h < 500 ? 92 : 132);
/** Extra reach around thin gadgets so small fingers can grab them. */
const FINGER_SLOP = 0.25;
const MAX_STEPS_PER_FRAME = 4;
const UNDO_DEPTH = 30;

type Drag =
  | { kind: 'new'; gadget: string; x: number; y: number; overTray: boolean }
  | { kind: 'move'; index: number; dx: number; dy: number; x: number; y: number; overTray: boolean; moved: boolean };

export type SandboxHooks = {
  go(): void;
  stop(): void;
  /** Advance the running machine by `ticks` fixed ticks and redraw. */
  step(ticks: number): void;
  layout(): Layout;
  select(index: number | null): void;
};

declare global {
  interface Window {
    __sandbox?: SandboxHooks;
  }
}

function computeView(w: number, h: number, dpr: number): View {
  const areaH = h - trayHeight(h);
  const scale = Math.min((w - 24) / WORLD.width, (areaH - 16) / (WORLD.height + 0.9));
  return {
    scale,
    originX: (w - WORLD.width * scale) / 2,
    originY: areaH - 0.75 * scale,
    dpr,
  };
}

function insideWorld(body: BodySpec, x: number, y: number, angle: number): boolean {
  const b = bodyBounds(body, { x, y }, angle);
  return b.minX >= -0.05 && b.maxX <= WORLD.width + 0.05 && b.minY >= -0.05 && b.maxY <= WORLD.height + 0.05;
}

export function Sandbox({ content, captureMode }: { content: Content; captureMode: boolean }) {
  const [layout, setLayoutState] = useState<Layout>(() => loadLayout() ?? SAMPLE_MACHINE);
  const [history, setHistory] = useState<Layout[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = useCallback((d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  }, []);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backdropRef = useRef<HTMLCanvasElement | null>(null);
  const ambientRef = useRef<Ambient | null>(null);
  const fxRef = useRef(new Fx());
  const spritesRef = useRef(new SpriteCache());
  /** Ticks run since Go, so captures get a moving clock too. */
  const ticksRef = useRef(0);
  const runRef = useRef<Run | null>(null);
  const accRef = useRef(0);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const view = useMemo(() => computeView(size.w, size.h, dpr), [size, dpr]);

  const bodies = useMemo(
    () => layout.placements.map((p) => gadgetBody(content.gadget(p.gadget), p.x, p.y, p.angleStep, p.flipped)),
    [layout, content],
  );

  // Latest state for the draw loop, which runs outside React.
  const live = useRef({ layout, bodies, selected, drag, running, view });
  live.current = { layout, bodies, selected, drag, running, view };

  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const setLayout = useCallback((next: Layout) => {
    const prev = layoutRef.current;
    layoutRef.current = next;
    setHistory((h) => [...h.slice(-UNDO_DEPTH + 1), prev]);
    setLayoutState(next);
    saveLayout(next);
  }, []);

  const updatePlacement = useCallback(
    (index: number, change: Partial<Placement>) => {
      const placements = layout.placements.map((p, i) => (i === index ? { ...p, ...change } : p));
      setLayout({ ...layout, placements });
    },
    [layout, setLayout],
  );

  // ---- drawing -------------------------------------------------------------

  /** Where every placed gadget is now, for the effects layer. */
  const fxBodies = useCallback((): FxBody[] => {
    const { layout, bodies } = live.current;
    const run = runRef.current;
    return layout.placements.map((p, i) => {
      const gadget = content.gadget(p.gadget);
      const body = bodies[i]!;
      const st = run && live.current.running ? run.bodyState(FRAME_BODIES + i) : p;
      return {
        x: st.x,
        y: st.y,
        dynamic: gadget.body !== 'fixed',
        radius: bodyRadius(body),
        round: body.colliders.length === 1 && body.colliders[0]!.shape.type === 'ball',
        color: gadget.look.parts[0]?.color ?? 'red',
      };
    });
  }, [content]);

  const stepRun = useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    run.step();
    ticksRef.current++;
    fxRef.current.observe(fxBodies());
  }, [fxBodies]);

  const draw = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d')!;
      const { layout, bodies, selected, drag, running, view } = live.current;
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (backdropRef.current) ctx.drawImage(backdropRef.current, 0, 0, canvas.width / view.dpr, canvas.height / view.dpr);
      if (ambientRef.current) drawAmbient(ctx, ambientRef.current, time);
      const fx = fxRef.current;
      const fb = fxBodies();
      fx.drawUnder(ctx, view, fb);
      const run = runRef.current;
      const items: DrawItem[] = [];
      layout.placements.forEach((p, i) => {
        const gadget = content.gadget(p.gadget);
        const body = bodies[i]!;
        if (running && run) {
          const s = run.bodyState(FRAME_BODIES + i);
          items.push({ gadget, body, pose: { x: s.x, y: s.y, angle: s.angle }, deform: fx.deform(i) });
          return;
        }
        if (drag?.kind === 'move' && drag.index === i) {
          const angle = angleOfStep(p.angleStep);
          items.push({
            gadget,
            body,
            pose: { x: drag.x, y: drag.y, angle },
            ghost: true,
            invalid: drag.overTray || !insideWorld(body, drag.x, drag.y, angle),
          });
          return;
        }
        items.push({ gadget, body, pose: { x: p.x, y: p.y, angle: angleOfStep(p.angleStep) }, selected: selected === i, deform: fx.deform(i) });
      });
      if (drag?.kind === 'new') {
        const gadget = content.gadget(drag.gadget);
        const body = gadgetBody(gadget, drag.x, drag.y, 0, false);
        items.push({ gadget, body, pose: { x: drag.x, y: drag.y, angle: 0 }, ghost: true, invalid: drag.overTray || !insideWorld(body, drag.x, drag.y, 0) });
      }
      // Fixed gadgets behind moving ones.
      items.sort((a, b) => (a.gadget.body === b.gadget.body ? 0 : a.gadget.body === 'fixed' ? -1 : 1));
      fb.forEach((b, i) => {
        if (b.dynamic && !(drag?.kind === 'move' && drag.index === i)) drawGroundShadow(ctx, view, b.x, b.y, b.radius);
      });
      for (const item of items) drawGadget(ctx, view, item, time, spritesRef.current);
      fx.drawOver(ctx, view);
    },
    [content, fxBodies],
  );

  // Resize: canvas backing store and backdrop.
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    const back = document.createElement('canvas');
    back.width = canvas.width;
    back.height = canvas.height;
    const bctx = back.getContext('2d')!;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackdrop(bctx, size.w, size.h, view);
    backdropRef.current = back;
    ambientRef.current = makeAmbient(size.w, view);
    draw(0);
  }, [size, dpr, view, draw]);

  // The fixed-tick loop: real time decides how many ticks to run, never what they do.
  useEffect(() => {
    if (captureMode) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const run = runRef.current;
      if (live.current.running && run) {
        accRef.current += dt * TICK_HZ;
        let n = 0;
        while (accRef.current >= 1 && n < MAX_STEPS_PER_FRAME) {
          stepRun();
          accRef.current -= 1;
          n++;
        }
        if (n === MAX_STEPS_PER_FRAME) accRef.current = 0;
      } else {
        fxRef.current.update(dt);
      }
      draw(now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [captureMode, draw, stepRun]);

  // ---- Go and Stop -----------------------------------------------------------

  const go = useCallback(() => {
    runRef.current?.free();
    runRef.current = new Run(buildScene(live.current.layout, content), live.current.layout.seed);
    accRef.current = 0;
    ticksRef.current = 0;
    fxRef.current.reset();
    fxRef.current.observe(fxBodies());
    setSelected(null);
    setDrag(null);
    setRunning(true);
    live.current.running = true;
  }, [content, fxBodies]);

  const stop = useCallback(() => {
    runRef.current?.free();
    runRef.current = null;
    fxRef.current.reset();
    setRunning(false);
    live.current.running = false;
  }, []);

  useEffect(() => () => runRef.current?.free(), []);

  useEffect(() => {
    if (!captureMode) return;
    window.__sandbox = {
      go,
      stop,
      step(ticks) {
        for (let i = 0; i < ticks; i++) stepRun();
        draw(ticksRef.current / TICK_HZ);
      },
      layout: () => live.current.layout,
      select: (i) => setSelected(i),
    };
  }, [captureMode, go, stop, draw, stepRun]);

  useEffect(() => {
    if (captureMode) draw(ticksRef.current / TICK_HZ);
  }, [captureMode, draw, layout, selected, drag, running]);

  // ---- pointer input -----------------------------------------------------------

  const worldAt = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const rect = canvasRef.current!.getBoundingClientRect();
      return toWorld(view, e.clientX - rect.left, e.clientY - rect.top);
    },
    [view],
  );
  const overTray = useCallback((e: { clientY: number }) => e.clientY > size.h - trayHeight(size.h), [size.h]);

  const onCanvasDown = (e: React.PointerEvent) => {
    if (running) return;
    const w = worldAt(e);
    for (let i = layout.placements.length - 1; i >= 0; i--) {
      const p = layout.placements[i]!;
      if (hitBody(bodies[i]!, p, angleOfStep(p.angleStep), w, FINGER_SLOP)) {
        setSelected(i);
        setDrag({ kind: 'move', index: i, dx: w.x - p.x, dy: w.y - p.y, x: p.x, y: p.y, overTray: false, moved: false });
        return;
      }
    }
    setSelected(null);
  };

  const startNew = (gadget: Gadget, e: React.PointerEvent) => {
    if (running) return;
    e.preventDefault();
    const w = worldAt(e);
    setSelected(null);
    setDrag({ kind: 'new', gadget: gadget.id, x: w.x, y: w.y + 0.6, overTray: true });
  };

  // Latest values for the window-level drag listeners.
  const dropRef = useRef({ layout, bodies });
  dropRef.current = { layout, bodies };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const w = worldAt(e);
      if (d.kind === 'new') {
        setDrag({ ...d, x: w.x, y: w.y + 0.6, overTray: overTray(e) });
        return;
      }
      const x = w.x - d.dx, y = w.y - d.dy;
      const moved = d.moved || Math.hypot(x - d.x, y - d.y) > 0.05;
      setDrag({ ...d, x, y, overTray: overTray(e), moved });
    };
    const onUp = () => {
      const d = dragRef.current;
      setDrag(null);
      if (!d) return;
      const { layout, bodies } = dropRef.current;
      if (d.kind === 'new') {
        const gadget = content.gadget(d.gadget);
        if (!d.overTray && insideWorld(gadgetBody(gadget, d.x, d.y, 0, false), d.x, d.y, 0)) {
          const placement: Placement = { gadget: d.gadget, x: round(d.x), y: round(d.y), angleStep: 0, flipped: false };
          setLayout({ ...layout, placements: [...layout.placements, placement] });
          setSelected(layout.placements.length);
          if (!captureMode) fxRef.current.place(layout.placements.length, placement.x, placement.y, bodyRadius(gadgetBody(gadget, 0, 0, 0, false)));
        }
      } else if (d.moved) {
        const p = layout.placements[d.index]!;
        if (d.overTray) {
          setLayout({ ...layout, placements: layout.placements.filter((_, i) => i !== d.index) });
          setSelected(null);
        } else if (insideWorld(bodies[d.index]!, d.x, d.y, angleOfStep(p.angleStep))) {
          const placements = layout.placements.map((q, i) => (i === d.index ? { ...q, x: round(d.x), y: round(d.y) } : q));
          setLayout({ ...layout, placements });
          if (!captureMode) fxRef.current.place(d.index, round(d.x), round(d.y), bodyRadius(bodies[d.index]!));
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, worldAt, overTray, setDrag, setLayout, content, captureMode]);

  // ---- selection toolbar ----------------------------------------------------------

  const sel = selected !== null && !running && !drag ? layout.placements[selected] : undefined;
  let toolbar: { left: number; top: number } | null = null;
  if (sel && selected !== null) {
    const b = bodyBounds(bodies[selected]!, sel, angleOfStep(sel.angleStep));
    const top = toScreen(view, (b.minX + b.maxX) / 2, b.maxY);
    toolbar = { left: clamp(top.x, 150, size.w - 150), top: Math.max(56, top.y - 96) };
  }

  const tryChange = (index: number, change: Partial<Placement>) => {
    const p = { ...layout.placements[index]!, ...change };
    const body = gadgetBody(content.gadget(p.gadget), p.x, p.y, p.angleStep, p.flipped);
    if (insideWorld(body, p.x, p.y, angleOfStep(p.angleStep))) updatePlacement(index, change);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev || running) return;
    setHistory(history.slice(0, -1));
    setLayoutState(prev);
    saveLayout(prev);
    setSelected(null);
  };

  return (
    <div className={`sandbox${running ? ' is-running' : ''}`}>
      <canvas ref={canvasRef} className="scene" onPointerDown={onCanvasDown} />

      {size.h > size.w && (
        <div className="rotate-hint" aria-label="Vrid skärmen">
          <RotateDeviceIcon />
          <div className="rotate-title">VRID SKÄRMEN</div>
        </div>
      )}

      <div className="corner corner-left">
        <button className="round small art btn-undo" aria-label="Ångra" onClick={undo} disabled={running || history.length === 0}>
          <UndoIcon />
        </button>
        <button
          className="round small art btn-clear"
          aria-label="Töm"
          onClick={() => {
            setLayout({ ...layout, placements: [] });
            setSelected(null);
          }}
          disabled={running || layout.placements.length === 0}
        >
          <ClearIcon />
        </button>
      </div>

      <div className="corner corner-right">
        {running ? (
          <button className="round big stop art" aria-label="Stopp" onClick={stop}>
            <StopIcon />
          </button>
        ) : (
          <button className="round big go art" aria-label="Kör" onClick={go}>
            <PlayIcon />
          </button>
        )}
      </div>

      {toolbar && selected !== null && sel && (
        <div className="toolbar" style={{ left: toolbar.left, top: toolbar.top }}>
          <button className="round small art btn-rotate-left" aria-label="Vrid vänster" onClick={() => tryChange(selected, { angleStep: sel.angleStep + 1 })}>
            <RotateLeftIcon />
          </button>
          <button className="round small art btn-rotate-right" aria-label="Vrid höger" onClick={() => tryChange(selected, { angleStep: sel.angleStep - 1 })}>
            <RotateRightIcon />
          </button>
          <button className="round small art btn-flip" aria-label="Spegla" onClick={() => tryChange(selected, { flipped: !sel.flipped })}>
            <FlipIcon />
          </button>
          <button
            className="round small danger art btn-trash"
            aria-label="Ta bort"
            onClick={() => {
              setLayout({ ...layout, placements: layout.placements.filter((_, i) => i !== selected) });
              setSelected(null);
            }}
          >
            <TrashIcon />
          </button>
        </div>
      )}

      <div className={`tray${drag?.overTray && drag.kind === 'move' ? ' is-drop' : ''}`} style={{ height: trayHeight(size.h) }}>
        {drag?.overTray && drag.kind === 'move' && (
          <div className="drop-hint" style={{ width: trayHeight(size.h) * 0.8, height: trayHeight(size.h) }}>
            <TrashIcon />
          </div>
        )}
        {content.gadgets.map((g) => (
          <button key={g.id} className="tray-item" onPointerDown={(e) => startNew(g, e)} disabled={running} data-gadget={g.id}>
            <GadgetIcon gadget={g} size={size.h < 500 ? 50 : 76} />
            <span className="label">{g.meta.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
