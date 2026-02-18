import { useRef, useEffect, useCallback, useState } from 'react';
import type { StrokeData } from '../types';
import { normalizeCoord, denormalizeCoord, floodFill } from '../utils/canvas';
import { useGameStore } from '../store/gameStore';

interface CanvasProps {
  isDrawer: boolean;
  send: (event: string, data: Record<string, unknown>) => void;
  remoteStrokes: StrokeData[];
  canvasSnapshot: string | null;
}

const ASPECT_RATIO = 0.75;
const BATCH_INTERVAL_MS = 50;
const ERASER_MULTIPLIER = 2;
const CANVAS_BG = '#FFFFFF';

export default function Canvas({ isDrawer, send, remoteStrokes, canvasSnapshot }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const isDrawing = useRef(false);
  const currentPoints = useRef<{ x: number; y: number }[]>([]);
  const batchTimer = useRef<ReturnType<typeof setInterval>>();
  const localStrokes = useRef<StrokeData[]>([]);
  const fullStrokePoints = useRef<{ x: number; y: number }[]>([]);
  const lastRenderedRemote = useRef(0);

  const tool = useGameStore((s) => s.tool);
  const color = useGameStore((s) => s.brushColor);
  const size = useGameStore((s) => s.brushSize);
  const undoTrigger = useGameStore((s) => s.undoTrigger);
  const clearTrigger = useGameStore((s) => s.clearTrigger);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        setCanvasSize({ width: w, height: w * ASPECT_RATIO });
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!canvasSnapshot) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      localStrokes.current = [];
      lastRenderedRemote.current = remoteStrokes.length;
    };
    img.src = canvasSnapshot;
  }, [canvasSnapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    for (let i = lastRenderedRemote.current; i < remoteStrokes.length; i++) {
      drawStroke(ctx, remoteStrokes[i], canvas.width, canvas.height);
    }
    lastRenderedRemote.current = remoteStrokes.length;
  }, [remoteStrokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const drawAll = () => {
      for (const stroke of localStrokes.current) drawStroke(ctx, stroke, canvas.width, canvas.height);
      for (const stroke of remoteStrokes) drawStroke(ctx, stroke, canvas.width, canvas.height);
      lastRenderedRemote.current = remoteStrokes.length;
    };
    if (canvasSnapshot) {
      const img = new Image();
      img.onload = () => { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); drawAll(); };
      img.src = canvasSnapshot;
    } else {
      drawAll();
    }
  }, [canvasSize]);

  useEffect(() => {
    if (remoteStrokes.length === 0 && !canvasSnapshot) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = CANVAS_BG;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      localStrokes.current = [];
      lastRenderedRemote.current = 0;
    }
  }, [remoteStrokes, canvasSnapshot]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  // Handle local undo for drawer
  const undoTriggerRef = useRef(undoTrigger);
  useEffect(() => {
    if (undoTrigger === undoTriggerRef.current) return;
    undoTriggerRef.current = undoTrigger;
    if (!isDrawer) return;
    if (localStrokes.current.length === 0) return;
    localStrokes.current.pop();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (canvasSnapshot) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const stroke of localStrokes.current) drawStroke(ctx, stroke, canvas.width, canvas.height);
        for (const stroke of remoteStrokes) drawStroke(ctx, stroke, canvas.width, canvas.height);
      };
      img.src = canvasSnapshot;
    } else {
      for (const stroke of localStrokes.current) drawStroke(ctx, stroke, canvas.width, canvas.height);
      for (const stroke of remoteStrokes) drawStroke(ctx, stroke, canvas.width, canvas.height);
    }
  }, [undoTrigger]);

  // Handle local clear for drawer
  const clearTriggerRef = useRef(clearTrigger);
  useEffect(() => {
    if (clearTrigger === clearTriggerRef.current) return;
    clearTriggerRef.current = clearTrigger;
    if (!isDrawer) return;
    localStrokes.current = [];
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = CANVAS_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [clearTrigger]);

  function drawStroke(ctx: CanvasRenderingContext2D, stroke: StrokeData, w: number, h: number) {
    if (stroke.points.length === 0) return;
    ctx.beginPath();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const first = denormalizeCoord(stroke.points[0].x, stroke.points[0].y, w, h);
    ctx.moveTo(first.x, first.y);
    if (stroke.points.length === 1) {
      ctx.arc(first.x, first.y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fillStyle = stroke.color;
      ctx.fill();
      return;
    }
    for (let i = 1; i < stroke.points.length; i++) {
      const pt = denormalizeCoord(stroke.points[i].x, stroke.points[i].y, w, h);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  function getCanvasPos(e: React.PointerEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function getStrokeColor() { return tool === 'eraser' ? CANVAS_BG : color; }
  function getStrokeSize() { return tool === 'eraser' ? size * ERASER_MULTIPLIER : size; }

  function flushBatch() {
    if (currentPoints.current.length === 0) return;
    send('draw_stroke', { points: [...currentPoints.current], color: getStrokeColor(), size: getStrokeSize() });
    currentPoints.current = [currentPoints.current[currentPoints.current.length - 1]];
  }

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!isDrawer) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (tool === 'fill') {
      const pos = getCanvasPos(e);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const scaleX = canvas.width / canvas.getBoundingClientRect().width;
      const scaleY = canvas.height / canvas.getBoundingClientRect().height;
      floodFill(ctx, pos.x * scaleX, pos.y * scaleY, color);
      send('canvas_snapshot', { image: canvas.toDataURL('image/png') });
      return;
    }
    isDrawing.current = true;
    const pos = getCanvasPos(e);
    const rect = canvas.getBoundingClientRect();
    const norm = normalizeCoord(pos.x, pos.y, rect.width, rect.height);
    currentPoints.current = [norm];
    fullStrokePoints.current = [norm];
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      const actual = denormalizeCoord(norm.x, norm.y, canvas.width, canvas.height);
      ctx.arc(actual.x, actual.y, getStrokeSize() / 2, 0, Math.PI * 2);
      ctx.fillStyle = getStrokeColor();
      ctx.fill();
    }
    batchTimer.current = setInterval(flushBatch, BATCH_INTERVAL_MS);
    (e.target as Element).setPointerCapture(e.pointerId);
  }, [isDrawer, tool, color, size, send]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDrawer || !isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pos = getCanvasPos(e);
    const rect = canvas.getBoundingClientRect();
    const norm = normalizeCoord(pos.x, pos.y, rect.width, rect.height);
    currentPoints.current.push(norm);
    fullStrokePoints.current.push(norm);
    const ctx = canvas.getContext('2d');
    if (ctx && currentPoints.current.length >= 2) {
      const pts = currentPoints.current;
      const prev = denormalizeCoord(pts[pts.length - 2].x, pts[pts.length - 2].y, canvas.width, canvas.height);
      const curr = denormalizeCoord(norm.x, norm.y, canvas.width, canvas.height);
      ctx.beginPath();
      ctx.strokeStyle = getStrokeColor();
      ctx.lineWidth = getStrokeSize();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
  }, [isDrawer, tool, color, size]);

  const handlePointerUp = useCallback(() => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    clearInterval(batchTimer.current);
    flushBatch();
    if (fullStrokePoints.current.length > 0) {
      localStrokes.current.push({ points: [...fullStrokePoints.current], color: getStrokeColor(), size: getStrokeSize() });
    }
    currentPoints.current = [];
    fullStrokePoints.current = [];
  }, [tool, color, size]);

  const cursorClass = isDrawer
    ? tool === 'fill' ? 'cursor-cell' : tool === 'eraser' ? 'cursor-pointer' : 'cursor-crosshair'
    : 'cursor-default';

  return (
    <div ref={containerRef} className="w-full" style={{ touchAction: 'none' }}>
      <canvas ref={canvasRef} width={canvasSize.width} height={canvasSize.height}
        role="img" aria-label={isDrawer ? 'Drawing canvas — draw here' : 'Drawing canvas — watch the drawing'}
        className={`w-full rounded-xl border-2 transition-colors ${cursorClass}`}
        style={{
          aspectRatio: '4/3', background: CANVAS_BG,
          borderColor: isDrawer ? 'rgba(60,174,163,0.5)' : 'rgba(32,99,155,0.3)',
          boxShadow: isDrawer ? '0 0 16px rgba(60,174,163,0.12)' : 'none',
        }}
        onPointerDown={handlePointerDown} onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp}
      />
    </div>
  );
}
