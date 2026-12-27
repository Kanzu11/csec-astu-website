// CSEC ASTU — Procedural 3D Architectural Studio & Workstation Scene
//
// Real-time Three.js desk PC inside a dark architectural engineering studio:
// - Matte mineral-plaster back and side walls, concrete floor, baseboard trim,
//   instanced vertical acoustic oak slats, and recessed window frames with
//   Venetian blind slats casting directional light across the room.
// - Machined brushed-aluminium 60% mechanical keyboard with sculpted ANSI
//   row profiles, switch housings, stems, backlight seep, plugged USB-C cable,
//   and 14 pre-baked macro keyword caps that lift and press in sequence.
// - Dual-mode engineering workstation monitor displaying real club photographs
//   and crisp verified telemetry, glass PC tower with spinning blurred fans,
//   ergonomic mouse, braided cables, ceramic mug with subtle steam, notebook,
//   and two physical polaroid prints that swap per chapter and open on click.
//
// Performance guarantees:
// - Opaque WebGL canvas (alpha: false) — no full-screen DOM alpha compositing.
// - Fast ImageData procedural textures + pre-baked macro keycap cache — zero
//   mid-scroll 512x512 canvas draws or GPU texture uploads.
// - Shadow map dirty check — refreshes only on initial frame or when the key
//   light actually moves between rooms.
// - Unified timeline — accepts pre-smoothed (pos, vel) directly from Home.tsx
//   so DOM typography and 3D camera stay 100% locked together.
// - Pauses cleanly when hidden via setActive(false) without losing WebGL state.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface SceneHandle {
  setProgress: (pos: number, velocity?: number) => void;
  setActive: (active: boolean) => void;
  pressHero: (letterIndex: number) => void;
  pressLetter: (letter: string) => void;
  setSpotlight: (visible: boolean) => void;
  skipIntro: () => void;
  dispose: () => void;
}

export interface SceneOptions {
  photos: Array<{ src: string; caption: string }>;
  chapterPhoto: number[];
  chapterPhotoB: number[];
  spotlightVisible: boolean;
  roomPlates?: string[];
  textures: { oak: string; fabric: string; abs: string };
  boot: boolean;
  onReady: () => void;
  onPhoto: (index: number) => void;
  onPaused: () => void;
}

const WORDS = ["CSEC", "ETCPC", "BUILD", "EVENTS", "ASTU"];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const smoother = (t: number) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const bump = (t: number) => Math.sin(clamp(t) * Math.PI);

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Fast ImageData monochrome grain texture (replaces 26k+ fillRect calls). */
function noiseTexture(size = 256, seed = 517, minV = 100, spread = 56): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rand = rng(seed);
  for (let i = 0; i < data.length; i += 4) {
    const v = minV + ((rand() * spread) | 0);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Fast ImageData brushed aluminium streak texture. */
function brushedTexture(
  baseHex: [number, number, number],
  streakDelta: number,
  size = 256,
  seed = 991,
  colorSpace: THREE.ColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rand = rng(seed);
  const colBias = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    colBias[x] = (rand() - 0.5) * streakDelta;
  }
  for (let y = 0; y < size; y++) {
    const rowOff = y * size * 4;
    for (let x = 0; x < size; x++) {
      const i = rowOff + x * 4;
      const d = (colBias[x] ?? 0) + (rand() - 0.5) * (streakDelta * 0.35);
      data[i] = clamp(baseHex[0] + d, 0, 255);
      data[i + 1] = clamp(baseHex[1] + d, 0, 255);
      data[i + 2] = clamp(baseHex[2] + d, 0, 255);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = colorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Architectural matte mineral-plaster wall texture via ImageData. */
function plasterTexture(size = 256, seed = 313): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rand = rng(seed);
  for (let y = 0; y < size; y++) {
    const waveY = Math.sin((y / size) * Math.PI * 6) * 4;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const wave = waveY + Math.cos((x / size) * Math.PI * 4 + y * 0.04) * 3;
      const g = (rand() - 0.5) * 14;
      data[i] = clamp(32 + wave + g, 12, 65);
      data[i + 1] = clamp(36 + wave + g, 14, 70);
      data[i + 2] = clamp(42 + wave + g, 18, 78);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Applies fast PBT speckle directly to an existing canvas context via ImageData. */
function applyGrain(ctx: CanvasRenderingContext2D, size: number, seed: number, strength = 10) {
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  const rand = rng(seed);
  for (let i = 0; i < data.length; i += 4) {
    const d = (rand() - 0.5) * strength;
    data[i] = clamp(data[i]! + d, 0, 255);
    data[i + 1] = clamp(data[i + 1]! + d, 0, 255);
    data[i + 2] = clamp(data[i + 2]! + d, 0, 255);
  }
  ctx.putImageData(img, 0, 0);
}

function perforatedTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 1024, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#41484f");
    grad.addColorStop(0.5, "#2b3036");
    grad.addColorStop(1, "#1c2026");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    const brush = rng(733);
    for (let i = 0; i < 420; i++) {
      const x = brush() * w;
      ctx.strokeStyle = brush() > 0.5 ? "rgba(220,230,238,0.08)" : "rgba(0,0,0,0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, brush() * h * 0.25);
      ctx.lineTo(x, h * (0.7 + brush() * 0.3));
      ctx.stroke();
    }
    for (let y = 150; y < h - 90; y += 14) {
      for (let x = 34; x < w - 30; x += 14) {
        ctx.fillStyle = "rgba(0,0,0,0.62)";
        ctx.beginPath();
        ctx.arc(x + ((y / 14) % 2) * 7, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "rgba(61,255,122,0.88)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(74, 74, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(220,228,220,0.72)";
    ctx.font = "700 24px 'JetBrains Mono', monospace";
    ctx.fillText("USB-C   USB   AUDIO", 140, 84);
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(150, 34, 74, 20);
    ctx.fillRect(248, 34, 74, 20);
    ctx.fillRect(346, 34, 74, 20);
    ctx.fillStyle = "rgba(220,228,220,0.45)";
    ctx.font = "900 32px Archivo, sans-serif";
    ctx.fillText("CSEC", 36, h - 38);
  });
}

function moboTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 640, (ctx, w, h) => {
    const rand = rng(4242);
    ctx.fillStyle = "#0e1318";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      ctx.strokeStyle = rand() > 0.2 ? "rgba(70,115,108,0.42)" : "rgba(61,255,122,0.34)";
      ctx.lineWidth = 1.6;
      let x = rand() * w;
      let y = rand() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 3; s++) {
        if (rand() > 0.5) x += (rand() - 0.5) * 180;
        else y += (rand() - 0.5) * 180;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const x = rand() * (w - 70);
      const y = rand() * (h - 50);
      ctx.fillStyle = "#182028";
      ctx.fillRect(x, y, 28 + rand() * 52, 18 + rand() * 34);
      ctx.strokeStyle = "rgba(160,180,170,0.28)";
      ctx.strokeRect(x, y, 28 + rand() * 52, 18 + rand() * 34);
    }
  });
}

function braidTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#17191c";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 7;
    for (let i = -h; i < w + h; i += 16) {
      ctx.strokeStyle = "rgba(210,220,210,0.16)";
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.moveTo(i + h, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 2);
  return tex;
}

function keycapGeometry(detailed = false): THREE.BufferGeometry {
  const per: Array<[number, number]> = [];
  const corner = detailed ? 0.135 : 0.11;
  const seg = detailed ? 8 : 4;
  const centers: Array<[number, number, number]> = [
    [0.5 - corner, 0.5 - corner, 0],
    [-(0.5 - corner), 0.5 - corner, Math.PI / 2],
    [-(0.5 - corner), -(0.5 - corner), Math.PI],
    [0.5 - corner, -(0.5 - corner), Math.PI * 1.5],
  ];
  for (const [cx, cz, a0] of centers) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      per.push([cx + Math.cos(a) * corner, cz + Math.sin(a) * corner]);
    }
  }
  const rings: Array<[number, number]> = detailed
    ? [
        [-0.055, 0.87],
        [-0.025, 0.985],
        [0, 1],
        [0.16, 0.986],
        [0.34, 0.946],
        [0.5, 0.886],
        [0.61, 0.826],
        [0.68, 0.776],
        [0.705, 0.72],
        [0.675, 0.6],
        [0.635, 0.42],
      ]
    : [
        [-0.03, 0.85],
        [0, 0.99],
        [0.2, 0.965],
        [0.42, 0.9],
        [0.6, 0.835],
        [0.69, 0.795],
        [0.65, 0.58],
      ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  rings.forEach(([y, s]) => {
    for (const [px, pz] of per) {
      positions.push(px * s, y, pz * s);
      uvs.push(0.5 + px * s * 0.98, 0.5 - pz * s * 0.98);
    }
  });
  const n = per.length;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      const c = (r + 1) * n + i;
      const d = (r + 1) * n + ((i + 1) % n);
      indices.push(a, c, b, b, c, d);
    }
  }
  const centerIndex = positions.length / 3;
  positions.push(0, detailed ? 0.605 : 0.6, 0);
  uvs.push(0.5, 0.5);
  const last = (rings.length - 1) * n;
  for (let i = 0; i < n; i++) {
    indices.push(last + i, centerIndex, last + ((i + 1) % n));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface KeyDef {
  label: string;
  w: number;
  sub?: string;
  green?: boolean;
}
const K = (label: string, w = 1, sub?: string): KeyDef => ({ label, w, sub });
const LAYOUT: KeyDef[][] = [
  [K("ESC"), K("1", 1, "!"), K("2", 1, "@"), K("3", 1, "#"), K("4", 1, "$"), K("5", 1, "%"), K("6", 1, "^"), K("7", 1, "&"), K("8", 1, "*"), K("9", 1, "("), K("0", 1, ")"), K("-", 1, "_"), K("=", 1, "+"), { label: "⌫", w: 2 }],
  [{ label: "TAB", w: 1.5 }, K("Q"), K("W"), K("E"), K("R"), K("T"), K("Y"), K("U"), K("I"), K("O"), K("P"), K("[", 1, "{"), K("]", 1, "}"), { label: "\\", w: 1.5, sub: "|" }],
  [{ label: "CAPS", w: 1.75 }, K("A"), K("S"), K("D"), K("F"), K("G"), K("H"), K("J"), K("K"), K("L"), K(";", 1, ":"), K("'", 1, '"'), { label: "ENTER", w: 2.25, green: true }],
  [{ label: "SHIFT", w: 2.25 }, K("Z"), K("X"), K("C"), K("V"), K("B"), K("N"), K("M"), K(",", 1, "<"), K(".", 1, ">"), K("/", 1, "?"), { label: "SHIFT", w: 2.75 }],
  [{ label: "CTRL", w: 1.25 }, { label: "WIN", w: 1.25 }, { label: "ALT", w: 1.25 }, { label: "CSEC", w: 6.25 }, { label: "ALT", w: 1.25 }, { label: "FN", w: 1.25 }, { label: "MENU", w: 1.25 }, { label: "CTRL", w: 1.25 }],
];
const ROW_PROFILE = [
  { tilt: 0.12, h: 1.1, y: 0.014 },
  { tilt: 0.08, h: 1.04, y: 0.007 },
  { tilt: 0.03, h: 0.97, y: 0 },
  { tilt: -0.02, h: 0.99, y: 0.002 },
  { tilt: -0.06, h: 0.93, y: -0.004 },
];
const ATLAS_COLS = 8;
const ATLAS_ROWS = 10;

function drawCapFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  label: string,
  sub: string | undefined,
  green: boolean,
  width = 1,
) {
  const grad = ctx.createLinearGradient(x, y, x, y + size);
  if (green) {
    grad.addColorStop(0, "#4ce388");
    grad.addColorStop(0.55, "#22b85b");
    grad.addColorStop(1, "#147d3d");
  } else {
    grad.addColorStop(0, "#3f464e");
    grad.addColorStop(0.5, "#2c3138");
    grad.addColorStop(1, "#1d2127");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, size, size);

  const skirt = ctx.createLinearGradient(x, y, x, y + size);
  skirt.addColorStop(0, "rgba(255,255,255,0.10)");
  skirt.addColorStop(0.16, "rgba(255,255,255,0)");
  skirt.addColorStop(0.82, "rgba(0,0,0,0)");
  skirt.addColorStop(1, "rgba(0,0,0,0.44)");
  ctx.fillStyle = skirt;
  ctx.fillRect(x, y, size, size);

  const walls = ctx.createLinearGradient(x, 0, x + size, 0);
  walls.addColorStop(0, "rgba(0,0,0,0.52)");
  walls.addColorStop(0.08, "rgba(0,0,0,0.18)");
  walls.addColorStop(0.18, "rgba(0,0,0,0)");
  walls.addColorStop(0.82, "rgba(0,0,0,0)");
  walls.addColorStop(0.92, "rgba(0,0,0,0.18)");
  walls.addColorStop(1, "rgba(0,0,0,0.52)");
  ctx.fillStyle = walls;
  ctx.fillRect(x, y, size, size);

  ctx.fillStyle = green ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.19)";
  ctx.fillRect(x + size * 0.045, y + size * 0.04, size * 0.91, Math.max(1.2, size * 0.013));
  ctx.strokeStyle = green ? "rgba(4,40,18,0.45)" : "rgba(0,0,0,0.5)";
  ctx.lineWidth = Math.max(2, size * 0.03);
  ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth);

  const inset = size * 0.09;
  const dish = ctx.createRadialGradient(
    x + size / 2, y + size * 0.44, size * 0.08,
    x + size / 2, y + size / 2, size * 0.62,
  );
  dish.addColorStop(0, green ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.13)");
  dish.addColorStop(0.75, "rgba(255,255,255,0)");
  dish.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.fillStyle = dish;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, size - inset * 2, size - inset * 2, size * 0.13);
  ctx.fill();
  ctx.strokeStyle = green ? "rgba(4,40,18,0.4)" : "rgba(255,255,255,0.12)";
  ctx.lineWidth = Math.max(1.4, size * 0.012);
  ctx.stroke();

  ctx.textBaseline = "middle";
  const legend = (text: string, lx: number, ly: number, align: CanvasTextAlign = "center") => {
    ctx.save();
    ctx.translate(x + size / 2, 0);
    ctx.scale(1 / width, 1);
    ctx.translate(-(x + size / 2), 0);
    ctx.textAlign = align;
    ctx.fillStyle = green ? "rgba(4,40,18,0.45)" : "rgba(0,0,0,0.58)";
    ctx.fillText(text, lx, ly - size * 0.01);
    ctx.fillStyle = green ? "#042611" : "#f4f8f2";
    ctx.fillText(text, lx, ly);
    ctx.restore();
  };

  if (label.length === 1) {
    ctx.font = `700 ${size * 0.46}px Archivo, sans-serif`;
    legend(label, x + size / 2, y + size * (sub ? 0.62 : 0.46));
    if (sub) {
      ctx.font = `500 ${size * 0.23}px Archivo, sans-serif`;
      ctx.globalAlpha = 0.82;
      legend(sub, x + size / 2, y + size * 0.27);
      ctx.globalAlpha = 1;
    }
    if (label === "F" || label === "J") {
      ctx.fillStyle = "rgba(244,248,242,0.75)";
      ctx.beginPath();
      ctx.roundRect(x + size * 0.36, y + size * 0.78, size * 0.28, size * 0.045, size * 0.02);
      ctx.fill();
    }
  } else if (label === "CSEC") {
    ctx.font = `900 ${size * 0.3}px Archivo, sans-serif`;
    ctx.globalAlpha = 0.5;
    legend(label, x + size / 2, y + size * 0.52);
    ctx.globalAlpha = 1;
  } else if (label === "ENTER" || label === "ESC") {
    ctx.font = `700 ${label.length > 4 ? size * 0.2 : size * 0.22}px 'JetBrains Mono', monospace`;
    legend(label, x + size / 2, y + size * 0.5);
  } else {
    ctx.font = `700 ${size * 0.185}px 'JetBrains Mono', monospace`;
    legend(label, x + size * (0.5 - 0.38 * width), y + size * 0.7, "left");
    if (label === "CAPS") {
      ctx.fillStyle = "#3dff7a";
      ctx.beginPath();
      ctx.arc(x + size * (0.5 + 0.34 / width), y + size * 0.3, size * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function buildKwCapTexturePair(label: string, green: boolean): {
  tex: THREE.CanvasTexture;
  bumpTex: THREE.CanvasTexture;
} {
  const size = 256; // crisp at macro distance, 4x faster GPU memory than 512x512 x 14
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;
  drawCapFace(ctx, 0, 0, size, label, undefined, green, green ? 1.8 : 1);
  applyGrain(ctx, size, 811 + label.charCodeAt(0) * 37, 14);

  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, "rgba(255,255,255,0.14)");
  sheen.addColorStop(0.36, "rgba(255,255,255,0.02)");
  sheen.addColorStop(0.7, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(size * 0.09, size * 0.09, size * 0.82, size * 0.82, size * 0.12);
  ctx.fill();

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);
  applyGrain(bCtx, size, 1297 + label.charCodeAt(0) * 53, 24);
  bCtx.strokeStyle = "#a8a8a8";
  bCtx.lineWidth = size * 0.018;
  bCtx.beginPath();
  bCtx.roundRect(size * 0.085, size * 0.075, size * 0.83, size * 0.83, size * 0.12);
  bCtx.stroke();
  bCtx.save();
  bCtx.textAlign = "center";
  bCtx.textBaseline = "middle";
  if (label.length === 1) {
    bCtx.font = `700 ${size * 0.46}px Archivo, sans-serif`;
    bCtx.fillStyle = "#545454";
    bCtx.fillText(label, size / 2, size * 0.472);
    bCtx.fillStyle = "#b8b8b8";
    bCtx.fillText(label, size / 2, size * 0.46);
  } else {
    bCtx.translate(size / 2, 0);
    bCtx.scale(1 / 1.8, 1);
    bCtx.translate(-size / 2, 0);
    bCtx.font = `700 ${size * 0.2}px 'JetBrains Mono', monospace`;
    bCtx.fillStyle = "#545454";
    bCtx.fillText(label, size / 2, size * 0.51);
    bCtx.fillStyle = "#b8b8b8";
    bCtx.fillText(label, size / 2, size * 0.5);
  }
  bCtx.restore();

  const tex = new THREE.CanvasTexture(colorCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.colorSpace = THREE.NoColorSpace;
  bumpTex.anisotropy = 4;
  return { tex, bumpTex };
}

interface ScreenChapter {
  host: string;
  heading: string;
  rows: Array<[string, string]>;
  note: string;
}

const SCREEN_CHAPTERS: ScreenChapter[] = [
  {
    host: "csec-astu.org / overview",
    heading: "Club Profile",
    rows: [
      ["History", "12th year"],
      ["Active members", "140+"],
      ["Alumni trained", "500+"],
      ["Campus", "ASTU, Adama"],
    ],
    note: "Dept. of Computer Science & Engineering",
  },
  {
    host: "etcpc.astu.edu.et / 11th",
    heading: "Contest Record",
    rows: [
      ["National host", "ETCPC 11th"],
      ["Pathway", "ACPC -> ICPC"],
      ["First-to-solve", "J & K (P-Solvers)"],
      ["CTF podium", "3rd · 400k ETB"],
    ],
    note: "Ethiopia's ICPC qualification pathway",
  },
  {
    host: "colleges.astu.edu.et",
    heading: "Production Systems",
    rows: [
      ["University portal", "Live"],
      ["Tracks", "5 + Blockchain"],
      ["GitHub org", "CSEC-ASTU"],
      ["Stack", "Web · AI · Sec"],
    ],
    note: "Shipped software used across campus",
  },
  {
    host: "t.me/CSEC_ASTU / events",
    heading: "Events & Mentorship",
    rows: [
      ["Weekly talks", "Sunday Sessions"],
      ["Training", "Bootcamps"],
      ["Hackathons", "HackFest × Chapa"],
      ["Alumni", "500+ graduates"],
    ],
    note: "Peer-led continuity across four years",
  },
  {
    host: "csec-astu.org / partner",
    heading: "Industry Partnerships",
    rows: [
      ["Recruiting", "Internships & jobs"],
      ["Sponsorship", "ETCPC & CTFs"],
      ["Sessions", "Guest tech talks"],
      ["Contact", "astu.csec@astu.edu.et"],
    ],
    note: "Direct access to ASTU engineering talent",
  },
];

interface RoomRig {
  bg: string;
  fog: string;
  key: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  env: number;
  accent: number;
  windowGlow: string;
  windowOpacity: number;
  shaftX: number;
  shaftRot: number;
  shaftOp: number;
}

// 5 distinct architectural studio lighting moods — zero AI wallpaper mismatch.
const ROOMS: RoomRig[] = [
  {
    // 0: CSEC — Warm Adama Morning Sun
    bg: "#0e1115",
    fog: "#10141a",
    key: "#ffd9ad",
    keyIntensity: 3.3,
    keyPos: [-7.5, 6.2, 4.8],
    hemiSky: "#d8e0ea",
    hemiGround: "#2e241b",
    hemiIntensity: 0.65,
    rimColor: "#9cc0e8",
    rimIntensity: 1.05,
    exposure: 1.12,
    env: 0.68,
    accent: 0.72,
    windowGlow: "#ffe6c4",
    windowOpacity: 0.42,
    shaftX: -3.2,
    shaftRot: 0.5,
    shaftOp: 0.14,
  },
  {
    // 1: ETCPC — Crisp Contest Daylight (from right)
    bg: "#0c1118",
    fog: "#0d131c",
    key: "#dcebff",
    keyIntensity: 3.25,
    keyPos: [7.6, 6.8, 3.8],
    hemiSky: "#dce8ff",
    hemiGround: "#202732",
    hemiIntensity: 0.6,
    rimColor: "#cbd9f0",
    rimIntensity: 0.95,
    exposure: 1.08,
    env: 0.64,
    accent: 0.85,
    windowGlow: "#e0eeff",
    windowOpacity: 0.46,
    shaftX: 3.2,
    shaftRot: -0.48,
    shaftOp: 0.11,
  },
  {
    // 2: BUILD — Overhead Engineering Lab
    bg: "#0b1015",
    fog: "#0c1218",
    key: "#d6eaff",
    keyIntensity: 3.35,
    keyPos: [4.2, 8.6, 3.0],
    hemiSky: "#cfe3f8",
    hemiGround: "#1f2830",
    hemiIntensity: 0.62,
    rimColor: "#7dd3fc",
    rimIntensity: 1.1,
    exposure: 1.1,
    env: 0.68,
    accent: 0.95,
    windowGlow: "#cde6ff",
    windowOpacity: 0.34,
    shaftX: 2.6,
    shaftRot: -0.34,
    shaftOp: 0.09,
  },
  {
    // 3: EVENTS — Golden-Hour Sunset Amber
    bg: "#0c0d16",
    fog: "#12101e",
    key: "#ff9c50",
    keyIntensity: 3.1,
    keyPos: [-7.8, 3.6, 4.2],
    hemiSky: "#4c639e",
    hemiGround: "#281c14",
    hemiIntensity: 0.56,
    rimColor: "#6384cc",
    rimIntensity: 1.15,
    exposure: 1.08,
    env: 0.54,
    accent: 1.18,
    windowGlow: "#ffae66",
    windowOpacity: 0.54,
    shaftX: -3.4,
    shaftRot: 0.62,
    shaftOp: 0.22,
  },
  {
    // 4: ASTU + ENTER — Moody Night Studio Spotlight
    bg: "#080b10",
    fog: "#090d13",
    key: "#fff0db",
    keyIntensity: 3.45,
    keyPos: [3.2, 7.6, 5.2],
    hemiSky: "#a8b8cf",
    hemiGround: "#181d22",
    hemiIntensity: 0.48,
    rimColor: "#4ade80",
    rimIntensity: 0.92,
    exposure: 1.08,
    env: 0.56,
    accent: 1.08,
    windowGlow: "#bcd4f5",
    windowOpacity: 0.16,
    shaftX: 2.2,
    shaftRot: -0.32,
    shaftOp: 0.06,
  },
];

const CAM_POS: Array<[number, number, number]> = [
  [-1.7, 2.08, 9.4],
  [-3.35, 1.98, 7.3],
  [3.65, 3.1, 7.2],
  [1.45, 6.1, 5.45],
  [-4.85, 1.68, 6.65],
  [2.25, 2.85, 10.6],
];
const CAM_LOOK: Array<[number, number, number]> = [
  [0.42, 1.3, -0.6],
  [0.32, 1.02, 0.25],
  [-0.42, 1.68, -0.82],
  [-0.22, 0.52, 0.85],
  [0.52, 1.34, -0.45],
  [-0.08, 1.48, -0.6],
];

const MACRO_POS: Array<[number, number, number]> = [
  [-1.75, 1.85, 4.35],
  [1.85, 2.15, 4.5],
  [0.95, 3.35, 3.9],
  [-2.45, 1.65, 4.3],
  [1.15, 2.0, 4.7],
];
const MACRO_LOOK: Array<[number, number, number]> = [
  [0.05, 0.62, 0.45],
  [-0.05, 0.66, 0.4],
  [0, -0.45, 0.55],
  [0.25, 0.62, 0.45],
  [0.2, 0.62, 0.45],
];

function catmull(points: Array<[number, number, number]>, t: number, out: THREE.Vector3) {
  const n = points.length - 1;
  const f = clamp(t, 0, n - 0.0001);
  const i = Math.floor(f);
  const u = f - i;
  const p0 = points[Math.max(0, i - 1)] ?? points[0]!;
  const p1 = points[i]!;
  const p2 = points[Math.min(n, i + 1)]!;
  const p3 = points[Math.min(n, i + 2)]!;
  for (let a = 0; a < 3; a++) {
    const v =
      0.5 *
      (2 * p1[a]! +
        (-p0[a]! + p2[a]!) * u +
        (2 * p0[a]! - 5 * p1[a]! + 4 * p2[a]! - p3[a]!) * u * u +
        (-p0[a]! + 3 * p1[a]! - 3 * p2[a]! + p3[a]!) * u * u * u);
    if (a === 0) out.x = v;
    else if (a === 1) out.y = v;
    else out.z = v;
  }
  return out;
}

export function createDesk(canvas: HTMLCanvasElement, opts: SceneOptions): SceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ROOMS[0]!.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const bgCol = new THREE.Color(ROOMS[0]!.bg);
  scene.background = bgCol;
  const fog = new THREE.Fog(new THREE.Color(ROOMS[0]!.fog), 12, 31);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = ROOMS[0]!.env;

  const hemi = new THREE.HemisphereLight(
    ROOMS[0]!.hemiSky,
    ROOMS[0]!.hemiGround,
    ROOMS[0]!.hemiIntensity,
  );
  scene.add(hemi);

  const key = new THREE.DirectionalLight(ROOMS[0]!.key, ROOMS[0]!.keyIntensity);
  key.position.set(...ROOMS[0]!.keyPos);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -6.5;
  key.shadow.camera.right = 6.5;
  key.shadow.camera.top = 6.2;
  key.shadow.camera.bottom = -3.8;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 28;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.024;
  key.shadow.radius = 4;
  key.target.position.set(0.2, 0.6, 0);
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(ROOMS[0]!.rimColor, ROOMS[0]!.rimIntensity);
  rim.position.set(4.5, 5.2, -6.8);
  scene.add(rim);

  const screenGlow = new THREE.PointLight("#e4f5ea", 4.6, 8.5, 1.8);
  screenGlow.position.set(-0.2, 2.2, 0.4);
  scene.add(screenGlow);

  const backlight = new THREE.PointLight("#3dff7a", 1.2, 4.2, 2);
  backlight.position.set(0, 0.72, 1.15);
  scene.add(backlight);

  // Fast material scans
  const scanLoader = new THREE.TextureLoader();
  const loadScan = (src: string, repeatX = 1, repeatY = 1) => {
    const tex = scanLoader.load(src, () => requestRender(60));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    return tex;
  };
  const oakScan = loadScan(opts.textures.oak, 3.1, 1.5);
  const fabricScan = loadScan(opts.textures.fabric, 7, 3);
  const absScan = loadScan(opts.textures.abs, 3, 3);

  const noise = noiseTexture(256, 517, 98, 62);
  const plasterTex = plasterTexture(256, 313);
  const brushColor = brushedTexture([88, 96, 106], 34, 256, 991, THREE.SRGBColorSpace);
  const darkBrushColor = brushedTexture([54, 60, 68], 28, 256, 773, THREE.SRGBColorSpace);
  const brushRough = brushedTexture([112, 112, 112], 58, 256, 557, THREE.NoColorSpace);

  const std = (params: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ envMapIntensity: 0.75, ...params });

  const graphite = std({
    color: "#a9b2ba",
    map: absScan,
    roughness: 0.5,
    metalness: 0.22,
    bumpMap: absScan,
    bumpScale: 0.65,
  });
  const blackPlastic = std({
    color: "#6e767e",
    map: absScan,
    roughness: 0.44,
    metalness: 0.1,
    bumpMap: absScan,
    bumpScale: 0.55,
  });
  const alu = new THREE.MeshPhysicalMaterial({
    map: brushColor,
    roughness: 0.36,
    roughnessMap: brushRough,
    metalness: 0.92,
    anisotropy: 0.85,
    clearcoat: 0.08,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.32,
  });
  const darkAlu = new THREE.MeshPhysicalMaterial({
    map: darkBrushColor,
    roughness: 0.44,
    roughnessMap: brushRough,
    metalness: 0.88,
    anisotropy: 0.7,
    clearcoat: 0.06,
    clearcoatRoughness: 0.45,
    envMapIntensity: 1.15,
  });

  const shadowed = <T extends THREE.Object3D>(obj: T, cast = true, receive = true): T => {
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = cast;
        o.receiveShadow = receive;
      }
    });
    return obj;
  };

  const rbox = (
    w: number,
    h: number,
    d: number,
    r: number,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
    m.position.set(x, y, z);
    return m;
  };

  // ---------- ARCHITECTURAL 3D STUDIO SHELL ----------
  const studio = new THREE.Group();
  scene.add(studio);

  const plasterMat = std({
    map: plasterTex,
    bumpMap: noise,
    bumpScale: 0.015,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.42,
  });

  // Concrete studio floor
  const floorMat = std({
    color: "#1a1f26",
    bumpMap: noise,
    bumpScale: 0.018,
    roughness: 0.82,
    metalness: 0.08,
    envMapIntensity: 0.4,
  });
  const studioFloor = new THREE.Mesh(new THREE.PlaneGeometry(42, 32), floorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.set(0, -2.68, 2.5);
  studioFloor.receiveShadow = true;
  studio.add(studioFloor);

  // Back wall
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(42, 18), plasterMat);
  backWall.position.set(0, 6.2, -4.35);
  backWall.receiveShadow = true;
  studio.add(backWall);

  // Side walls for full lateral tracking depth
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), plasterMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-11.8, 6.2, 4.2);
  studio.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), plasterMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(11.8, 6.2, 4.2);
  studio.add(rightWall);

  // Dark steel baseboard trim along the back wall
  const trimMat = std({ color: "#12151a", roughness: 0.62, metalness: 0.45 });
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(42, 0.34, 0.14), trimMat);
  baseboard.position.set(0, -2.51, -4.28);
  studio.add(baseboard);

  // Architectural vertical acoustic oak slat panel behind the left desk side
  const slatCount = 18;
  const slatGeo = new RoundedBoxGeometry(0.16, 10.6, 0.18, 2, 0.02);
  const slatMat = std({
    color: "#8e6540",
    map: oakScan,
    roughness: 0.66,
    metalness: 0,
    envMapIntensity: 0.55,
  });
  const slatBacking = new THREE.Mesh(
    new THREE.BoxGeometry(slatCount * 0.34 + 0.4, 10.7, 0.06),
    std({ color: "#0b0d10", roughness: 0.95 }),
  );
  slatBacking.position.set(-5.8, 2.65, -4.3);
  studio.add(slatBacking);

  const slats = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  const slatDummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    slatDummy.position.set(-5.8 + (i - (slatCount - 1) / 2) * 0.34, 2.65, -4.21);
    slatDummy.rotation.set(0, 0, 0);
    slatDummy.scale.set(1, 1, 1);
    slatDummy.updateMatrix();
    slats.setMatrixAt(i, slatDummy.matrix);
  }
  slats.instanceMatrix.needsUpdate = true;
  slats.castShadow = false;
  slats.receiveShadow = true;
  studio.add(slats);

  // Subtle architectural framed acoustic/glass panel on right back wall
  const rightFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 0.08), trimMat);
  rightFrame.position.set(4.6, 3.25, -4.3);
  studio.add(rightFrame);
  const rightBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.32, 3.32),
    std({
      color: "#141a22",
      roughness: 0.35,
      metalness: 0.18,
      envMapIntensity: 0.85,
    }),
  );
  rightBoard.position.set(4.6, 3.25, -4.25);
  studio.add(rightBoard);

  // Subtle wall LED linear accent strip along the top edge of the slat panel
  const wallLedMat = new THREE.MeshStandardMaterial({
    color: "#1d2620",
    emissive: "#ffe4be",
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  const wallLed = new THREE.Mesh(new THREE.BoxGeometry(slatCount * 0.34 + 0.3, 0.05, 0.08), wallLedMat);
  wallLed.position.set(-5.8, 7.92, -4.18);
  studio.add(wallLed);

  // Subtle recessed architectural window with Venetian blind slats on left side wall
  const windowGlowMat = new THREE.MeshBasicMaterial({
    color: ROOMS[0]!.windowGlow,
    transparent: true,
    opacity: ROOMS[0]!.windowOpacity,
  });
  const makeWindow = (x: number, rotY: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, 3.2, 0.8);
    wg.rotation.y = rotY;
    const backing = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 4.6), windowGlowMat);
    wg.add(backing);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 0.24), trimMat);
    frameTop.position.set(0, 2.35, 0.06);
    const frameBot = frameTop.clone();
    frameBot.position.y = -2.35;
    wg.add(frameTop, frameBot);
    for (let i = -3; i <= 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.07, 0.14), trimMat);
      slat.position.set(0, i * 0.62, 0.08);
      slat.rotation.x = 0.26;
      wg.add(slat);
    }
    return wg;
  };
  studio.add(makeWindow(-11.68, Math.PI / 2));
  studio.add(makeWindow(11.68, -Math.PI / 2));

  // ---------- DESK ----------
  const desk = new THREE.Group();
  scene.add(desk);
  const deskTop = rbox(
    17,
    0.3,
    8.6,
    0.05,
    std({
      map: oakScan,
      bumpMap: oakScan,
      bumpScale: 0.75,
      roughness: 0.45,
      metalness: 0,
      envMapIntensity: 0.75,
    }),
    0,
    -0.15,
    0.55,
  );
  desk.add(shadowed(deskTop, false, true));

  const edgeBand = rbox(17, 0.16, 0.06, 0.02, std({ color: "#7d5a34", roughness: 0.6 }), 0, -0.2, 4.86);
  desk.add(edgeBand);
  const bevelLine = rbox(
    17,
    0.035,
    0.09,
    0.015,
    std({ color: "#c99a5e", roughness: 0.36, envMapIntensity: 0.9 }),
    0,
    -0.012,
    4.82,
  );
  bevelLine.rotation.x = 0.5;
  desk.add(bevelLine);

  for (const [lx, lz] of [[-7.6, 3.9], [7.6, 3.9], [-7.6, -2.9], [7.6, -2.9]] as const) {
    desk.add(shadowed(rbox(0.24, 2.4, 0.24, 0.03, darkAlu, lx, -1.45, lz)));
  }

  // Woven desk mat with stitched border
  const matShape = new THREE.Shape();
  const mw = 8.1;
  const md = 3.35;
  const mr = 0.32;
  matShape.moveTo(-mw / 2 + mr, -md / 2);
  matShape.lineTo(mw / 2 - mr, -md / 2);
  matShape.quadraticCurveTo(mw / 2, -md / 2, mw / 2, -md / 2 + mr);
  matShape.lineTo(mw / 2, md / 2 - mr);
  matShape.quadraticCurveTo(mw / 2, md / 2, mw / 2 - mr, md / 2);
  matShape.lineTo(-mw / 2 + mr, md / 2);
  matShape.quadraticCurveTo(-mw / 2, md / 2, -mw / 2, md / 2 - mr);
  matShape.lineTo(-mw / 2, -md / 2 + mr);
  matShape.quadraticCurveTo(-mw / 2, -md / 2, -mw / 2 + mr, -md / 2);
  const matGeo = new THREE.ExtrudeGeometry(matShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  matGeo.rotateX(-Math.PI / 2);
  const deskMat = new THREE.Mesh(
    matGeo,
    std({
      color: new THREE.Color(1.22, 1.22, 1.28),
      map: fabricScan,
      roughness: 0.92,
      metalness: 0,
      bumpMap: fabricScan,
      bumpScale: 1.0,
      envMapIntensity: 0.44,
    }),
  );
  deskMat.position.set(0.25, 0.045, 1.22);
  desk.add(shadowed(deskMat, false, true));

  const stitchPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const sx = Math.cos(a);
    const sz = Math.sin(a);
    const px = Math.sign(sx) * Math.abs(sx) ** 0.32 * (mw / 2 - 0.16);
    const pz = Math.sign(sz) * Math.abs(sz) ** 0.32 * (md / 2 - 0.16);
    stitchPts.push(new THREE.Vector3(0.25 + px, 0.098, 1.22 + pz));
  }
  const stitch = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(stitchPts),
    new THREE.LineDashedMaterial({
      color: "#cfd8cc",
      dashSize: 0.09,
      gapSize: 0.06,
      transparent: true,
      opacity: 0.48,
    }),
  );
  stitch.computeLineDistances();
  desk.add(stitch);

  // Baked AO pools on desk
  const aoTex = canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const blob = (x: number, y: number, rx: number, ry: number, a: number) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.translate(-x, -y);
      ctx.fillStyle = g;
      ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
      ctx.restore();
    };
    blob(w * 0.47, h * 0.3, 300, 90, 0.56);
    blob(w * 0.5, h * 0.68, 330, 110, 0.52);
    blob(w * 0.8, h * 0.42, 130, 150, 0.58);
    blob(w * 0.72, h * 0.72, 90, 60, 0.52);
    blob(w * 0.2, h * 0.5, 110, 90, 0.44);
    blob(w * 0.255, h * 0.4, 78, 44, 0.42);
    blob(w * 0.7, h * 0.42, 72, 42, 0.42);
    blob(w * 0.835, h * 0.58, 52, 40, 0.4);
    blob(w * 0.185, h * 0.7, 92, 58, 0.34);
  });
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 5.6),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }),
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.set(0.25, 0.062, 0.35);
  ao.renderOrder = 1;
  desk.add(ao);

  const radialTex = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.4, "rgba(255,255,255,0.3)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  const haloMat = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({
      map: radialTex,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

  const kbHalo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.15), haloMat("#3dff7a", 0.08));
  kbHalo.position.set(0.02, 0.42, 0.18);
  kbHalo.renderOrder = 3;
  scene.add(kbHalo);

  const spillMat = haloMat("#d4f7e2", 0.12);
  const screenSpill = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.6), spillMat);
  screenSpill.rotation.x = -Math.PI / 2;
  screenSpill.position.set(-0.2, 0.068, 0.55);
  screenSpill.renderOrder = 2;
  scene.add(screenSpill);

  // Volumetric-feel light shafts behind the desk
  const shaftTex = canvasTexture(256, 256, (ctx, w, h) => {
    const across = ctx.createLinearGradient(0, 0, w, 0);
    across.addColorStop(0, "rgba(255,255,255,0)");
    across.addColorStop(0.28, "rgba(255,255,255,0.55)");
    across.addColorStop(0.52, "rgba(255,255,255,0.92)");
    across.addColorStop(0.76, "rgba(255,255,255,0.4)");
    across.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, w, h);
    const along = ctx.createLinearGradient(0, 0, 0, h);
    along.addColorStop(0, "rgba(0,0,0,0)");
    along.addColorStop(0.75, "rgba(0,0,0,0.28)");
    along.addColorStop(1, "rgba(0,0,0,0.94)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = along;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: ROOMS[0]!.key,
    transparent: true,
    opacity: ROOMS[0]!.shaftOp,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 8.8), shaftMat);
  shaft.position.set(ROOMS[0]!.shaftX, 2.8, -2.9);
  shaft.rotation.z = ROOMS[0]!.shaftRot;
  shaft.renderOrder = 1;
  scene.add(shaft);

  const shaft2Mat = shaftMat.clone();
  shaft2Mat.opacity = ROOMS[0]!.shaftOp * 0.45;
  const shaft2 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 8.2), shaft2Mat);
  shaft2.position.set(ROOMS[0]!.shaftX * 0.55, 2.9, -3.1);
  shaft2.rotation.z = ROOMS[0]!.shaftRot;
  shaft2.renderOrder = 1;
  scene.add(shaft2);

  // Venetian-blind light patch cast onto the back wall and oak desk
  const patchTex = canvasTexture(512, 320, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const bx = 18 + i * 102;
      const bar = ctx.createLinearGradient(bx, 0, bx + 72, 0);
      bar.addColorStop(0, "rgba(255,255,255,0)");
      bar.addColorStop(0.22, "rgba(255,255,255,0.75)");
      bar.addColorStop(0.78, "rgba(255,255,255,0.75)");
      bar.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = bar;
      ctx.save();
      ctx.transform(1, 0, -0.32, 1, 60, 0);
      ctx.fillRect(bx, -40, 72, h + 80);
      ctx.restore();
    }
    const fade = ctx.createRadialGradient(w / 2, h / 2, 24, w / 2, h / 2, w * 0.56);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });
  const patchMat = new THREE.MeshBasicMaterial({
    map: patchTex,
    color: ROOMS[0]!.key,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const windowPatch = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), patchMat);
  windowPatch.rotation.x = -Math.PI / 2;
  windowPatch.position.set(-5.6, 0.02, 1.15);
  windowPatch.renderOrder = 2;
  scene.add(windowPatch);

  const wallPatch = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), patchMat);
  wallPatch.position.set(-2.4, 3.3, -4.16);
  wallPatch.renderOrder = 1;
  scene.add(wallPatch);

  const floorShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(17.5, 9),
    new THREE.MeshBasicMaterial({
      map: radialTex,
      color: "#000000",
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.set(0.2, -2.66, 0.9);
  floorShadow.renderOrder = 1;
  scene.add(floorShadow);

  // ---------- KEYBOARD ----------
  const kb = new THREE.Group();
  kb.position.set(0.02, 0.1, 1.22);
  kb.rotation.y = -0.028;
  scene.add(kb);
  kb.add(shadowed(rbox(4.78, 0.24, 1.78, 0.07, alu, 0, 0.02, 0)));
  kb.add(shadowed(rbox(4.7, 0.05, 1.7, 0.025, alu, 0, 0.135, 0)));
  kb.add(
    shadowed(
      rbox(
        4.58,
        0.07,
        1.58,
        0.03,
        std({
          color: "#0f1216",
          roughness: 0.5,
          metalness: 0.45,
          bumpMap: noise,
          bumpScale: 0.25,
          envMapIntensity: 0.7,
        }),
        0,
        0.16,
        0,
      ),
    ),
  );

  const screwGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.02, 16);
  const screwMat = std({ color: "#aeb8c2", roughness: 0.28, metalness: 1, envMapIntensity: 1.2 });
  const slotMat = std({ color: "#22272d", roughness: 0.55, metalness: 0.4 });
  [[-2.32, -0.82], [2.32, -0.82], [-2.32, 0.82], [2.32, 0.82]].forEach(([sx, sz], i) => {
    const screw = new THREE.Mesh(screwGeo, screwMat);
    screw.position.set(sx!, 0.165, sz!);
    kb.add(screw);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.01), slotMat);
    slot.position.set(sx!, 0.176, sz!);
    slot.rotation.y = 0.5 + i * 0.83;
    kb.add(slot);
  });

  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.025, 0.025),
    new THREE.MeshStandardMaterial({
      color: "#0c2b18",
      emissive: "#3dff7a",
      emissiveIntensity: 1.6,
      roughness: 0.4,
    }),
  );
  ledStrip.position.set(0, 0.1, -0.9);
  kb.add(ledStrip);

  const caseSeam = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.018, 1.8),
    std({ color: "#15181c", roughness: 0.6, metalness: 0.4 }),
  );
  caseSeam.position.set(0, -0.045, 0);
  kb.add(caseSeam);

  kb.add(rbox(0.3, 0.11, 0.05, 0.03, screwMat, -0.7, 0.06, -0.9));
  kb.add(rbox(0.24, 0.06, 0.03, 0.02, std({ color: "#0a0c0e", roughness: 0.5 }), -0.7, 0.06, -0.925));
  kb.add(rbox(0.16, 0.02, 0.02, 0.008, std({ color: "#2c333a", roughness: 0.45 }), -0.7, 0.06, -0.93));
  kb.add(rbox(0.16, 0.05, 0.04, 0.015, blackPlastic, -0.32, 0.06, -0.9));
  kb.add(rbox(0.26, 0.09, 0.12, 0.03, screwMat, -0.7, 0.06, -0.95));
  kb.add(shadowed(rbox(0.34, 0.15, 0.24, 0.05, blackPlastic, -0.7, 0.06, -1.12)));
  for (let i = 0; i < 3; i++) {
    kb.add(
      rbox(0.2 - i * 0.035, 0.11 - i * 0.02, 0.045, 0.02, blackPlastic, -0.7, 0.06, -1.27 - i * 0.055),
    );
  }

  const glowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.55, 1.55),
    new THREE.MeshBasicMaterial({ color: "#3dff7a", transparent: true, opacity: 0.12, depthWrite: false }),
  );
  glowPlane.rotation.x = -Math.PI / 2;
  glowPlane.position.set(0, 0.205, 0);
  glowPlane.renderOrder = 2;
  kb.add(glowPlane);

  const rowGlows: THREE.Mesh[] = [];
  for (let r = 0; r < 5; r++) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 0.24),
      new THREE.MeshBasicMaterial({
        color: "#3dff7a",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.212, (r - 2) * 0.295);
    strip.renderOrder = 2;
    kb.add(strip);
    rowGlows.push(strip);
  }

  const flatKeys: Array<{ def: KeyDef; x: number; z: number; row: number }> = [];
  const UNIT = 0.295;
  LAYOUT.forEach((row, r) => {
    const total = row.reduce((s, k) => s + k.w, 0);
    let x = -total / 2;
    for (const def of row) {
      flatKeys.push({ def, x: (x + def.w / 2) * UNIT, z: (r - 2) * UNIT, row: r });
      x += def.w;
    }
  });

  const CELL = 128;
  const atlas = canvasTexture(ATLAS_COLS * CELL, ATLAS_ROWS * CELL, (ctx) => {
    flatKeys.forEach(({ def }, i) => {
      const cx = (i % ATLAS_COLS) * CELL;
      const cy = Math.floor(i / ATLAS_COLS) * CELL;
      drawCapFace(ctx, cx, cy, CELL, def.label, def.sub, !!def.green, def.w);
    });
  });

  const capMat = std({
    map: atlas,
    roughness: 0.44,
    roughnessMap: noise,
    metalness: 0.04,
    bumpMap: noise,
    bumpScale: 0.18,
    envMapIntensity: 0.96,
  });
  capMat.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec2 aCell;\nvarying vec2 vCell;\n${shader.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\nvCell = aCell;",
    )}`;
    shader.fragmentShader = `varying vec2 vCell;\n${shader.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 atlasUv = (vMapUv + vCell) / vec2(${ATLAS_COLS}.0, ${ATLAS_ROWS}.0);
       diffuseColor *= texture2D(map, atlasUv);`,
    )}`;
  };

  const capGeo = keycapGeometry();
  const caps = new THREE.InstancedMesh(capGeo, capMat, flatKeys.length);
  caps.castShadow = true;
  caps.receiveShadow = true;
  const cellAttr = new Float32Array(flatKeys.length * 2);
  const dummy = new THREE.Object3D();
  const capHome = new Map<string, THREE.Vector3>();
  const capIndexByLetter = new Map<string, number>();
  const capRowByLetter = new Map<string, number>();
  const baseCapY = 0.2;
  const CAP_GAP = UNIT * 0.22;
  const capFootW = (w: number) => UNIT * w - CAP_GAP;
  const capFootD = UNIT - CAP_GAP;

  const setCapMatrix = (i: number, dip = 0, scale = 1) => {
    const k = flatKeys[i]!;
    const prof = ROW_PROFILE[k.row] ?? ROW_PROFILE[2]!;
    dummy.position.set(k.x, baseCapY + prof.y - dip - (1 - scale) * 0.06, k.z);
    dummy.rotation.set(prof.tilt, 0, 0);
    dummy.scale.set(capFootW(k.def.w) * scale, 0.36 * prof.h * scale, capFootD * scale);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  };

  flatKeys.forEach((k, i) => {
    setCapMatrix(i);
    cellAttr[i * 2] = i % ATLAS_COLS;
    cellAttr[i * 2 + 1] = ATLAS_ROWS - 1 - Math.floor(i / ATLAS_COLS);
    const tint = 0.91 + ((i * 37) % 13) * 0.01;
    caps.setColorAt(
      i,
      new THREE.Color(tint, tint * (0.995 + ((i * 11) % 5) * 0.002), tint * 1.01),
    );
    if (k.def.label.length === 1 && !capHome.has(k.def.label)) {
      const prof = ROW_PROFILE[k.row] ?? ROW_PROFILE[2]!;
      capHome.set(
        k.def.label,
        new THREE.Vector3(k.x + kb.position.x, kb.position.y + baseCapY + prof.y, k.z + kb.position.z),
      );
      capIndexByLetter.set(k.def.label, i);
      capRowByLetter.set(k.def.label, k.row);
    }
  });
  const enterBoardIndex = flatKeys.findIndex((k) => k.def.label === "ENTER");
  capGeo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cellAttr, 2));
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  kb.add(caps);

  const housingGeo = new RoundedBoxGeometry(0.215, 0.13, 0.215, 2, 0.03);
  const housingSpots: Array<{ x: number; z: number; sx: number }> = [];
  flatKeys.forEach((k) => {
    housingSpots.push({ x: k.x, z: k.z, sx: Math.min(k.def.w, 1.6) });
    if (k.def.w >= 2) {
      const off = UNIT * (k.def.w / 2 - 0.55);
      housingSpots.push({ x: k.x - off, z: k.z, sx: 0.8 });
      housingSpots.push({ x: k.x + off, z: k.z, sx: 0.8 });
    }
  });
  const housings = new THREE.InstancedMesh(
    housingGeo,
    std({ color: "#48525c", roughness: 0.34, metalness: 0.08, envMapIntensity: 0.92 }),
    housingSpots.length,
  );
  housingSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, 0.235, spot.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(spot.sx, 1, 1);
    dummy.updateMatrix();
    housings.setMatrixAt(i, dummy.matrix);
  });
  housings.instanceMatrix.needsUpdate = true;

  const stems = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.075, 0.07, 0.075),
    std({ color: "#35d67c", roughness: 0.45, emissive: "#0d5c2a", emissiveIntensity: 0.85 }),
    flatKeys.length,
  );
  flatKeys.forEach((k, i) => {
    dummy.position.set(k.x, 0.315, k.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stems.setMatrixAt(i, dummy.matrix);
  });
  stems.instanceMatrix.needsUpdate = true;
  kb.add(housings, stems);

  const gapShadowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 63);
    g.addColorStop(0, "rgba(0,0,0,0.88)");
    g.addColorStop(0.72, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const gapShadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: gapShadowTex, transparent: true, opacity: 0.52, depthWrite: false }),
    flatKeys.length,
  );
  const keyGlowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 63);
    g.addColorStop(0, "rgba(61,255,122,0.9)");
    g.addColorStop(0.55, "rgba(61,255,122,0.38)");
    g.addColorStop(1, "rgba(61,255,122,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const keyGlowMat = new THREE.MeshBasicMaterial({
    map: keyGlowTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const keyGlows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), keyGlowMat, flatKeys.length);
  flatKeys.forEach((k, i) => {
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.position.set(k.x, 0.197, k.z);
    dummy.scale.set(UNIT * k.def.w * 0.99, UNIT * 0.99, 1);
    dummy.updateMatrix();
    gapShadows.setMatrixAt(i, dummy.matrix);
    dummy.position.set(k.x, 0.2, k.z);
    dummy.scale.set(UNIT * k.def.w * 1.04, UNIT * 1.04, 1);
    dummy.updateMatrix();
    keyGlows.setMatrixAt(i, dummy.matrix);
  });
  gapShadows.instanceMatrix.needsUpdate = true;
  keyGlows.instanceMatrix.needsUpdate = true;
  gapShadows.renderOrder = 1;
  keyGlows.renderOrder = 2;
  kb.add(gapShadows, keyGlows);

  const braid = braidTexture();
  const cableMat = std({ map: braid, roughness: 0.72, metalness: 0.05, bumpMap: braid, bumpScale: 1.2 });
  const cable = (points: Array<[number, number, number]>, radius = 0.028) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return shadowed(new THREE.Mesh(new THREE.TubeGeometry(curve, 52, radius, 8), cableMat));
  };
  scene.add(
    cable([
      [-0.68, 0.17, -0.18],
      [-1.15, 0.08, -0.55],
      [-0.4, 0.07, -0.95],
      [1.2, 0.07, -1.25],
      [2.85, 0.12, -1.35],
      [3.35, 0.5, -1.5],
    ]),
  );

  // ---------- MONITOR (REALISTIC DARK-MODE WORKSTATION DISPLAY) ----------
  const photoImages: Array<HTMLImageElement | null> = opts.photos.map(() => null);
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 1024;
  screenCanvas.height = 576;
  const screenCtx = screenCanvas.getContext("2d")!;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;

  let screenChapter = 0;
  let prevScreenChapter = 0;
  let screenChangedAt = -10000;
  let lastScreenKey = "";

  const drawCoverPhoto = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement | null | undefined,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    alpha: number,
  ) => {
    if (!image || !image.complete || image.naturalWidth === 0 || alpha <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(dx, dy, dw, dh, 14);
    ctx.clip();
    const scale = Math.max(dw / image.naturalWidth, dh / image.naturalHeight);
    const iw = image.naturalWidth * scale;
    const ih = image.naturalHeight * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, dx + (dw - iw) / 2, dy + (dh - ih) * 0.28, iw, ih);
    ctx.restore();
  };

  const drawScreen = (nowMs = performance.now()) => {
    const ctx = screenCtx;
    const w = 1024;
    const h = 576;
    const ch = SCREEN_CHAPTERS[screenChapter] ?? SCREEN_CHAPTERS[0]!;

    // Dark matte workstation UI background
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, w, h);

    // Subtle browser/window top chrome
    ctx.fillStyle = "#121820";
    ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, 54, w, 1);

    // Traffic window dots
    const dotColors = ["#4e5864", "#4e5864", "#4e5864"];
    dotColors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(34 + i * 24, 27, 6.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Clean address bar
    ctx.fillStyle = "#0b0f14";
    ctx.beginPath();
    ctx.roundRect(130, 12, 470, 30, 7);
    ctx.fill();
    ctx.fillStyle = "#d9e2dc";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(ch.host, 152, 33);

    // Right status label
    ctx.textAlign = "right";
    ctx.fillStyle = "#3dff7a";
    ctx.font = "700 16px 'JetBrains Mono', monospace";
    ctx.fillText("CSEC ASTU", w - 34, 33);
    ctx.textAlign = "left";

    // Left panel: verified metrics
    ctx.fillStyle = "#f2f6f3";
    ctx.font = "900 40px Archivo, sans-serif";
    ctx.fillText(ch.heading, 44, 132);

    ctx.fillStyle = "#8a98a3";
    ctx.font = "500 19px 'JetBrains Mono', monospace";
    ctx.fillText(ch.note, 44, 166);

    ch.rows.forEach(([label, value], i) => {
      const y = 236 + i * 68;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(44, y - 34, 396, 1);

      ctx.fillStyle = "#9aa7b0";
      ctx.font = "500 20px 'JetBrains Mono', monospace";
      ctx.fillText(label, 44, y + 6);

      ctx.textAlign = "right";
      ctx.fillStyle = i === 0 ? "#3dff7a" : "#f0f5f2";
      ctx.font = "700 22px Archivo, sans-serif";
      ctx.fillText(value, 440, y + 6);
      ctx.textAlign = "left";
    });

    // Bottom hairline note
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(44, h - 58, 396, 1);
    ctx.fillStyle = "#6f7d87";
    ctx.font = "500 16px 'JetBrains Mono', monospace";
    ctx.fillText("Adama Science & Technology University", 44, h - 28);

    // Right panel: crisp framed club photograph with smooth crossfade
    const px = 478;
    const py = 86;
    const pw = 502;
    const ph = 454;
    ctx.fillStyle = "#121820";
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 14);
    ctx.fill();

    const fade = clamp((nowMs - screenChangedAt) / 550);
    if (fade < 1 && prevScreenChapter !== screenChapter) {
      drawCoverPhoto(ctx, photoImages[opts.chapterPhoto[prevScreenChapter] ?? 0], px, py, pw, ph, 1);
    }
    drawCoverPhoto(
      ctx,
      photoImages[opts.chapterPhoto[screenChapter] ?? 0],
      px,
      py,
      pw,
      ph,
      fade < 1 ? fade : 1,
    );

    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 14);
    ctx.stroke();

    screenTex.needsUpdate = true;
  };
  drawScreen();

  opts.photos.forEach((p, i) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      photoImages[i] = img;
      drawScreen();
      requestRender(60);
    };
    img.src = p.src;
  });

  const monitor = new THREE.Group();
  monitor.position.set(-0.28, 0, -1.62);
  monitor.rotation.y = 0.035;
  scene.add(monitor);
  monitor.add(shadowed(rbox(5.78, 3.34, 0.17, 0.05, graphite, 0, 2.28, 0)));

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.09),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: "#ffffff",
      emissiveMap: screenTex,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0,
    }),
  );
  screen.position.set(0, 2.32, 0.092);
  monitor.add(screen);

  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.09),
    new THREE.MeshPhysicalMaterial({
      color: "#dfeee6",
      transparent: true,
      opacity: 0.06,
      roughness: 0.06,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
      depthWrite: false,
    }),
  );
  screenGlass.position.set(0, 2.32, 0.1);
  screenGlass.renderOrder = 4;
  monitor.add(screenGlass);

  const streakTex = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.4, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,252,240,0.48)");
    g.addColorStop(0.6, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  const screenStreakMat = new THREE.MeshBasicMaterial({
    map: streakTex,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const screenStreak = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3.09), screenStreakMat);
  screenStreak.position.set(0, 2.32, 0.108);
  screenStreak.renderOrder = 5;
  monitor.add(screenStreak);

  const chinLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.13),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 48, (ctx) => {
        ctx.clearRect(0, 0, 256, 48);
        ctx.fillStyle = "rgba(225,235,226,0.75)";
        ctx.font = "900 30px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CSEC", 128, 34);
      }),
      transparent: true,
    }),
  );
  chinLogo.position.set(0, 0.68, 0.092);
  monitor.add(chinLogo);

  const powerLed = new THREE.Mesh(
    new THREE.CircleGeometry(0.025, 16),
    new THREE.MeshBasicMaterial({ color: "#3dff7a" }),
  );
  powerLed.position.set(2.62, 0.68, 0.095);
  monitor.add(powerLed);

  const webcam = new THREE.Mesh(
    new THREE.CircleGeometry(0.042, 20),
    std({ color: "#0b0e11", roughness: 0.18, metalness: 0.3, envMapIntensity: 1.4 }),
  );
  webcam.position.set(0, 3.9, 0.092);
  monitor.add(webcam);
  const webcamGlint = new THREE.Mesh(
    new THREE.CircleGeometry(0.013, 12),
    new THREE.MeshBasicMaterial({ color: "#bfe6ff" }),
  );
  webcamGlint.position.set(0.014, 3.914, 0.096);
  monitor.add(webcamGlint);

  const neck = rbox(0.34, 0.85, 0.14, 0.04, darkAlu, 0, 0.42, -0.14);
  neck.rotation.x = 0.08;
  monitor.add(shadowed(neck));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.09, 36), darkAlu);
  base.scale.set(1.25, 1, 0.72);
  base.position.set(0, 0.045, 0.05);
  monitor.add(shadowed(base));

  const stickyNotes: Array<[string, string[]]> = [
    ["#ecd073", ["ETCPC", "oct 8-9", "ASTU"]],
    ["#93d89f", ["deploy", "colleges", "portal"]],
  ];
  stickyNotes.forEach(([color, lines], i) => {
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.3),
      std({
        map: canvasTexture(128, 128, (ctx, w, h) => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, w, h);
          const shade = ctx.createLinearGradient(0, 0, 0, h);
          shade.addColorStop(0, "rgba(255,255,255,0.18)");
          shade.addColorStop(1, "rgba(0,0,0,0.14)");
          ctx.fillStyle = shade;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "rgba(28,34,30,0.86)";
          ctx.font = "700 24px 'JetBrains Mono', monospace";
          lines.forEach((line, li) => ctx.fillText(line, 14, 42 + li * 30));
        }),
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    note.position.set(1.75 + i * 0.36, 0.52 - i * 0.04, 0.1);
    note.rotation.set(-0.08, 0, (i === 0 ? -0.06 : 0.07));
    monitor.add(note);
  });

  scene.add(
    cable(
      [[0.5, 1.15, -1.78], [0.85, 0.45, -1.9], [1.7, 0.08, -1.72], [2.9, 0.1, -1.62], [3.4, 0.55, -1.55]],
      0.032,
    ),
  );

  // ---------- GLASS PC TOWER ----------
  const tower = new THREE.Group();
  tower.position.set(3.52, 0, -0.85);
  tower.rotation.y = 0.3;
  scene.add(tower);
  const TW = 1.28;
  const TH = 3.62;
  const TD = 2.72;

  tower.add(
    shadowed(
      rbox(
        TW,
        TH,
        0.12,
        0.05,
        std({ map: perforatedTexture(), roughness: 0.5, metalness: 0.55, bumpMap: noise, bumpScale: 0.6 }),
        0,
        TH / 2,
        TD / 2,
      ),
    ),
  );
  tower.add(shadowed(rbox(TW, 0.1, TD, 0.04, graphite, 0, TH + 0.02, 0)));
  tower.add(shadowed(rbox(TW, TH, 0.1, 0.04, graphite, 0, TH / 2, -TD / 2)));
  tower.add(shadowed(rbox(0.09, TH, TD, 0.04, darkAlu, TW / 2, TH / 2, 0)));
  tower.add(shadowed(rbox(TW, 0.12, TD, 0.04, graphite, 0, 0.06, 0)));
  for (const [fx, fz] of [[-0.5, 1.15], [0.5, 1.15], [-0.5, -1.15], [0.5, -1.15]] as const) {
    tower.add(rbox(0.18, 0.09, 0.3, 0.03, blackPlastic, fx, -0.02, fz));
  }

  const mobo = new THREE.Mesh(
    new THREE.PlaneGeometry(TD - 0.25, TH - 0.5),
    std({ map: moboTexture(), roughness: 0.62, metalness: 0.25 }),
  );
  mobo.rotation.y = -Math.PI / 2;
  mobo.position.set(TW / 2 - 0.14, TH / 2 + 0.1, 0);
  tower.add(mobo);

  tower.add(shadowed(rbox(0.16, 0.52, 1.65, 0.05, blackPlastic, 0.12, 1.62, -0.18)));
  const gpuStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.06, 1.48),
    new THREE.MeshStandardMaterial({
      color: "#062b16",
      emissive: "#3dff7a",
      emissiveIntensity: 2.0,
      roughness: 0.4,
    }),
  );
  gpuStrip.position.set(0.02, 1.82, -0.18);
  tower.add(gpuStrip);

  for (let i = 0; i < 4; i++) {
    tower.add(
      rbox(0.05, 0.78, 0.14, 0.015, std({ color: "#20262d", roughness: 0.45, metalness: 0.4 }), 0.3, 2.78, 0.52 + i * 0.2),
    );
    const ramGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.05, 0.14),
      new THREE.MeshStandardMaterial({
        color: "#0a2e18",
        emissive: i % 2 ? "#3dff7a" : "#80d8ff",
        emissiveIntensity: 1.75,
        roughness: 0.4,
      }),
    );
    ramGlow.position.set(0.3, 3.19, 0.52 + i * 0.2);
    tower.add(ramGlow);
  }

  const cooler = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.24, 28), darkAlu);
  cooler.rotation.z = Math.PI / 2;
  cooler.position.set(0.3, 2.82, -0.42);
  tower.add(shadowed(cooler));
  tower.add(shadowed(rbox(TW - 0.16, 0.72, TD - 0.2, 0.04, graphite, 0, 0.48, 0)));

  tower.add(cable([[0.34, 0.86, 0.95], [0.3, 1.5, 1.02], [0.34, 2.2, 0.98], [0.4, 2.62, 0.9]], 0.052));
  tower.add(cable([[0.05, 0.86, -0.35], [-0.02, 1.25, -0.4], [0.02, 1.58, -0.55]], 0.038));

  const fans: THREE.Group[] = [];
  const fanBladeGeo = (() => {
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.BoxGeometry(0.3, 0.16, 0.025);
      b.translate(0.24, 0, 0);
      b.rotateX(0.55);
      b.rotateZ((i / 7) * Math.PI * 2);
      blades.push(b);
    }
    return mergeGeometries(blades)!;
  })();
  const fanBlurTex = canvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const rand = rng(88);
    for (let i = 0; i < 90; i++) {
      const r = 36 + rand() * 84;
      const a0 = rand() * Math.PI * 2;
      ctx.strokeStyle = rand() > 0.45 ? "rgba(190,205,198,0.16)" : "rgba(20,26,24,0.2)";
      ctx.lineWidth = 4 + rand() * 8;
      ctx.beginPath();
      ctx.arc(128, 128, r, a0, a0 + 0.5 + rand() * 1.1);
      ctx.stroke();
    }
  });
  for (let i = 0; i < 3; i++) {
    const fan = new THREE.Group();
    fan.position.set(-0.18, 2.95 - i * 0.92, TD / 2 - 0.34);
    fan.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.045, 10, 32),
        std({ color: "#22262b", roughness: 0.45, metalness: 0.4 }),
      ),
    );
    fan.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.016, 8, 36),
        new THREE.MeshStandardMaterial({
          color: "#062b16",
          emissive: "#3dff7a",
          emissiveIntensity: 1.15,
          roughness: 0.4,
        }),
      ),
    );
    const rotor = new THREE.Group();
    rotor.add(
      new THREE.Mesh(
        fanBladeGeo,
        std({ color: "#31373f", roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }),
      ),
    );
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 20), graphite);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    fan.add(rotor);
    const blur = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 28),
      new THREE.MeshBasicMaterial({ map: fanBlurTex, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    blur.position.z = 0.045;
    blur.renderOrder = 2;
    fan.add(blur);
    fans.push(rotor);
    tower.add(fan);
  }

  const towerGlow = new THREE.PointLight("#3dff7a", 2.0, 3.4, 2);
  towerGlow.position.set(-0.5, 2.1, 0.5);
  tower.add(towerGlow);

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(TD - 0.06, TH - 0.06),
    new THREE.MeshPhysicalMaterial({
      color: "#cfe4da",
      transparent: true,
      opacity: 0.12,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(-TW / 2 - 0.01, TH / 2, 0);
  glass.renderOrder = 5;
  tower.add(glass);

  const glassStreakMat = new THREE.MeshBasicMaterial({
    map: streakTex,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glassStreak = new THREE.Mesh(new THREE.PlaneGeometry(TD - 0.1, TH - 0.1), glassStreakMat);
  glassStreak.rotation.y = -Math.PI / 2;
  glassStreak.position.set(-TW / 2 - 0.025, TH / 2, 0);
  glassStreak.renderOrder = 6;
  tower.add(glassStreak);

  // ---------- MOUSE, NOTEBOOK, MUG ----------
  const mouse = new THREE.Group();
  mouse.position.set(3.08, 0.07, 1.48);
  mouse.rotation.y = -0.3;
  scene.add(mouse);
  const mouseBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 32, 22),
    new THREE.MeshPhysicalMaterial({
      color: "#262b30",
      roughness: 0.38,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.32,
      bumpMap: absScan,
      bumpScale: 0.5,
      envMapIntensity: 0.9,
    }),
  );
  mouseBody.scale.set(0.72, 0.46, 1.12);
  mouseBody.position.y = 0.1;
  mouse.add(shadowed(mouseBody));
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.07, 24),
    std({ color: "#1c2024", roughness: 0.62 }),
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.3, -0.34);
  mouse.add(wheel);
  const wheelGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.012, 8, 20),
    new THREE.MeshStandardMaterial({ color: "#062b16", emissive: "#3dff7a", emissiveIntensity: 1.5 }),
  );
  wheelGlow.rotation.y = Math.PI / 2;
  wheelGlow.position.copy(wheel.position);
  mouse.add(wheelGlow);
  scene.add(
    cable([[3.0, 0.24, 0.98], [2.72, 0.08, 0.35], [3.05, 0.07, -0.35], [3.42, 0.3, -1.05]], 0.02),
  );

  const notebook = new THREE.Group();
  notebook.position.set(-3.02, 0.03, 1.32);
  notebook.rotation.y = 0.3;
  scene.add(notebook);
  notebook.add(
    shadowed(
      rbox(1.25, 0.07, 1.7, 0.03, std({ color: "#1d3a28", roughness: 0.72, bumpMap: noise, bumpScale: 0.35 }), 0, 0.035, 0),
    ),
  );
  notebook.add(shadowed(rbox(1.16, 0.05, 1.6, 0.02, std({ color: "#f1ead9", roughness: 0.92 }), 0.03, 0.085, 0)));
  const pageLines = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 1.42),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 360, (ctx, w, h) => {
        ctx.fillStyle = "#f4eedd";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(90,120,160,0.36)";
        ctx.lineWidth = 1.4;
        for (let y = 44; y < h - 20; y += 26) {
          ctx.beginPath();
          ctx.moveTo(22, y);
          ctx.lineTo(w - 22, y);
          ctx.stroke();
        }
        ctx.fillStyle = "#1d3a28";
        ctx.font = "900 30px Archivo, sans-serif";
        ctx.fillText("CSEC", 22, 36);
        ctx.fillStyle = "rgba(30,45,36,0.78)";
        ctx.font = "500 18px 'JetBrains Mono', monospace";
        ctx.fillText("etcpc -> icpc", 22, 96);
        ctx.fillText("140+ active", 22, 148);
        ctx.fillText("ship systems.", 22, 200);
      }),
    }),
  );
  pageLines.rotation.x = -Math.PI / 2;
  pageLines.position.set(0.03, 0.113, 0);
  notebook.add(pageLines);

  const ringGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.TorusGeometry(0.055, 0.012, 8, 16);
    ring.rotateY(Math.PI / 2);
    ring.translate(-0.6, 0.075, -0.68 + i * 0.17);
    ringGeos.push(ring);
  }
  notebook.add(new THREE.Mesh(mergeGeometries(ringGeos)!, screwMat));

  const pen = new THREE.Group();
  pen.position.set(0.78, 0.09, 0.25);
  pen.rotation.set(0, -0.5, Math.PI / 2);
  pen.add(
    shadowed(
      new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 14), std({ color: "#14532d", roughness: 0.35, metalness: 0.3 })),
    ),
  );
  const penTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.14, 14), screwMat);
  penTip.position.y = -0.5;
  penTip.rotation.x = Math.PI;
  pen.add(penTip);
  notebook.add(pen);

  const mug = new THREE.Group();
  mug.position.set(3.88, 0, 0.58);
  scene.add(mug);
  const mugMat = new THREE.MeshPhysicalMaterial({
    color: "#e8e2d4",
    roughness: 0.24,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    envMapIntensity: 0.9,
  });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.52, 28, 1, true), mugMat);
  cup.position.y = 0.26;
  mug.add(shadowed(cup));
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.215, 28),
    std({ color: "#2a1608", roughness: 0.12, envMapIntensity: 1.2 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.46;
  mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 10, 22, Math.PI), mugMat);
  handle.position.set(0.25, 0.27, 0);
  handle.rotation.z = -Math.PI / 2;
  mug.add(shadowed(handle));

  const steamSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: radialTex,
        color: "#ffffff",
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
      }),
    );
    sprite.scale.set(0.2, 0.46, 1);
    sprite.position.set(0, 0.68 + i * 0.22, 0);
    sprite.renderOrder = 6;
    mug.add(sprite);
    steamSprites.push(sprite);
  }

  // ---------- POLAROID PRINTS ----------
  interface Print {
    group: THREE.Group;
    photoMat: THREE.MeshPhysicalMaterial;
    captionTex: THREE.CanvasTexture;
    captionCanvas: HTMLCanvasElement;
    index: number;
    baseY: number;
    baseRotZ: number;
  }
  const makePrint = (x: number, z: number, rotY: number, rotZ: number, scale: number): Print => {
    const group = new THREE.Group();
    group.position.set(x, 0.66 * scale, z);
    group.rotation.set(-0.15, rotY, rotZ);
    group.scale.setScalar(scale);
    group.add(shadowed(rbox(1.06, 1.32, 0.035, 0.02, std({ color: "#f3efe6", roughness: 0.86 }), 0, 0, 0)));
    const photoMat = new THREE.MeshPhysicalMaterial({
      color: "#888888",
      roughness: 0.34,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.8,
    });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), photoMat);
    photo.position.set(0, 0.13, 0.021);
    group.add(photo);
    const captionCanvas = document.createElement("canvas");
    captionCanvas.width = 512;
    captionCanvas.height = 128;
    const captionTex = new THREE.CanvasTexture(captionCanvas);
    captionTex.colorSpace = THREE.SRGBColorSpace;
    const caption = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.235),
      new THREE.MeshBasicMaterial({ map: captionTex, transparent: true }),
    );
    caption.position.set(0, -0.52, 0.021);
    group.add(caption);
    const tape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.13),
      new THREE.MeshStandardMaterial({
        color: "#e9e2c8",
        transparent: true,
        opacity: 0.62,
        roughness: 0.6,
        depthWrite: false,
      }),
    );
    tape.position.set(0, 0.68, 0.026);
    tape.rotation.z = 0.06;
    tape.renderOrder = 3;
    group.add(tape);
    scene.add(group);
    return {
      group,
      photoMat,
      captionTex,
      captionCanvas,
      index: -1,
      baseY: group.position.y,
      baseRotZ: rotZ,
    };
  };
  const prints: Print[] = [
    makePrint(-2.52, -0.68, 0.24, 0.035, 1),
    makePrint(2.38, -0.52, -0.2, -0.03, 0.9),
  ];
  const printTextures = new Map<string, THREE.Texture>();
  const setPrint = (print: Print, index: number) => {
    if (print.index === index) return;
    print.index = index;
    const photo = opts.photos[index];
    if (!photo) return;
    let tex = printTextures.get(photo.src);
    if (!tex) {
      tex = new THREE.TextureLoader().load(photo.src, () => requestRender(60));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      printTextures.set(photo.src, tex);
    }
    print.photoMat.map = tex;
    print.photoMat.color.set("#ffffff");
    print.photoMat.needsUpdate = true;
    const ctx = print.captionCanvas.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = "#2b352e";
    ctx.font = "700 32px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(photo.caption, 256, 56, 480);
    ctx.fillStyle = "rgba(80,92,84,0.82)";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText("CSEC ASTU", 256, 96);
    print.captionTex.needsUpdate = true;
  };

  // ---------- PRE-BAKED KEYWORD CAPS (ZERO MID-SCROLL UPLOADS) ----------
  const kwTexCache = new Map<string, { tex: THREE.CanvasTexture; bumpTex: THREE.CanvasTexture }>();
  const uniqueLabels = new Set<string>(["ENTER"]);
  for (const w of WORDS) {
    for (const ch of w) uniqueLabels.add(ch);
  }
  uniqueLabels.forEach((lbl) => {
    kwTexCache.set(lbl, buildKwCapTexturePair(lbl, lbl === "ENTER"));
  });

  interface KwCap {
    group: THREE.Group;
    mat: THREE.MeshPhysicalMaterial;
    shadow: THREE.Mesh;
    shadowMat: THREE.MeshBasicMaterial;
    underglow: THREE.Mesh;
    underglowMat: THREE.MeshBasicMaterial;
    letter: string;
    green: boolean;
  }

  const kwGlowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(61,255,122,0.9)");
    g.addColorStop(0.45, "rgba(61,255,122,0.34)");
    g.addColorStop(1, "rgba(61,255,122,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const kwShadowTex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, "rgba(0,0,0,0.92)");
    g.addColorStop(0.55, "rgba(0,0,0,0.58)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });

  const kwShellGeo = keycapGeometry(true);
  const roundedRectPath = <T extends THREE.Path>(path: T, half: number, r: number): T => {
    path.moveTo(-half + r, -half);
    path.lineTo(half - r, -half);
    path.quadraticCurveTo(half, -half, half, -half + r);
    path.lineTo(half, half - r);
    path.quadraticCurveTo(half, half, half - r, half);
    path.lineTo(-half + r, half);
    path.quadraticCurveTo(-half, half, -half, half - r);
    path.lineTo(-half, -half + r);
    path.quadraticCurveTo(-half, -half, -half + r, -half);
    return path;
  };
  const kwWallShape = roundedRectPath(new THREE.Shape(), 0.47, 0.13);
  kwWallShape.holes.push(roundedRectPath(new THREE.Path(), 0.345, 0.09));
  const kwWallGeo = new THREE.ExtrudeGeometry(kwWallShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 8,
  });
  kwWallGeo.rotateX(Math.PI / 2);
  const kwCavityGeo = new RoundedBoxGeometry(0.72, 0.035, 0.72, 2, 0.05);
  const kwBossGeo = new THREE.CylinderGeometry(0.125, 0.145, 0.17, 18);
  const kwSocketGeoA = new THREE.BoxGeometry(0.25, 0.035, 0.07);
  const kwSocketGeoB = new THREE.BoxGeometry(0.07, 0.035, 0.25);

  const makeKwCap = (green = false): KwCap => {
    const group = new THREE.Group();
    const initialPair = kwTexCache.get(green ? "ENTER" : "C")!;
    const mat = new THREE.MeshPhysicalMaterial({
      map: initialPair.tex,
      roughness: 0.46,
      roughnessMap: noise,
      metalness: 0,
      bumpMap: initialPair.bumpTex,
      bumpScale: 0.045,
      clearcoat: 0.15,
      clearcoatRoughness: 0.62,
      envMapIntensity: 1.05,
    });
    const mesh = new THREE.Mesh(kwShellGeo, mat);
    mesh.castShadow = false; // dedicated board-level shadow plane avoids 2048px shadow re-render per scroll tick
    mesh.receiveShadow = true;
    group.add(mesh);

    const undersideMat = std({
      color: green ? "#1d7a3f" : "#424a52",
      roughness: 0.6,
      metalness: 0,
    });
    const wall = new THREE.Mesh(kwWallGeo, undersideMat);
    wall.position.y = 0.035;
    group.add(wall);

    const cavity = new THREE.Mesh(
      kwCavityGeo,
      std({ color: green ? "#0d4d24" : "#171b20", roughness: 0.74 }),
    );
    cavity.position.y = 0.085;
    group.add(cavity);

    const boss = new THREE.Mesh(kwBossGeo, undersideMat);
    boss.position.y = -0.015;
    group.add(boss);

    const socketMat = std({ color: "#090c0f", roughness: 0.8 });
    const socketA = new THREE.Mesh(kwSocketGeoA, socketMat);
    socketA.position.y = -0.104;
    const socketB = new THREE.Mesh(kwSocketGeoB, socketMat);
    socketB.position.y = -0.104;
    group.add(socketA, socketB);

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: kwGlowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.34;
    glow.renderOrder = 3;
    group.add(glow);
    group.userData.glow = glow;
    scene.add(group);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: kwShadowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 4;
    shadow.visible = false;
    scene.add(shadow);

    const underglowMat = new THREE.MeshBasicMaterial({
      map: kwGlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const underglow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), underglowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.renderOrder = 5;
    underglow.visible = false;
    scene.add(underglow);

    return {
      group,
      mat,
      shadow,
      shadowMat,
      underglow,
      underglowMat,
      letter: green ? "ENTER" : "C",
      green,
    };
  };

  const kwCaps: KwCap[] = Array.from({ length: 6 }, () => makeKwCap(false));
  const enterCap = makeKwCap(true);

  const assignKwCap = (cap: KwCap, label: string) => {
    if (cap.letter === label) return;
    const pair = kwTexCache.get(label);
    if (!pair) return;
    cap.letter = label;
    cap.mat.map = pair.tex;
    cap.mat.bumpMap = pair.bumpTex;
  };

  // Subtle floating dust motes in the light shaft
  const dustCount = 120;
  const dustPos = new Float32Array(dustCount * 3);
  {
    const rand = rng(2027);
    for (let i = 0; i < dustCount; i++) {
      const t = rand();
      dustPos[i * 3] = lerp(-4.6, 1.0, t) + (rand() - 0.5) * 1.6;
      dustPos[i * 3 + 1] = lerp(4.2, 0.4, t) + (rand() - 0.5) * 1.0;
      dustPos[i * 3 + 2] = -2.6 + rand() * 2.8;
    }
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      map: canvasTexture(64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, "rgba(255,246,224,0.85)");
        g.addColorStop(1, "rgba(255,246,224,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
      }),
      size: 0.045,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(dust);

  // ---------- UNIFIED TIMELINE & RENDER LOOP ----------
  let progress = -1;
  let velocity = 0;
  let isActive = true;
  let shadowDirty = true;
  const lastShadowKeyPos = new THREE.Vector3().copy(key.position);

  const bootStart = opts.boot ? performance.now() : -1;
  let bootSkipped = !opts.boot;
  let spotlight = opts.spotlightVisible;
  let chapterShown = -1;
  let printSwapAt = 0;
  let disposed = false;

  const presses = new Map<number, number>();
  let basePress: { index: number; start: number } | null = null;
  const boardTouched = new Set<number>();
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const introPos = new THREE.Vector3(-1.45, 0.72, 3.1);
  const introArcPos = new THREE.Vector3(-0.35, 1.0, 3.85);
  const introLook = new THREE.Vector3(-0.45, 0.45, 1.3);
  const macroPos = new THREE.Vector3();
  const macroLook = new THREE.Vector3();
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  let baseFov = 34;
  let cachedRect: DOMRect | null = null;
  const isPhone = () => canvas.clientWidth < 760;
  const dprTiers = () => (isPhone() ? [1.25, 1.05, 0.9] : [1.75, 1.45, 1.2, 1.0]);
  let dprTier = 0;
  let slowFrames = 0;
  let lastDropAt = 0;

  const applySize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const tier = dprTiers()[dprTier] ?? 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    baseFov = camera.aspect < 0.8 ? 54 : camera.aspect < 1.2 ? 44 : 34;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    cachedRect = canvas.getBoundingClientRect();
    const shadowSize = isPhone() ? 1024 : 2048;
    if (key.shadow.mapSize.x !== shadowSize) {
      key.shadow.mapSize.set(shadowSize, shadowSize);
      if (key.shadow.map) {
        key.shadow.map.dispose();
        key.shadow.map = null;
      }
    }
    shadowDirty = true;
  };
  applySize();

  const resizeObserver = new ResizeObserver(() => {
    if (!isActive) return;
    applySize();
    requestRender(60);
  });
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

  let raf = 0;
  let readySent = false;
  let animUntil = 0;
  let lastFrameAt = 0;

  function requestRender(ms = 0) {
    if (disposed || !isActive) return;
    animUntil = Math.max(animUntil, performance.now() + ms);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  const applyRig = (roomFloat: number) => {
    const i = Math.min(3, Math.floor(roomFloat));
    const frac = smooth(clamp((roomFloat - i - 0.3) / 0.4));
    const a = ROOMS[i]!;
    const b = ROOMS[i + 1]!;

    bgCol.copy(tmpColorA.set(a.bg)).lerp(tmpColorB.set(b.bg), frac);
    fog.color.copy(tmpColorA.set(a.fog)).lerp(tmpColorB.set(b.fog), frac);

    key.color.copy(tmpColorA.set(a.key)).lerp(tmpColorB.set(b.key), frac);
    key.intensity = lerp(a.keyIntensity, b.keyIntensity, frac);
    key.position.set(
      lerp(a.keyPos[0], b.keyPos[0], frac),
      lerp(a.keyPos[1], b.keyPos[1], frac),
      lerp(a.keyPos[2], b.keyPos[2], frac),
    );
    if (key.position.distanceToSquared(lastShadowKeyPos) > 0.002) {
      shadowDirty = true;
    }

    hemi.color.copy(tmpColorA.set(a.hemiSky)).lerp(tmpColorB.set(b.hemiSky), frac);
    hemi.groundColor.copy(tmpColorA.set(a.hemiGround)).lerp(tmpColorB.set(b.hemiGround), frac);
    hemi.intensity = lerp(a.hemiIntensity, b.hemiIntensity, frac);

    rim.color.copy(tmpColorA.set(a.rimColor)).lerp(tmpColorB.set(b.rimColor), frac);
    rim.position.x = -key.position.x * 0.62;

    renderer.toneMappingExposure = lerp(a.exposure, b.exposure, frac);
    scene.environmentIntensity = lerp(a.env, b.env, frac);

    const accent = lerp(a.accent, b.accent, frac);
    backlight.intensity = 0.65 * accent;
    towerGlow.intensity = 1.9 * accent;
    (ledStrip.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.45 * accent;

    windowGlowMat.color.copy(tmpColorA.set(a.windowGlow)).lerp(tmpColorB.set(b.windowGlow), frac);
    windowGlowMat.opacity = lerp(a.windowOpacity, b.windowOpacity, frac);
    wallLedMat.emissive.copy(windowGlowMat.color);
    wallLedMat.emissiveIntensity = 0.35 + windowGlowMat.opacity * 1.1;

    const shaftOp = lerp(a.shaftOp, b.shaftOp, frac);
    const shaftX = lerp(a.shaftX, b.shaftX, frac);
    const shaftRot = lerp(a.shaftRot, b.shaftRot, frac);
    shaftMat.opacity = shaftOp;
    shaft2Mat.opacity = shaftOp * 0.45;
    shaftMat.color.copy(key.color);
    shaft2Mat.color.copy(key.color);
    shaft.position.x = shaftX;
    shaft.rotation.z = shaftRot;
    shaft2.position.x = shaftX * 0.55;
    shaft2.rotation.z = shaftRot;

    windowPatch.position.x = Math.sign(shaftX || 1) * 5.6;
    windowPatch.rotation.z = shaftRot * 0.55;
    wallPatch.position.x = shaftX * 0.72;
    patchMat.color.copy(key.color);
    patchMat.opacity = shaftOp * 0.56;

    floorShadow.position.x = 0.2 - Math.sign(shaftX || 1) * 0.85;
    return { accent, shaftOp, shaftX };
  };

  const update = (now: number, dt: number) => {
    const roomFloat = clamp(progress, 0, 4);
    const { accent, shaftOp, shaftX } = applyRig(roomFloat);
    const chapter = clamp(Math.round(progress), 0, 4);
    const hero = progress < -0.45;
    const center = hero ? -1 : chapter;
    const word = hero ? "CSEC" : (WORDS[chapter] ?? "CSEC");

    const introT = bootSkipped ? 1 : clamp((now - bootStart) / 1900);
    const crane = smoother(clamp((introT - 0.34) / 0.65));

    const lift = hero
      ? 0
      : smoother(clamp(1 - (Math.abs(progress - center) - 0.18) / 0.34));
    const macroD = progress - center;
    const macroW = hero
      ? 0
      : Math.min(
          smoother(clamp((macroD + 0.52) / 0.34)),
          1 - smoother(clamp((macroD - 0.2) / 0.32)),
        );

    if (introT < 1) {
      const bloom = 0.55 + 0.45 * smoother(clamp(introT / 0.85));
      key.intensity *= bloom;
      rim.intensity = lerp(ROOMS[0]!.rimIntensity * 1.4, ROOMS[0]!.rimIntensity, introT);
    } else {
      const i = Math.min(3, Math.floor(roomFloat));
      const frac = smooth(clamp((roomFloat - i - 0.3) / 0.4));
      rim.intensity = lerp(ROOMS[i]!.rimIntensity, ROOMS[i + 1]!.rimIntensity, frac);
    }

    const phone = camera.aspect < 0.8;
    const finaleRow = chapter === 4 && !hero;
    const capScale = phone ? 0.56 : 0.64;
    const spacing = phone
      ? finaleRow
        ? 0.74
        : word.length >= 6
          ? 0.72
          : word.length === 5
            ? 0.76
            : 0.82
      : finaleRow
        ? 0.92
        : word.length >= 6
          ? 0.9
          : word.length === 5
            ? 0.94
            : 1.02;
    const rowCenterX = finaleRow ? (phone ? -0.64 : -0.8) : 0;
    const enterWidth = phone ? 1 : 1.16;
    const enterCenterX = phone ? 1.5 : 1.8;
    const rowMid = (word.length - 1) / 2;
    const rowLeft = rowCenterX - rowMid * spacing - capScale / 2;
    const rowRight = finaleRow
      ? enterCenterX + enterWidth / 2
      : rowCenterX + rowMid * spacing + capScale / 2;
    const rowWidth = rowRight - rowLeft;

    catmull(CAM_POS, progress + 1, camPos);
    catmull(CAM_LOOK, progress + 1, camLook);
    if (camera.aspect < 0.8) {
      camPos.z *= 1.5;
      camPos.y += 0.42;
      camPos.x *= 0.86;
    } else if (camera.aspect < 1.2) {
      camPos.z *= 1.16;
    }

    if (macroW > 0) {
      const mp = MACRO_POS[chapter] ?? MACRO_POS[0]!;
      const ml = MACRO_LOOK[chapter] ?? MACRO_LOOK[0]!;
      macroPos.set(phone ? mp[0] * 0.64 : mp[0], mp[1] + (phone ? 0.3 : 0), mp[2]);
      macroLook.set(ml[0], ml[1], ml[2]);
      camPos.lerp(macroPos, macroW);
      camLook.lerp(macroLook, macroW);
      fog.near = lerp(12, 8.2, macroW);
      fog.far = lerp(31, 22, macroW);
    } else {
      fog.near = 12;
      fog.far = 31;
    }

    const travelArc = Math.sin(progress * Math.PI) * 0.58 * (1 - macroW * 0.6);
    const holdDir = chapter % 2 === 0 ? 1 : -1;
    const holdSlide = hero ? 0 : clamp(macroD, -0.24, 0.24) * 1.25 * holdDir * macroW;
    camPos.x += travelArc + holdSlide;
    camLook.x -= travelArc * 0.32 + holdSlide * 0.28;
    camPos.y += Math.abs(Math.sin(progress * Math.PI)) * 0.14 * (1 - macroW);

    const nextFov = baseFov - macroW * 2.2 + clamp(Math.abs(velocity) * 4.5, 0, 2.0);
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    if (lift > 0.02) {
      const hFov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      const rowMidX = (rowLeft + rowRight) / 2;
      const needed =
        0.58 + (rowWidth / 2 + Math.abs(rowMidX - camLook.x) + 0.16) / Math.tan(hFov / 2);
      if (camPos.z < needed) camPos.z = lerp(camPos.z, needed, lift);
    }

    if (introT < 1) {
      const dolly = smoother(clamp(introT / 0.45));
      macroPos.lerpVectors(introPos, introArcPos, dolly);
      macroLook.copy(introLook);
      camPos.lerpVectors(macroPos, camPos, crane);
      camLook.lerpVectors(macroLook, camLook, crane);
    }

    parallax.x = lerp(parallax.x, parallax.tx, 0.1);
    parallax.y = lerp(parallax.y, parallax.ty, 0.1);
    camera.position.set(camPos.x + parallax.x * 0.3, camPos.y - parallax.y * 0.18, camPos.z);
    camera.lookAt(camLook.x + parallax.x * 0.12, camLook.y - parallax.y * 0.07, camLook.z);
    camera.rotateZ(clamp(velocity * -0.05, -0.025, 0.025));

    screenStreakMat.opacity = 0.08 + clamp(Math.abs(camera.position.x) / 5, 0, 1) * 0.12;
    glassStreakMat.opacity = 0.12 + clamp((camera.position.x + 3) / 7, 0, 1) * 0.14;
    glassStreak.position.z = clamp(camera.position.x * -0.09, -0.45, 0.45);

    // Monitor photo crossfade (redraws only inside 600ms swap window)
    if (chapter !== screenChapter) {
      prevScreenChapter = screenChapter;
      screenChapter = chapter;
      screenChangedAt = now;
    }
    const fadeBucket = Math.min(12, Math.floor((now - screenChangedAt) / 48));
    const screenKey = `${screenChapter}|${fadeBucket}`;
    if (screenKey !== lastScreenKey) {
      lastScreenKey = screenKey;
      drawScreen(now);
    }

    const transitionFlash = bump(clamp((Math.abs(progress - center) - 0.3) / 0.2));
    screenGlow.intensity = 3.2 + transitionFlash * 1.4;
    spillMat.opacity = 0.1 + transitionFlash * 0.05;

    if (chapter !== chapterShown) {
      chapterShown = chapter;
      printSwapAt = now;
      let bIndex = opts.chapterPhotoB[chapter] ?? 4;
      if (bIndex === 5 && !spotlight) bIndex = 1;
      setPrint(prints[0]!, opts.chapterPhoto[chapter] ?? 0);
      setPrint(prints[1]!, bIndex);
      prints[0]!.group.userData.photoIndex = prints[0]!.index;
      prints[1]!.group.userData.photoIndex = prints[1]!.index;
    }
    const swapLift = bump(clamp((now - printSwapAt) / 620));
    prints.forEach((print, i) => {
      print.group.position.y = print.baseY + swapLift * 0.15;
      print.group.rotation.z = print.baseRotZ + swapLift * (i === 0 ? 0.04 : -0.04);
    });

    // Keyword caps
    const mid = rowMid;
    const pressStep = 0.3 / Math.max(1, word.length - 1);
    const seen = new Map<string, number>();
    let pressAvg = 0;
    const boardMods = new Map<number, { dip: number; scale: number }>();
    const addBoardMod = (index: number, dip: number, scale: number) => {
      const prev = boardMods.get(index);
      boardMods.set(index, {
        dip: Math.max(prev?.dip ?? 0, dip),
        scale: Math.min(prev?.scale ?? 1, scale),
      });
    };

    kwCaps.forEach((cap, i) => {
      const letter = word[i];
      cap.group.visible = !!letter && lift > 0.015;
      if (!letter) {
        cap.shadow.visible = false;
        cap.underglow.visible = false;
        return;
      }
      assignKwCap(cap, letter);
      const occ = seen.get(letter) ?? 0;
      seen.set(letter, occ + 1);
      const home = capHome.get(letter) ?? new THREE.Vector3(0, 0.3, 1.22);
      const prof = ROW_PROFILE[capRowByLetter.get(letter) ?? 2] ?? ROW_PROFILE[2]!;
      const slotX = rowCenterX + (i - mid) * spacing;
      const scrollPress = hero ? 0 : bump((progress - (center - 0.2 + i * pressStep)) / 0.1);
      const manualAt = presses.get(i);
      const manualPress = manualAt ? bump((now - manualAt) / 400) : 0;
      const introPress = hero && introT < 1 ? bump((introT - (0.18 + i * 0.06)) / 0.09) : 0;
      const press = Math.max(scrollPress, manualPress, introPress);
      pressAvg += press / Math.max(1, word.length);

      const boardIndex = capIndexByLetter.get(letter);
      if (boardIndex !== undefined && occ === 0) {
        if (lift > 0.015) addBoardMod(boardIndex, lift * 0.1, Math.max(0.001, 1 - lift));
        else if (press > 0) addBoardMod(boardIndex, press * 0.07, 1);
      }
      const arc = (1 - (mid > 0 ? ((i - mid) / mid) ** 2 : 0)) * 0.045;
      cap.group.position.set(
        lerp(home.x + occ * 0.06 * lift, slotX, lift),
        lerp(home.y, 1.06 + arc, lift) - press * 0.11 * lift,
        lerp(home.z + occ * 0.05 * lift, 0.58 + Math.abs(i - mid) * 0.018, lift),
      );
      const sx = lerp(capFootD, capScale, lift);
      cap.group.scale.set(
        sx,
        lerp(0.36 * prof.h, capScale * 0.88, lift),
        lerp(capFootD, capScale, lift),
      );
      cap.group.rotation.set(
        lerp(prof.tilt, 0.66, lift) - press * 0.08 * lift,
        lerp(0, (i - mid) * -0.045, lift),
        lerp(0, (i - mid) * 0.012, lift),
      );
      cap.mat.emissive.set("#1d7a3f");
      cap.mat.emissiveIntensity = press * 0.14 * lift;
      const glow = cap.group.userData.glow as THREE.Mesh;
      (glow.material as THREE.MeshBasicMaterial).opacity = (0.06 + press * 0.26) * lift;

      const poolVisible = lift > 0.02;
      cap.shadow.visible = poolVisible;
      cap.underglow.visible = poolVisible;
      cap.shadow.position.set(
        cap.group.position.x - Math.sign(key.position.x || 1) * 0.1 * lift,
        0.314,
        cap.group.position.z + 0.16,
      );
      cap.shadow.scale.set(capScale * (1.65 + lift * 0.45), capScale * (1.08 + lift * 0.3), 1);
      cap.shadowMat.opacity = 0.38 * lift * (1 - press * 0.22);
      cap.underglow.position.set(cap.group.position.x, 0.318, cap.group.position.z + 0.1);
      cap.underglow.scale.set(capScale * (1.5 + lift * 0.35), capScale * (1 + lift * 0.25), 1);
      cap.underglowMat.opacity = (0.1 + press * 0.3) * lift;
      cap.group.userData.kwIndex = i;
    });

    (glowPlane.material as THREE.MeshBasicMaterial).opacity = 0.07 + accent * 0.03 + pressAvg * 0.08;
    keyGlowMat.opacity =
      (introT < 1 ? smoother(clamp((introT - 0.06) / 0.35)) * 0.32 : 0.32) + pressAvg * 0.2;
    (kbHalo.material as THREE.MeshBasicMaterial).opacity = 0.05 + accent * 0.04 + pressAvg * 0.1;
    rowGlows.forEach((strip, r) => {
      const ignite = introT < 1 ? bump(clamp((introT - (0.04 + r * 0.05)) / 0.14)) : 0;
      const settled = introT < 1 ? smoother(clamp((introT - (0.04 + r * 0.05)) / 0.18)) * 0.11 : 0.08;
      (strip.material as THREE.MeshBasicMaterial).opacity = settled + ignite * 0.42 + pressAvg * 0.05;
    });

    // Finale ENTER cap
    const enterLift = smoother(clamp((progress - 3.48) / 0.34));
    const enterPress = Math.max(
      bump((progress - 3.88) / 0.12),
      presses.has(99) ? bump((now - (presses.get(99) ?? 0)) / 400) : 0,
    );
    enterCap.group.visible = enterLift > 0.01;
    if (enterBoardIndex >= 0 && enterLift > 0.01) {
      addBoardMod(enterBoardIndex, enterLift * 0.1, Math.max(0.001, 1 - enterLift));
    }
    enterCap.group.position.set(
      lerp(1.9, enterCenterX, enterLift),
      lerp(0.3, 1.06, enterLift) - enterPress * 0.11 * enterLift,
      lerp(1.22, 0.58, enterLift),
    );
    enterCap.group.scale.set(
      lerp(capFootW(2.25), enterWidth, enterLift),
      lerp(0.36 * 0.97, capScale * 0.88, enterLift),
      lerp(capFootD, capScale, enterLift),
    );
    enterCap.group.rotation.set(lerp(0.03, 0.66, enterLift) - enterPress * 0.08 * enterLift, 0, 0);
    enterCap.mat.emissive.set("#14532d");
    enterCap.mat.emissiveIntensity = enterPress * 0.14;
    const enterGlow = enterCap.group.userData.glow as THREE.Mesh;
    (enterGlow.material as THREE.MeshBasicMaterial).opacity = (0.08 + enterPress * 0.28) * enterLift;
    enterCap.shadow.visible = enterLift > 0.02;
    enterCap.underglow.visible = enterLift > 0.02;
    enterCap.shadow.position.set(
      enterCap.group.position.x - Math.sign(key.position.x || 1) * 0.1 * enterLift,
      0.314,
      enterCap.group.position.z + 0.16,
    );
    enterCap.shadow.scale.set(enterWidth * 1.55, capScale * (1.08 + enterLift * 0.3), 1);
    enterCap.shadowMat.opacity = 0.38 * enterLift * (1 - enterPress * 0.22);
    enterCap.underglow.position.set(enterCap.group.position.x, 0.318, enterCap.group.position.z + 0.1);
    enterCap.underglow.scale.set(enterWidth * 1.42, capScale * (1 + enterLift * 0.25), 1);
    enterCap.underglowMat.opacity = (0.12 + enterPress * 0.3) * enterLift;
    enterCap.group.userData.kwIndex = 99;

    if (basePress) {
      const t = (now - basePress.start) / 400;
      if (t >= 1) basePress = null;
      else addBoardMod(basePress.index, bump(t) * 0.07, 1);
    }
    if (boardTouched.size > 0 || boardMods.size > 0) {
      boardTouched.forEach((index) => setCapMatrix(index));
      boardTouched.clear();
      boardMods.forEach((mod, index) => {
        setCapMatrix(index, mod.dip, mod.scale);
        boardTouched.add(index);
      });
      caps.instanceMatrix.needsUpdate = true;
    }

    // Subtle fan spin, shaft dust, and mug steam while frames are rendering
    const spin = Math.min(dt, 50) * 0.011 * (0.4 + introT * 0.6);
    fans.forEach((fan, i) => {
      fan.rotation.z -= spin * (1 + i * 0.12);
    });
    dust.position.set(
      Math.sin(now * 0.00011) * 0.32,
      Math.sin(now * 0.00017 + 1.3) * 0.14,
      Math.cos(now * 0.00009) * 0.18,
    );
    dust.scale.x = shaftX < 0 ? 1 : -1;
    (dust.material as THREE.PointsMaterial).opacity =
      shaftOp * 2.5 * clamp((introT - 0.15) / 0.25) * (1 - macroW * 0.45);
    steamSprites.forEach((sprite, i) => {
      const phase = (now * 0.00016 + i / 3) % 1;
      sprite.position.set(
        Math.sin(now * 0.0011 + i * 2.1) * 0.045 * phase,
        0.58 + phase * 0.72,
        0,
      );
      sprite.scale.set(0.16 + phase * 0.16, 0.38 + phase * 0.28, 1);
      const mat = sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.sin(phase * Math.PI) * 0.13 * clamp((introT - 0.2) / 0.3);
    });

    // Only refresh the expensive 2048px soft shadow map when key light moves or first frame
    if (shadowDirty) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowKeyPos.copy(key.position);
      shadowDirty = false;
    }
    renderer.render(scene, camera);
  };

  function frame(now: number) {
    raf = 0;
    if (disposed || !isActive) return;
    const dt = lastFrameAt ? now - lastFrameAt : 16;
    lastFrameAt = now;

    // Gentle adaptive DPR downgrade only under sustained frame drops
    if (dt > 28 && dt < 90) slowFrames += 1;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 28 && dprTier < dprTiers().length - 1 && now - lastDropAt > 3000) {
      dprTier += 1;
      lastDropAt = now;
      slowFrames = 0;
      applySize();
    }

    try {
      update(now, dt);
    } catch {
      opts.onPaused();
      return;
    }

    if (!readySent) {
      readySent = true;
      opts.onReady();
    }

    const introActive = !bootSkipped && now - bootStart < 1950;
    const screenActive = now - screenChangedAt < 650;
    const parallaxActive =
      Math.abs(parallax.tx - parallax.x) > 0.004 || Math.abs(parallax.ty - parallax.y) > 0.004;

    if (now < animUntil || introActive || screenActive || parallaxActive) {
      raf = requestAnimationFrame(frame);
    } else {
      lastFrameAt = 0;
    }
  }

  // Click polaroid or keyword cap
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = 0;
  let downX = 0;
  let downY = 0;

  const pick = (clientX: number, clientY: number) => {
    const rect = cachedRect ?? canvas.getBoundingClientRect();
    cachedRect = rect;
    pointer.set(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const targets: THREE.Object3D[] = [
      ...prints.map((p) => p.group),
      ...kwCaps.filter((c) => c.group.visible).map((c) => c.group),
      ...(enterCap.group.visible ? [enterCap.group] : []),
    ];
    const hits = raycaster.intersectObjects(targets, true);
    let obj: THREE.Object3D | null = hits[0]?.object ?? null;
    while (obj) {
      if (typeof obj.userData.photoIndex === "number") return { photo: obj.userData.photoIndex as number };
      if (typeof obj.userData.kwIndex === "number") return { kw: obj.userData.kwIndex as number };
      obj = obj.parent;
    }
    return null;
  };

  const onPointerDown = (e: PointerEvent) => {
    downAt = performance.now();
    downX = e.clientX;
    downY = e.clientY;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (performance.now() - downAt > 450) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 9) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    if (typeof hit.photo === "number") opts.onPhoto(hit.photo);
    else if (typeof hit.kw === "number") {
      presses.set(hit.kw, performance.now());
      requestRender(460);
    }
  };
  let hoverAt = 0;
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !isActive) return;
    const rect = cachedRect ?? canvas.getBoundingClientRect();
    parallax.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    parallax.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    requestRender(120);
    const t = performance.now();
    if (t - hoverAt > 120) {
      hoverAt = t;
      canvas.style.cursor = pick(e.clientX, e.clientY) ? "pointer" : "";
    }
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    opts.onPaused();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointermove", onPointerMove, { passive: true });
  canvas.addEventListener("webglcontextlost", onContextLost);

  setPrint(prints[0]!, opts.chapterPhoto[0] ?? 0);
  let initialB = opts.chapterPhotoB[0] ?? 4;
  if (initialB === 5 && !spotlight) initialB = 1;
  setPrint(prints[1]!, initialB);
  prints[0]!.group.userData.photoIndex = prints[0]!.index;
  prints[1]!.group.userData.photoIndex = prints[1]!.index;

  requestRender(opts.boot ? 2000 : 120);

  return {
    setProgress(pos: number, vel = 0) {
      progress = clamp(pos, -1, 4);
      velocity = vel;
      // Render immediately inline with Home.tsx's rAF so DOM & 3D are locked 1:1
      if (isActive && !disposed) {
        update(performance.now(), 16);
      }
    },
    setActive(active: boolean) {
      isActive = active;
      if (!active) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        lastFrameAt = 0;
      } else {
        applySize();
        requestRender(80);
      }
    },
    skipIntro() {
      bootSkipped = true;
      requestRender(80);
    },
    pressHero(letterIndex: number) {
      presses.set(letterIndex, performance.now());
      requestRender(460);
    },
    pressLetter(letter: string) {
      const chapter = clamp(Math.round(progress), 0, 4);
      const word = progress < -0.45 ? "CSEC" : (WORDS[chapter] ?? "CSEC");
      const idx = word.indexOf(letter.toUpperCase());
      if (idx >= 0) {
        presses.set(idx, performance.now());
      } else {
        const capIndex = capIndexByLetter.get(letter.toUpperCase());
        if (capIndex !== undefined) basePress = { index: capIndex, start: performance.now() };
      }
      requestRender(460);
    },
    setSpotlight(visible: boolean) {
      spotlight = visible;
      chapterShown = -1;
      requestRender(160);
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            const stdMat = m as THREE.MeshStandardMaterial;
            stdMat.map?.dispose();
            stdMat.bumpMap?.dispose();
            stdMat.emissiveMap?.dispose();
            m.dispose();
          });
        }
      });
      kwTexCache.forEach(({ tex, bumpTex }) => {
        tex.dispose();
        bumpTex.dispose();
      });
      printTextures.forEach((t) => t.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
