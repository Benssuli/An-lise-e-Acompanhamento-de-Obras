"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const COLORS = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899", "#a16207", "#111827", "#9ca3af", "#ffffff"];
const W = 1000;
const H = 1300;
type Tool = "brush" | "fill" | "eraser";

// Desenho de contorno simples (casa, sol, árvore, nuvem, flores) para colorir
function drawTemplate(ctx: CanvasRenderingContext2D, name: string) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  if (name === "branco") return;
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const path = (fn: () => void) => {
    ctx.beginPath();
    fn();
    ctx.stroke();
  };
  path(() => ctx.arc(820, 180, 90, 0, Math.PI * 2)); // sol
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    path(() => {
      ctx.moveTo(820 + Math.cos(a) * 115, 180 + Math.sin(a) * 115);
      ctx.lineTo(820 + Math.cos(a) * 160, 180 + Math.sin(a) * 160);
    });
  }
  path(() => { // nuvem
    ctx.moveTo(160, 290);
    ctx.bezierCurveTo(90, 290, 90, 205, 165, 205);
    ctx.bezierCurveTo(170, 140, 265, 130, 290, 180);
    ctx.bezierCurveTo(320, 135, 410, 150, 400, 215);
    ctx.bezierCurveTo(460, 220, 460, 290, 400, 290);
    ctx.closePath();
  });
  path(() => ctx.rect(250, 650, 420, 420)); // casa
  path(() => { // telhado
    ctx.moveTo(210, 650);
    ctx.lineTo(460, 420);
    ctx.lineTo(710, 650);
    ctx.closePath();
  });
  path(() => ctx.rect(410, 850, 110, 220)); // porta
  path(() => ctx.rect(290, 720, 90, 90)); // janela
  path(() => ctx.rect(540, 720, 90, 90));
  path(() => { // chão
    ctx.moveTo(0, 1070);
    ctx.lineTo(W, 1070);
  });
  path(() => ctx.rect(800, 800, 50, 270)); // tronco
  path(() => ctx.arc(825, 720, 120, 0, Math.PI * 2)); // copa
  for (const x of [120, 200, 900]) { // flores
    path(() => {
      ctx.moveTo(x, 1070);
      ctx.lineTo(x, 1160);
    });
    path(() => ctx.arc(x, 1180, 22, 0, Math.PI * 2));
  }
}

function hexToRgba(hex: string): [number, number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

// Balde de tinta: preenchimento por varredura com tolerância (respeita os contornos escuros)
function floodFill(ctx: CanvasRenderingContext2D, x0: number, y0: number, color: string) {
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const idx = (x: number, y: number) => (y * W + x) * 4;
  const start = idx(x0, y0);
  const target = [d[start], d[start + 1], d[start + 2]];
  const fill = hexToRgba(color);
  if (target[0] === fill[0] && target[1] === fill[1] && target[2] === fill[2]) return;
  const tol = 48;
  const match = (i: number) =>
    Math.abs(d[i] - target[0]) <= tol && Math.abs(d[i + 1] - target[1]) <= tol && Math.abs(d[i + 2] - target[2]) <= tol;
  const stack: [number, number][] = [[x0, y0]];
  const seen = new Uint8Array(W * H);
  while (stack.length) {
    const [x, y] = stack.pop()!;
    let xl = x;
    while (xl >= 0 && !seen[y * W + xl] && match(idx(xl, y))) xl--;
    xl++;
    let up = false;
    let down = false;
    for (let xi = xl; xi < W && !seen[y * W + xi] && match(idx(xi, y)); xi++) {
      const i = idx(xi, y);
      d[i] = fill[0];
      d[i + 1] = fill[1];
      d[i + 2] = fill[2];
      d[i + 3] = 255;
      seen[y * W + xi] = 1;
      if (y > 0) {
        const m = !seen[(y - 1) * W + xi] && match(idx(xi, y - 1));
        if (m && !up) stack.push([xi, y - 1]);
        up = m;
      }
      if (y < H - 1) {
        const m = !seen[(y + 1) * W + xi] && match(idx(xi, y + 1));
        if (m && !down) stack.push([xi, y + 1]);
        down = m;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function ColoringCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(24);
  const [tool, setTool] = useState<Tool>("fill");
  const [template, setTemplate] = useState("casa");
  const history = useRef<ImageData[]>([]);
  const drawing = useRef<{ x: number; y: number } | null>(null);

  const ctx = () => canvasRef.current?.getContext("2d", { willReadFrequently: true }) ?? null;

  const reset = useCallback((name: string) => {
    const c = ctx();
    if (!c) return;
    drawTemplate(c, name);
    history.current = [];
  }, []);

  useEffect(() => {
    reset(template);
  }, [template, reset]);

  const snapshot = () => {
    const c = ctx();
    if (!c) return;
    history.current.push(c.getImageData(0, 0, W, H));
    if (history.current.length > 20) history.current.shift();
  };

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(W - 1, Math.floor(((e.clientX - rect.left) / rect.width) * W))),
      y: Math.max(0, Math.min(H - 1, Math.floor(((e.clientY - rect.top) / rect.height) * H))),
    };
  };

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ctx();
    if (!c) return;
    const p = point(e);
    snapshot();
    if (tool === "fill") {
      floodFill(c, p.x, p.y, color);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = p;
    onMove(e);
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ctx();
    if (!c || !drawing.current) return;
    const p = point(e);
    c.strokeStyle = tool === "eraser" ? "#ffffff" : color;
    c.lineWidth = size;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(drawing.current.x, drawing.current.y);
    c.lineTo(p.x, p.y);
    c.stroke();
    drawing.current = p;
  }

  function undo() {
    const c = ctx();
    const last = history.current.pop();
    if (c && last) c.putImageData(last, 0, 0);
  }

  function save() {
    const url = canvasRef.current?.toDataURL("image/png");
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = "meu-desenho.png";
    a.click();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => (drawing.current = null)}
        onPointerCancel={() => (drawing.current = null)}
        className="w-full touch-none rounded-2xl border border-gray-300 bg-white shadow-sm"
        aria-label="Área de desenho"
      />
      <div className="card h-fit space-y-4">
        <div>
          <p className="label">Ferramenta</p>
          <div className="flex gap-2">
            {(
              [
                ["fill", "🪣 Balde"],
                ["brush", "🖌️ Pincel"],
                ["eraser", "🧽 Borracha"],
              ] as const
            ).map(([t, label]) => (
              <button key={t} onClick={() => setTool(t)} className={`rounded-full border px-3 py-1 text-sm ${tool === t ? "border-brand bg-brand text-white" : "border-gray-300"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label">Cores</p>
          <div className="grid grid-cols-6 gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                aria-label={`Cor ${c}`}
                onClick={() => setColor(c)}
                className={`h-9 w-9 rounded-full border-2 ${color === c ? "border-gray-900 ring-2 ring-offset-2" : "border-gray-200"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="size">Espessura do pincel</label>
          <input id="size" type="range" min={4} max={80} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full" />
        </div>
        <div>
          <label className="label" htmlFor="template">Desenho</label>
          <select id="template" className="input" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="casa">Casinha no campo</option>
            <option value="branco">Página em branco</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={undo}>Desfazer</button>
          <button className="btn-secondary" onClick={() => reset(template)}>Recomeçar</button>
          <button className="btn-primary" onClick={save}>Salvar imagem</button>
        </div>
      </div>
    </div>
  );
}
