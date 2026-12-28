// THE KEYBOARD WRITES THE SITE: the realistic three.js desk.
//
// This is the restored last realistic 3D version: photographic room
// plates (DOM layers in Home.tsx, crossfaded in sync) behind a PBR
// desk PC built in code. Aluminium mechanical keyboard with bevelled,
// dished, legend-bearing keycaps, a monitor showing the club's real
// photos under a terminal UI, a glass tower with spinning fans and a
// lit interior, an ergonomic mouse, braided cables, and two physical
// polaroid prints that swap per chapter and open on tap. One master
// scroll timeline moves the camera side to side and up and down
// through five rooms while keyword keycaps lift off the board,
// decline toward the camera and press in sequence (CSEC, ETCPC,
// BUILD, EVENTS, ASTU + ENTER).
//
// Smoothness lessons kept, without downgrading the visuals: the
// engine is a deferred dynamic import that builds behind the HTML
// opening, rendering happens on demand (scroll, press, intro) and
// sleeps when settled, pixel ratio is capped and adapts down under
// load, plates are compressed responsive WebP, and there is one
// shadow-casting light with a tight frustum. No mode switch, no
// frame-rate readout, one experience on every device.
//
// Realism and cinema pass: plate-matched IBL per room with a soft
// window key, gentle rim, neutral monitor spill pool on the desk,
// additive halo sprites instead of a bloom chain, anisotropic
// brushed aluminium, PBT grain and edge wear on caps, fan motion
// blur discs, glass and screen reflection streaks that parallax
// with the camera, polaroid clearcoat sheen, contact pools under
// prints and mug, dust drifting as one cloud (no per-point
// rewrite), a longer lens on the macro dive with a velocity FOV
// kick and camera roll that settle, and letterbox bars plus a
// rack-focus vignette in the DOM on the same timeline.
//
// Seated-at-start pass: no key floats in the hero or boot. Every
// cap sits in the board with a real gap to its neighbours, switch
// housings and stems visible in the gaps, backlight seeping
// through. Lifting happens only at the chapter zoom beat, and the
// lifted cap leaves an empty socket behind. The board is a true
// 15-unit layout with sculpted row profiles. Rooms read sharper
// with a window light patch on the desk and a floor shadow
// grounding the whole setup in the plate.
//
// Wider-gap pass: caps carry a constant wide channel on every
// side (the same absolute gap around a 1u cap and the spacebar,
// the way a real board is cut), with a contact-shadow pool and a
// per-key backlight seep inside the channel, taller straight cap
// skirt walls, a stepped case bezel with slotted screws, and a
// plugged USB-C connector. The camera tracks laterally in arcs
// between chapters and slides across the keys during each macro
// hold, so no chapter is a static frontal shot.
//
// Spaced keyword pass: the lifted caps themselves now stand apart
// with clear air between letters, C   S   E   C and E V E N T S,
// never touching or overlapping on a phone. Those caps get a
// dedicated detailed moulding: thick underside walls, a deeper
// sculpted dish, legend relief in the bump map, side-wall shading,
// room reflections, a contact shadow and backlight pool on the
// board under every letter. The seated board gaps stay as they are.
//
// Second pass, new levers only: volumetric-feeling light shafts
// from the window side of each room with the dust living inside
// them, foreground out-of-focus shapes at the frame edges during
// chapter travel (DOM, transform and opacity only), a living
// monitor (terminal typing, cursor blink, photo crossfade, a
// short flicker on chapter change, all redrawn only inside that
// window), mug steam sprites, and micro detail at macro distance:
// switch housings in the cap gaps, USB-C port, case seam, webcam,
// tower power cables and SSD, mouse DPI and side buttons with a
// treaded wheel, notebook spiral and elastic, sticky-note writing.
// Every addition is a static mesh, an additive plane, or a sprite;
// the render loop still sleeps when the scroll settles.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type SceneRoute = "home" | "work" | "events" | "partner" | "admin";

export interface SceneHandle {
  setProgress: (pos: number, vel?: number) => void;
  setVisible: (visible: boolean) => void;
  setRoutePose: (route: SceneRoute) => void;
  pressHero: (letterIndex: number) => void;
  pressLetter: (letter: string) => void;
  typeKey: (key: string) => "work" | "events" | "partner" | "admin" | null;
  setSpotlight: (visible: boolean) => void;
  skipIntro: () => void;
  dispose: () => void;
}

export interface SceneOptions {
  photos: Array<{ src: string; caption: string }>;
  chapterPhoto: number[];
  chapterPhotoB: number[];
  spotlightVisible: boolean;
  /** Small plate per room, wrapped into the IBL environment. */
  roomPlates: string[];
  /** Photographic material scans: oak, woven fabric, matte ABS. */
  textures: { oak: string; fabric: string; abs: string };
  /** Play the 3D boot sequence (macro keycap to hero crane). */
  boot: boolean;
  onReady: () => void;
  onPhoto: (index: number) => void;
  onPaused: () => void;
  onKeyPress?: (letterIndex: number, accent?: boolean) => void;
  onHoverTarget?: (label: string | null) => void;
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
const bump = (t: number) => {
  const x = clamp(t);
  return Math.sin(x * Math.PI);
};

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

// Deterministic pseudo-random for texture grain (stable between loads).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function brushedTexture(base: string, streak: string): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const rand = rng(991);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = rand() * w;
      ctx.strokeStyle = streak;
      ctx.globalAlpha = 0.035 + rand() * 0.1;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, rand() * h * 0.4);
      ctx.lineTo(x + (rand() - 0.5) * 3, h * (0.6 + rand() * 0.4));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

function noiseTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = rng(517);
    for (let i = 0; i < data.length; i += 4) {
      const v = 104 + Math.floor(rand() * 48);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function plasterTexture(rBase = 34, gBase = 37, bBase = 41, variance = 14): THREE.CanvasTexture {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = rng(3031);
    for (let i = 0; i < data.length; i += 4) {
      const n = Math.floor((rand() - 0.5) * variance);
      data[i] = clamp(rBase + n, 0, 255);
      data[i + 1] = clamp(gBase + n, 0, 255);
      data[i + 2] = clamp(bBase + n, 0, 255);
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}

function macroRoughnessTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = rng(9041);
    for (let i = 0; i < data.length; i += 4) {
      const v = 132 + Math.floor((rand() - 0.5) * 44);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Soft macro sheen clouds (trowelled plaster, worn desk polish, resin floor).
    for (let i = 0; i < 24; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rad = 28 + rand() * 58;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      const tone = 85 + Math.floor(rand() * 100);
      g.addColorStop(0, `rgba(${tone},${tone},${tone},0.34)`);
      g.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  });
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function perforatedTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 1024, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#454c53");
    grad.addColorStop(0.5, "#2e3339");
    grad.addColorStop(1, "#20242a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Vertical brushing so the front catches the window light.
    const brush = rng(733);
    for (let i = 0; i < 900; i++) {
      const x = brush() * w;
      ctx.strokeStyle = brush() > 0.5 ? "rgba(220,230,238,0.10)" : "rgba(0,0,0,0.16)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, brush() * h * 0.3);
      ctx.lineTo(x + (brush() - 0.5) * 2, h * (0.65 + brush() * 0.35));
      ctx.stroke();
    }
    // Mesh intake holes.
    for (let y = 150; y < h - 90; y += 13) {
      for (let x = 34; x < w - 30; x += 13) {
        ctx.fillStyle = "rgba(0,0,0,0.58)";
        ctx.beginPath();
        ctx.arc(x + ((y / 13) % 2) * 6, y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.beginPath();
        ctx.arc(x + ((y / 13) % 2) * 6, y - 2.6, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Power ring + front IO labels.
    ctx.strokeStyle = "rgba(61,255,122,0.9)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(74, 74, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(220,228,220,0.75)";
    ctx.font = "700 25px 'JetBrains Mono', monospace";
    ctx.fillText("USB-C   USB   AUDIO", 140, 84);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(150, 34, 74, 20);
    ctx.fillRect(248, 34, 74, 20);
    ctx.fillRect(346, 34, 74, 20);
    ctx.fillStyle = "rgba(220,228,220,0.5)";
    ctx.font = "900 34px Archivo, sans-serif";
    ctx.fillText("CSEC", 36, h - 38);
  });
}

function moboTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 640, (ctx, w, h) => {
    const rand = rng(4242);
    ctx.fillStyle = "#10151a";
    ctx.fillRect(0, 0, w, h);
    // Circuit traces.
    for (let i = 0; i < 190; i++) {
      ctx.strokeStyle = rand() > 0.24 ? "rgba(70,120,110,0.5)" : "rgba(61,255,122,0.4)";
      ctx.lineWidth = 1.6;
      let x = rand() * w;
      let y = rand() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        if (rand() > 0.5) x += (rand() - 0.5) * 180;
        else y += (rand() - 0.5) * 180;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(200,215,200,0.7)";
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chip packages + capacitors.
    for (let i = 0; i < 26; i++) {
      const x = rand() * (w - 70);
      const y = rand() * (h - 50);
      ctx.fillStyle = "#1b222a";
      ctx.fillRect(x, y, 26 + rand() * 54, 18 + rand() * 34);
      ctx.strokeStyle = "rgba(160,180,170,0.35)";
      ctx.strokeRect(x, y, 26 + rand() * 54, 18 + rand() * 34);
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = rand() > 0.5 ? "#39424c" : "#6b5636";
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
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

// Bevelled, dished keycap: a loft of rounded-rect rings shrinking
// toward a depressed top, the way a real PBT cap is moulded. The
// detailed variant is only for the lifted keyword caps at macro
// distance: rounder corners, a straighter thick skirt, a stepped
// shoulder bevel and a deeper sculpted dish.
function keycapGeometry(detailed = false): THREE.BufferGeometry {
  const per: Array<[number, number]> = [];
  const corner = detailed ? 0.135 : 0.11;
  const seg = detailed ? 9 : 5;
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
  // Underside lip, straight skirt, bevelled shoulder, dished top:
  // the profile a moulded PBT cap actually has, so the gap between
  // neighbouring caps shows skirt, shadow and switch housing.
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
// A true 15-unit board: every row sums to 15, so both edges line
// up flush the way a machined case demands, and modifier widths
// match a real ANSI layout (TAB 1.5, CAPS 1.75, ENTER 2.25,
// SHIFT 2.25 and 2.75, spacebar 6.25).
const LAYOUT: KeyDef[][] = [
  [K("ESC"), K("1", 1, "!"), K("2", 1, "@"), K("3", 1, "#"), K("4", 1, "$"), K("5", 1, "%"), K("6", 1, "^"), K("7", 1, "&"), K("8", 1, "*"), K("9", 1, "("), K("0", 1, ")"), K("-", 1, "_"), K("=", 1, "+"), { label: "⌫", w: 2 }],
  [{ label: "TAB", w: 1.5 }, K("Q"), K("W"), K("E"), K("R"), K("T"), K("Y"), K("U"), K("I"), K("O"), K("P"), K("[", 1, "{"), K("]", 1, "}"), { label: "\\", w: 1.5, sub: "|" }],
  [{ label: "CAPS", w: 1.75 }, K("A"), K("S"), K("D"), K("F"), K("G"), K("H"), K("J"), K("K"), K("L"), K(";", 1, ":"), K("'", 1, '"'), { label: "ENTER", w: 2.25, green: true }],
  [{ label: "SHIFT", w: 2.25 }, K("Z"), K("X"), K("C"), K("V"), K("B"), K("N"), K("M"), K(",", 1, "<"), K(".", 1, ">"), K("/", 1, "?"), { label: "SHIFT", w: 2.75 }],
  [{ label: "CTRL", w: 1.25 }, { label: "WIN", w: 1.25 }, { label: "ALT", w: 1.25 }, { label: "CSEC", w: 6.25 }, { label: "ALT", w: 1.25 }, { label: "FN", w: 1.25 }, { label: "MENU", w: 1.25 }, { label: "CTRL", w: 1.25 }],
];
// Sculpted row profile, Cherry style: number row tall and raked
// back, home row low and near flat, bottom row tipped toward the
// typist. Tilt in radians, height scale, seat height offset.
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
    grad.addColorStop(0, "#55e58c");
    grad.addColorStop(0.55, "#27c463");
    grad.addColorStop(1, "#178a44");
  } else {
    // Neutral graphite PBT: dark enough for white legends to stay
    // crisp at macro distance, lifted off pure black so the cap
    // sides still model in a bright room.
    grad.addColorStop(0, "#424a52");
    grad.addColorStop(0.5, "#2f353c");
    grad.addColorStop(1, "#20242a");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, size, size);
  // Skirt shading at the cell edge: the planar UV wraps this rim
  // down the cap sides, so each cap reads as a separate moulded
  // piece with a shadowed skirt inside the gap.
  const skirt = ctx.createLinearGradient(x, y, x, y + size);
  skirt.addColorStop(0, "rgba(255,255,255,0.10)");
  skirt.addColorStop(0.16, "rgba(255,255,255,0)");
  skirt.addColorStop(0.82, "rgba(0,0,0,0)");
  skirt.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = skirt;
  ctx.fillRect(x, y, size, size);
  // Side walls: the planar UV wraps the left and right cell edges
  // down the cap flanks, so darkening both edges models the
  // straight skirt wall standing in the gap, and a hairline of
  // light just inside the top and left rim reads as the bevel
  // catching the window.
  const walls = ctx.createLinearGradient(x, 0, x + size, 0);
  walls.addColorStop(0, "rgba(0,0,0,0.52)");
  walls.addColorStop(0.07, "rgba(0,0,0,0.2)");
  walls.addColorStop(0.17, "rgba(0,0,0,0)");
  walls.addColorStop(0.83, "rgba(0,0,0,0)");
  walls.addColorStop(0.93, "rgba(0,0,0,0.2)");
  walls.addColorStop(1, "rgba(0,0,0,0.52)");
  ctx.fillStyle = walls;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = green ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.2)";
  ctx.fillRect(x + size * 0.045, y + size * 0.04, size * 0.91, Math.max(1.2, size * 0.013));
  ctx.fillStyle = green ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.11)";
  ctx.fillRect(x + size * 0.04, y + size * 0.045, Math.max(1.2, size * 0.013), size * 0.91);
  ctx.strokeStyle = green ? "rgba(4,40,18,0.45)" : "rgba(0,0,0,0.5)";
  ctx.lineWidth = Math.max(2, size * 0.03);
  ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, size - ctx.lineWidth, size - ctx.lineWidth);
  // PBT grain: deterministic speckle, stable between loads, so
  // macro caps have a moulded texture instead of flat paint.
  let seed = 17;
  for (const ch of label) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const grain = rng(seed);
  for (let i = 0; i < size * 3.2; i++) {
    const gx = x + grain() * size;
    const gy = y + grain() * size;
    ctx.fillStyle = grain() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.085)";
    ctx.fillRect(gx, gy, 1.1, 1.1);
  }
  // Dished top: inset rounded rect, lighter centre, shaded rim.
  const inset = size * 0.09;
  const dish = ctx.createRadialGradient(
    x + size / 2, y + size * 0.44, size * 0.08,
    x + size / 2, y + size / 2, size * 0.62,
  );
  dish.addColorStop(0, green ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.14)");
  dish.addColorStop(0.75, "rgba(255,255,255,0)");
  dish.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.fillStyle = dish;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, size - inset * 2, size - inset * 2, size * 0.13);
  ctx.fill();
  ctx.strokeStyle = green ? "rgba(4,40,18,0.4)" : "rgba(255,255,255,0.13)";
  ctx.lineWidth = Math.max(1.4, size * 0.012);
  ctx.stroke();
  // Legend, double-shot moulded look: a dark underlay offset by a
  // hair gives the glyph a crisp embossed edge at macro distance.
  // Wide caps pre-compress the legend horizontally so ENTER and
  // SHIFT print at true proportions instead of stretching.
  // Placement follows real printed caps: letters upper-centre,
  // modifiers bottom-left, dual legends stacked.
  ctx.textBaseline = "middle";
  const legend = (text: string, lx: number, ly: number, align: CanvasTextAlign = "center") => {
    ctx.save();
    ctx.translate(x + size / 2, 0);
    ctx.scale(1 / width, 1);
    ctx.translate(-(x + size / 2), 0);
    ctx.textAlign = align;
    ctx.fillStyle = green ? "rgba(4,40,18,0.5)" : "rgba(0,0,0,0.6)";
    ctx.fillText(text, lx, ly - size * 0.011);
    ctx.fillStyle = green ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.3)";
    ctx.fillText(text, lx, ly + size * 0.013);
    ctx.fillStyle = green ? "#052e16" : "#f4f8f2";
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
    // Homing bars on F and J, felt before they are seen.
    if (label === "F" || label === "J") {
      ctx.fillStyle = "rgba(244,248,242,0.75)";
      ctx.beginPath();
      ctx.roundRect(x + size * 0.36, y + size * 0.78, size * 0.28, size * 0.045, size * 0.02);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(x + size * 0.36, y + size * 0.825, size * 0.28, size * 0.018);
    }
  } else if (label === "CSEC") {
    // Spacebar: a quiet engraved wordmark, not a billboard.
    ctx.font = `900 ${size * 0.3}px Archivo, sans-serif`;
    ctx.globalAlpha = 0.5;
    legend(label, x + size / 2, y + size * 0.52);
    ctx.globalAlpha = 1;
  } else if (label === "ENTER" || label === "ESC") {
    const fs = label.length > 4 ? size * 0.2 : size * 0.22;
    ctx.font = `700 ${fs}px 'JetBrains Mono', monospace`;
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
  // Edge wear: the front rim polishes lighter where thumbs land.
  const wear = ctx.createLinearGradient(x, y + size * 0.78, x, y + size);
  wear.addColorStop(0, "rgba(255,255,255,0)");
  wear.addColorStop(1, green ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.10)");
  ctx.fillStyle = wear;
  ctx.fillRect(x, y + size * 0.78, size, size * 0.22);
  // Wear: faint shine where fingers land.
  const shine = ctx.createRadialGradient(
    x + size * 0.42, y + size * 0.4, 2, x + size * 0.42, y + size * 0.4, size * 0.4,
  );
  shine.addColorStop(0, "rgba(255,255,255,0.10)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(x, y, size, size);
}

// Shared fast pixel-buffer PBT grain overlays (built once via
// Uint8ClampedArray so pre-baking keyword caps takes <4ms total).
let pbtGrainTile: HTMLCanvasElement | null = null;
let pbtBumpTile: HTMLCanvasElement | null = null;
function ensurePbtTiles(size: number) {
  if (!pbtGrainTile || pbtGrainTile.width !== size) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const gctx = c.getContext("2d");
    if (gctx) {
      const img = gctx.createImageData(size, size);
      const data = img.data;
      const rand = rng(811);
      for (let i = 0; i < data.length; i += 4) {
        const v = rand();
        if (v > 0.72) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
          data[i + 3] = 11;
        } else if (v < 0.28) {
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
          data[i + 3] = 18;
        }
      }
      gctx.putImageData(img, 0, 0);
    }
    pbtGrainTile = c;
  }
  if (!pbtBumpTile || pbtBumpTile.width !== size) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const bctx = c.getContext("2d");
    if (bctx) {
      const img = bctx.createImageData(size, size);
      const data = img.data;
      const rand = rng(1297);
      for (let i = 0; i < data.length; i += 4) {
        const v = 108 + Math.floor(rand() * 44);
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      bctx.putImageData(img, 0, 0);
    }
    pbtBumpTile = c;
  }
}

// Macro finish for the lifted keyword caps only, painted over the
// shared cap face at 512px: denser PBT grain, a window sheen across
// the dish, darker straight side walls, and a second legend pass
// with a soft shadow so the print sits in the plastic, not on it.
function drawKeywordCapFinish(
  ctx: CanvasRenderingContext2D,
  size: number,
  label: string,
  green: boolean,
) {
  ensurePbtTiles(size);
  if (pbtGrainTile) ctx.drawImage(pbtGrainTile, 0, 0);
  // Straight skirt walls: the planar UV wraps the cell edges down
  // the flanks, so the outer bands model the thick wall in shadow
  // while a narrow bevel line just inside catches the room light.
  const wallL = ctx.createLinearGradient(0, 0, size * 0.2, 0);
  wallL.addColorStop(0, "rgba(0,0,0,0.58)");
  wallL.addColorStop(0.45, "rgba(0,0,0,0.24)");
  wallL.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = wallL;
  ctx.fillRect(0, 0, size * 0.2, size);
  const wallR = ctx.createLinearGradient(size, 0, size * 0.8, 0);
  wallR.addColorStop(0, "rgba(0,0,0,0.62)");
  wallR.addColorStop(0.45, "rgba(0,0,0,0.27)");
  wallR.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = wallR;
  ctx.fillRect(size * 0.8, 0, size * 0.2, size);
  const frontWall = ctx.createLinearGradient(0, size * 0.78, 0, size);
  frontWall.addColorStop(0, "rgba(0,0,0,0)");
  frontWall.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = frontWall;
  ctx.fillRect(0, size * 0.78, size, size * 0.22);
  ctx.strokeStyle = green ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.24)";
  ctx.lineWidth = Math.max(2, size * 0.008);
  ctx.beginPath();
  ctx.roundRect(size * 0.085, size * 0.075, size * 0.83, size * 0.83, size * 0.12);
  ctx.stroke();
  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.roundRect(size * 0.105, size * 0.105, size * 0.79, size * 0.79, size * 0.105);
  ctx.stroke();
  // Window sheen raking across the dish, strongest upper left.
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, "rgba(255,255,255,0.17)");
  sheen.addColorStop(0.34, "rgba(255,255,255,0.035)");
  sheen.addColorStop(0.62, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(size * 0.09, size * 0.09, size * 0.82, size * 0.82, size * 0.12);
  ctx.fill();
  // Legend depth: a dark seat, a hairline top light, then the print.
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (label.length === 1) {
    ctx.font = `700 ${size * 0.46}px Archivo, sans-serif`;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(label, size / 2, size * 0.468);
    ctx.fillStyle = "rgba(255,255,255,0.34)";
    ctx.fillText(label, size / 2, size * 0.452);
    ctx.fillStyle = green ? "#052e16" : "#f7faf5";
    ctx.fillText(label, size / 2, size * 0.46);
  } else {
    ctx.translate(size / 2, 0);
    ctx.scale(1 / 1.8, 1);
    ctx.translate(-size / 2, 0);
    ctx.font = `700 ${size * 0.2}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = "rgba(4,40,18,0.55)";
    ctx.fillText(label, size / 2, size * 0.508);
    ctx.fillStyle = "rgba(255,255,255,0.36)";
    ctx.fillText(label, size / 2, size * 0.492);
    ctx.fillStyle = "#052e16";
    ctx.fillText(label, size / 2, size * 0.5);
  }
  ctx.restore();
}

// Relief map for the same caps: grain, dish rim, bevel and legend
// all catch the key light as the cap declines toward the camera.
function drawKeywordCapBump(
  ctx: CanvasRenderingContext2D,
  size: number,
  label: string,
) {
  ensurePbtTiles(size);
  if (pbtBumpTile) ctx.drawImage(pbtBumpTile, 0, 0);
  else {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
  }
  ctx.strokeStyle = "#a9a9a9";
  ctx.lineWidth = size * 0.018;
  ctx.beginPath();
  ctx.roundRect(size * 0.085, size * 0.075, size * 0.83, size * 0.83, size * 0.12);
  ctx.stroke();
  ctx.strokeStyle = "#5f5f5f";
  ctx.lineWidth = size * 0.014;
  ctx.beginPath();
  ctx.roundRect(size * 0.115, size * 0.115, size * 0.77, size * 0.77, size * 0.1);
  ctx.stroke();
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (label.length === 1) {
    ctx.font = `700 ${size * 0.46}px Archivo, sans-serif`;
    ctx.fillStyle = "#565656";
    ctx.fillText(label, size / 2, size * 0.47);
    ctx.fillStyle = "#b4b4b4";
    ctx.fillText(label, size / 2, size * 0.46);
  } else {
    ctx.translate(size / 2, 0);
    ctx.scale(1 / 1.8, 1);
    ctx.translate(-size / 2, 0);
    ctx.font = `700 ${size * 0.2}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = "#565656";
    ctx.fillText(label, size / 2, size * 0.51);
    ctx.fillStyle = "#b4b4b4";
    ctx.fillText(label, size / 2, size * 0.5);
  }
  ctx.restore();
}

const SCREEN_LINES: Array<{ cmd: string; rows: Array<[string, string]>; caption: string }> = [
  { cmd: "whoami", rows: [["club", "12th year"], ["active members", "140+"], ["members all-time", "500+"]], caption: "The club, together · 12th year · 140+ active" },
  { cmd: "etcpc --host", rows: [["contest", "ETCPC 11th"], ["pathway", "ACPC → ICPC"], ["P-Solvers first", "J + K"]], caption: "ETCPC, hosted at ASTU · road to ICPC" },
  { cmd: "deploy --all", rows: [["divisions", "5 + blockchain"], ["portal", "colleges.astu.edu.et"], ["status", "live in production"]], caption: "Sessions that teach · software that ships" },
  { cmd: "events --people", rows: [["tech talks", "every Sunday"], ["community", "game nights"], ["alumni", "permissioned"]], caption: "Community is infrastructure · 500+ stories" },
  { cmd: "partner --enter", rows: [["internships", "open"], ["sponsorship", "ETCPC"], ["bootcamps", "with companies"]], caption: "HackFest with Chapa · hire the pipeline" },
];

interface RoomRig {
  key: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  env: number;
  fog: string;
  accent: number;
}
const ROOMS: RoomRig[] = [
  { key: "#ffe5be", keyIntensity: 3.6, keyPos: [-7, 7.5, 4.5], hemiSky: "#fff3df", hemiGround: "#594734", hemiIntensity: 0.8, exposure: 1.12, env: 0.72, fog: "#1b1713", accent: 0.55 },
  { key: "#dceaff", keyIntensity: 3.2, keyPos: [7, 7.5, 3.5], hemiSky: "#e4edff", hemiGround: "#313948", hemiIntensity: 0.65, exposure: 1.08, env: 0.68, fog: "#141a22", accent: 0.72 },
  { key: "#cfe6ff", keyIntensity: 3.4, keyPos: [5.5, 8.5, 2.5], hemiSky: "#deeeff", hemiGround: "#2c363e", hemiIntensity: 0.68, exposure: 1.1, env: 0.7, fog: "#12181f", accent: 0.82 },
  { key: "#ff9e56", keyIntensity: 2.8, keyPos: [-6, 3.6, 3.5], hemiSky: "#4a5f9c", hemiGround: "#1e1712", hemiIntensity: 0.56, exposure: 1.06, env: 0.58, fog: "#0e1322", accent: 1.15 },
  { key: "#ffefda", keyIntensity: 4.1, keyPos: [7.5, 6.5, 4.5], hemiSky: "#fff6e8", hemiGround: "#4b4036", hemiIntensity: 0.96, exposure: 1.22, env: 0.86, fog: "#1a1714", accent: 0.48 },
];

// One continuous camera spline through the five rooms. Each keyframe
// is a distinct angle, and the Catmull-Rom path between them tracks
// side to side, cranes up and down, and pushes into the keyboard
// where the keyword caps decline toward the lens and press:
// hero low angle, CSEC left track at keyboard height, ETCPC over
// the shoulder toward the monitor, BUILD top-down over the board,
// EVENTS side profile, ASTU wide room reveal for the finale.
const CAM_POS: Array<[number, number, number]> = [
  [-1.7, 2.12, 9.55],
  [-3.5, 2.0, 7.4],
  [3.7, 3.15, 7.2],
  [1.5, 6.4, 5.4],
  [-5.1, 1.65, 6.6],
  [2.3, 3.0, 11.0],
];
const CAM_LOOK: Array<[number, number, number]> = [
  [0.45, 1.32, -0.6],
  [0.35, 1.0, 0.3],
  [-0.45, 1.7, -0.8],
  [-0.25, 0.5, 0.9],
  [0.55, 1.35, -0.4],
  [-0.1, 1.5, -0.6],
];

// The macro beat, one per chapter: the camera dives from the wide
// room angle into the keyboard until the keys fill the frame, holds
// there while the keyword caps decline toward the lens and press,
// then pulls back for the travel to the next room. Each chapter
// keeps its own macro angle (left track, right shoulder, top-down,
// side profile, front finale) so the zoom never repeats itself.
const MACRO_POS: Array<[number, number, number]> = [
  [-1.75, 1.95, 5.05],
  [1.85, 2.25, 5.15],
  [0.95, 3.6, 5.15],
  [-2.45, 1.8, 5.05],
  [1.15, 2.1, 5.35],
];
const MACRO_LOOK: Array<[number, number, number]> = [
  [0.05, 0.62, 0.45],
  [-0.05, 0.66, 0.4],
  // Keep BUILD centered slightly higher so lifted caps never kiss the navbar.
  [0, 0.38, 0.55],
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
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const bgColor = new THREE.Color(ROOMS[0]!.fog);
  scene.background = bgColor;
  const fog = new THREE.Fog(new THREE.Color(ROOMS[0]!.fog), 8.5, 25);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1.6, 0.1, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;

  // Procedural HDR-like studio reflection environments per room:
  // directional window softbox with Venetian louvers, warm oak
  // floor bounce, ceiling skylight and warm bias glow, PMREM-filtered
  // with zero extra image downloads.
  const studioEnvs = new Map<number, THREE.Texture>();
  let envRoom = -1;
  let envDipUntil = 0;
  const buildStudioEnv = (index: number) => {
    if (studioEnvs.has(index)) return;
    const rig = ROOMS[index] ?? ROOMS[0]!;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, rig.hemiSky);
    grad.addColorStop(0.45, rig.fog);
    grad.addColorStop(0.55, "#2b251f");
    grad.addColorStop(1, rig.hemiGround);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    // Overhead architectural LED linear diffuser strip for crisp edge reflections.
    ctx.fillStyle = "rgba(245,250,255,0.65)";
    ctx.fillRect(190, 14, 132, 5);
    // Window softbox aligned to keyPos side, with high-contrast Venetian slats
    // and specular core so brushed aluminium and keycap bevels catch crisp streaks.
    const wx = rig.keyPos[0] < 0 ? 104 : 408;
    const winGrad = ctx.createRadialGradient(wx, 92, 8, wx, 92, 88);
    winGrad.addColorStop(0, "rgba(255,255,255,0.92)");
    winGrad.addColorStop(0.28, rig.key);
    winGrad.addColorStop(0.58, rig.hemiSky);
    winGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = winGrad;
    ctx.fillRect(wx - 96, 8, 192, 168);
    ctx.fillStyle = "rgba(12,15,20,0.62)";
    for (let y = 38; y < 152; y += 14) {
      ctx.fillRect(wx - 58, y, 116, 4);
    }
    ctx.fillStyle = "rgba(255,255,255,0.52)";
    for (let y = 46; y < 146; y += 14) {
      ctx.fillRect(wx - 52, y, 104, 2);
    }
    // Warm tungsten wall bias spot behind the monitor.
    const bias = ctx.createRadialGradient(256, 124, 4, 256, 124, 68);
    bias.addColorStop(0, "rgba(255,168,88,0.72)");
    bias.addColorStop(1, "rgba(255,168,88,0)");
    ctx.fillStyle = bias;
    ctx.fillRect(180, 52, 152, 144);
    // Subtle emerald monitor/switch bounce toward the desk plane.
    const em = ctx.createRadialGradient(256, 172, 4, 256, 172, 52);
    em.addColorStop(0, "rgba(61,255,122,0.42)");
    em.addColorStop(1, "rgba(61,255,122,0)");
    ctx.fillStyle = em;
    ctx.fillRect(200, 120, 112, 104);

    const equirect = new THREE.CanvasTexture(c);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.colorSpace = THREE.SRGBColorSpace;
    const filtered = pmrem.fromEquirectangular(equirect).texture;
    equirect.dispose();
    studioEnvs.set(index, filtered);
  };
  buildStudioEnv(0);

  const hemi = new THREE.HemisphereLight(ROOMS[0]!.hemiSky, ROOMS[0]!.hemiGround, 0.85);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(ROOMS[0]!.key, 3.4);
  key.position.set(...ROOMS[0]!.keyPos);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -5.4;
  key.shadow.camera.right = 5.4;
  key.shadow.camera.top = 5.2;
  key.shadow.camera.bottom = -2.8;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 26;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  key.target.position.set(0.2, 0.6, 0);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#e8f2ff", 1.05);
  rim.position.set(4, 5, -7);
  scene.add(rim);
  // Consolidate practical fill into two PointLights (screenGlow + wallBiasLight)
  // while additive halo/spill planes carry local RGB accents at near-zero GPU cost.
  const screenGlow = new THREE.PointLight("#e4ffec", 6.2, 9.5, 1.65);
  screenGlow.position.set(-0.2, 2.55, 0.55);
  scene.add(screenGlow);

  // Photographic material scans (oak, woven fabric, matte ABS) as
  // PBR colour + bump. They stream in behind the boot; the canvas
  // textures underneath hold the first frames.
  const scanLoader = new THREE.TextureLoader();
  const loadScan = (src: string, repeatX = 1, repeatY = 1) => {
    const tex = scanLoader.load(src, () => requestRender(80));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    return tex;
  };
  const oakScan = loadScan(opts.textures.oak, 3.1, 1.5);
  const fabricScan = loadScan(opts.textures.fabric, 7, 3);
  const absScan = loadScan(opts.textures.abs, 3, 3);

  const noise = noiseTexture();
  const plasterTex = plasterTexture();
  const macroRoughTex = macroRoughnessTexture();
  const std = (params: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({ envMapIntensity: 0.75, ...params });
  const graphite = std({ color: "#a9b2ba", map: absScan, roughness: 0.5, metalness: 0.22, bumpMap: absScan, bumpScale: 0.7 });
  const blackPlastic = std({ color: "#6e767e", map: absScan, roughness: 0.44, metalness: 0.1, bumpMap: absScan, bumpScale: 0.6 });
  // Brushed aluminium: anisotropic highlights stretch along the
  // brush direction, with a streaked roughness map so the case
  // edge and tower panels catch a long window reflection.
  const brushRough = brushedTexture("#6a6a6a", "#b5b5b5");
  brushRough.colorSpace = THREE.NoColorSpace;
  brushRough.wrapS = brushRough.wrapT = THREE.RepeatWrapping;
  const alu = new THREE.MeshPhysicalMaterial({
    map: brushedTexture("#59616a", "#e2eaf2"),
    roughness: 0.38,
    roughnessMap: brushRough,
    metalness: 0.92,
    anisotropy: 0.85,
    clearcoat: 0.08,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.3,
  });
  const darkAlu = new THREE.MeshPhysicalMaterial({
    map: brushedTexture("#3a4047", "#c3cedb"),
    roughness: 0.44,
    roughnessMap: brushRough,
    metalness: 0.9,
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
    w: number, h: number, d: number, r: number,
    mat: THREE.Material, x = 0, y = 0, z = 0,
  ) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
    m.position.set(x, y, z);
    return m;
  };

  // ---------- 3D architectural studio & engineering lab ----------
  const room = new THREE.Group();
  scene.add(room);
  const wallMat = std({
    color: "#2a2e33",
    map: plasterTex,
    bumpMap: plasterTex,
    bumpScale: 0.35,
    roughness: 0.92,
    roughnessMap: macroRoughTex,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });
  const floorMat = std({
    color: "#1d1c1b",
    map: plasterTex,
    bumpMap: plasterTex,
    bumpScale: 0.25,
    roughness: 0.52,
    roughnessMap: macroRoughTex,
    metalness: 0.08,
    envMapIntensity: 0.88,
  });
  const studioFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), floorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.set(0, -2.65, 2.5);
  studioFloor.receiveShadow = true;
  room.add(studioFloor);

  const studioCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 30),
    std({ color: "#121519", roughness: 0.95, envMapIntensity: 0.25 }),
  );
  studioCeiling.rotation.x = Math.PI / 2;
  studioCeiling.position.set(0, 8.8, 2.5);
  room.add(studioCeiling);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(36, 12), wallMat);
  backWall.position.set(0, 3.1, -4.65);
  backWall.receiveShadow = true;
  room.add(backWall);

  // Baked architectural wall-ceiling, baseboard & corner ambient occlusion falloff.
  const wallAoTex = canvasTexture(512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.34);
    top.addColorStop(0, "rgba(0,0,0,0.78)");
    top.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.34);

    const bot = ctx.createLinearGradient(0, h, 0, h * 0.64);
    bot.addColorStop(0, "rgba(0,0,0,0.82)");
    bot.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bot;
    ctx.fillRect(0, h * 0.64, w, h * 0.36);

    const left = ctx.createLinearGradient(0, 0, w * 0.26, 0);
    left.addColorStop(0, "rgba(0,0,0,0.72)");
    left.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = left;
    ctx.fillRect(0, 0, w * 0.26, h);

    const right = ctx.createLinearGradient(w, 0, w * 0.74, 0);
    right.addColorStop(0, "rgba(0,0,0,0.72)");
    right.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = right;
    ctx.fillRect(w * 0.74, 0, w * 0.26, h);
  });
  const wallAo = new THREE.Mesh(
    new THREE.PlaneGeometry(25, 11.8),
    new THREE.MeshBasicMaterial({ map: wallAoTex, transparent: true, opacity: 0.62, depthWrite: false }),
  );
  wallAo.position.set(0, 3.1, -4.49);
  wallAo.renderOrder = 0;
  room.add(wallAo);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-11.5, 3.1, 2.5);
  leftWall.receiveShadow = true;
  room.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(11.5, 3.1, 2.5);
  rightWall.receiveShadow = true;
  room.add(rightWall);

  // Dark anodized baseboard & horizontal shadow-gap architectural grooves.
  const trimMat = std({ color: "#121519", roughness: 0.5, metalness: 0.45 });
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(36, 0.22, 0.06), trimMat);
  baseboard.position.set(0, -2.54, -4.62);
  room.add(baseboard);
  for (const ry of [0.35, 4.7]) {
    const reveal = new THREE.Mesh(new THREE.BoxGeometry(36, 0.03, 0.03), trimMat);
    reveal.position.set(0, ry, -4.635);
    room.add(reveal);
  }

  // Acoustic oak slats feature wall behind the monitor & shelf (1 instanced draw call).
  const feltBacking = new THREE.Mesh(
    new THREE.BoxGeometry(6.1, 8.8, 0.04),
    std({ color: "#111417", roughness: 0.96, envMapIntensity: 0.2 }),
  );
  feltBacking.position.set(-3.95, 1.75, -4.61);
  feltBacking.receiveShadow = true;
  room.add(feltBacking);

  const slatCount = 28;
  const slatGeo = new RoundedBoxGeometry(0.115, 8.8, 0.11, 2, 0.015);
  const slatMat = std({
    map: oakScan,
    bumpMap: oakScan,
    bumpScale: 0.55,
    color: "#b89b78",
    roughness: 0.56,
    metalness: 0.02,
    envMapIntensity: 0.6,
  });
  const slats = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  slats.castShadow = false;
  slats.receiveShadow = true;
  const slatDummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    slatDummy.position.set(-6.8 + i * 0.21, 1.75, -4.53);
    slatDummy.updateMatrix();
    slats.setMatrixAt(i, slatDummy.matrix);
  }
  slats.instanceMatrix.needsUpdate = true;
  room.add(slats);

  // Out-of-focus exterior depth behind the Venetian blinds: sky horizon glow,
  // blurred campus building/tree silhouettes and distant bokeh lights.
  const exteriorWinTex = canvasTexture(256, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#d2dfee");
    sky.addColorStop(0.42, "#eef3f8");
    sky.addColorStop(0.62, "#fff5e4");
    sky.addColorStop(0.74, "#6f7782");
    sky.addColorStop(1, "#2a3038");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Horizon solar haze band.
    const haze = ctx.createLinearGradient(0, h * 0.44, 0, h * 0.74);
    haze.addColorStop(0, "rgba(255,244,224,0)");
    haze.addColorStop(0.55, "rgba(255,244,224,0.68)");
    haze.addColorStop(1, "rgba(255,244,224,0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * 0.44, w, h * 0.3);

    // Distant blurred campus architecture silhouettes.
    const rand = rng(612);
    ctx.fillStyle = "rgba(42,50,60,0.42)";
    for (let i = 0; i < 6; i++) {
      const bx = i * 44 - 8 + rand() * 14;
      const bw = 34 + rand() * 26;
      const bh = 68 + rand() * 115;
      ctx.fillRect(bx, h * 0.78 - bh * 0.65, bw, bh + h * 0.25);
    }

    // Soft out-of-focus tree canopy blobs along the lower third.
    for (let i = 0; i < 16; i++) {
      const cx = rand() * w;
      const cy = h * (0.68 + rand() * 0.28);
      const rad = 28 + rand() * 44;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, "rgba(30,38,44,0.58)");
      g.addColorStop(1, "rgba(30,38,44,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    // Distant warm window/street bokeh specks visible especially at dusk.
    for (let i = 0; i < 18; i++) {
      const bx = rand() * w;
      const by = h * (0.64 + rand() * 0.24);
      const rad = 5 + rand() * 10;
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, rad);
      g.addColorStop(0, "rgba(255,244,216,0.75)");
      g.addColorStop(1, "rgba(255,244,216,0)");
      ctx.fillStyle = g;
      ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
    }
  });

  // Recessed studio window bays (left & right) with Venetian blinds.
  const winGlowLeftMat = new THREE.MeshBasicMaterial({ map: exteriorWinTex, color: "#ffe5be", transparent: true, opacity: 0.85 });
  const winGlowRightMat = new THREE.MeshBasicMaterial({ map: exteriorWinTex, color: "#dceaff", transparent: true, opacity: 0.25 });
  const louverGeo = new THREE.BoxGeometry(3.2, 0.04, 0.12);
  const louverMat = std({ color: "#282e35", roughness: 0.45, metalness: 0.4 });
  const buildWindowBay = (cx: number, glowMat: THREE.MeshBasicMaterial) => {
    const bay = new THREE.Group();
    bay.position.set(cx, 3.25, -4.58);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), glowMat);
    pane.position.z = -0.02;
    bay.add(pane);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.6, 0.18), trimMat);
    frameL.position.set(-1.62, 0, 0.04);
    const frameR = frameL.clone();
    frameR.position.x = 1.62;
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.12, 0.18), trimMat);
    frameT.position.set(0, 2.74, 0.04);
    const frameB = frameT.clone();
    frameB.position.y = -2.74;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 5.4, 0.14), trimMat);
    mullion.position.set(0, 0, 0.03);
    bay.add(frameL, frameR, frameT, frameB, mullion);
    const blinds = new THREE.InstancedMesh(louverGeo, louverMat, 22);
    for (let i = 0; i < 22; i++) {
      slatDummy.position.set(0, -2.4 + i * 0.23, 0.05);
      slatDummy.rotation.set(0.38, 0, 0);
      slatDummy.updateMatrix();
      blinds.setMatrixAt(i, slatDummy.matrix);
    }
    blinds.instanceMatrix.needsUpdate = true;
    bay.add(blinds);
    room.add(bay);
  };
  buildWindowBay(-8.9, winGlowLeftMat);
  buildWindowBay(8.4, winGlowRightMat);

  // Floating anodized steel wall shelf with framed club photos & books.
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-4.35, 3.92, -4.18);
  room.add(shelfGroup);
  const shelfPlank = rbox(3.5, 0.08, 0.66, 0.015, darkAlu, 0, 0, 0);
  shelfGroup.add(shadowed(shelfPlank));
  const shelfFrameA = rbox(1.16, 0.88, 0.05, 0.015, trimMat, -0.92, 0.48, -0.14);
  shelfFrameA.rotation.set(-0.08, 0.06, 0);
  shelfGroup.add(shadowed(shelfFrameA));
  const shelfPicAMat = new THREE.MeshPhysicalMaterial({ color: "#32383e", roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.9 });
  const shelfPicA = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.74), shelfPicAMat);
  shelfPicA.position.set(0, 0, 0.028);
  shelfFrameA.add(shelfPicA);

  const shelfFrameB = rbox(0.84, 1.04, 0.05, 0.015, trimMat, 0.22, 0.56, -0.12);
  shelfFrameB.rotation.set(-0.07, -0.05, 0);
  shelfGroup.add(shadowed(shelfFrameB));
  const shelfPicBMat = new THREE.MeshPhysicalMaterial({ color: "#32383e", roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.9 });
  const shelfPicB = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), shelfPicBMat);
  shelfPicB.position.set(0, 0, 0.028);
  shelfFrameB.add(shelfPicB);

  for (const [bx, bw, bh, col] of [
    [1.1, 0.14, 0.66, "#1f2e24"],
    [1.26, 0.12, 0.6, "#2a3038"],
    [1.4, 0.15, 0.7, "#3a2d24"],
  ] as const) {
    const book = rbox(bw, bh, 0.44, 0.015, std({ color: col, roughness: 0.75 }), bx, bh / 2 + 0.04, -0.04);
    shelfGroup.add(shadowed(book));
  }
  const trophy = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshPhysicalMaterial({ color: "#d5dce2", metalness: 0.95, roughness: 0.2, clearcoat: 0.4, envMapIntensity: 1.4 }),
  );
  trophy.scale.set(0.72, 1.45, 0.72);
  trophy.position.set(0.78, 0.32, 0.06);
  shelfGroup.add(shadowed(trophy));

  // Warm tungsten wall-wash bias light behind the monitor against the oak slats.
  const wallBiasLight = new THREE.PointLight("#ff9c48", 2.1, 9.5, 1.6);
  wallBiasLight.position.set(-0.4, 2.35, -2.55);
  scene.add(wallBiasLight);
  const wallBiasMat = new THREE.MeshBasicMaterial({
    color: "#ff9b44",
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wallBiasHalo = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 5.2), wallBiasMat);
  wallBiasHalo.position.set(-0.5, 2.3, -4.45);
  wallBiasHalo.renderOrder = 1;
  scene.add(wallBiasHalo);

  // ---------- desk ----------
  const desk = new THREE.Group();
  scene.add(desk);
  const deskTop = rbox(
    17, 0.3, 8.6, 0.05,
    std({ map: oakScan, bumpMap: oakScan, bumpScale: 0.8, roughness: 0.44, roughnessMap: macroRoughTex, metalness: 0, envMapIntensity: 0.85 }),
    0, -0.15, 0.55,
  );
  desk.add(shadowed(deskTop, false, true));
  const edgeBand = rbox(17, 0.16, 0.06, 0.02, std({ color: "#7d5a34", roughness: 0.6 }), 0, -0.2, 4.86);
  desk.add(edgeBand);
  // Bevel highlight along the front top edge: the worn light line
  // a real oak desk catches where forearms polish it.
  const bevelLine = rbox(
    17, 0.035, 0.09, 0.015,
    std({ color: "#c99a5e", roughness: 0.38, envMapIntensity: 0.9 }),
    0, -0.012, 4.82,
  );
  bevelLine.rotation.x = 0.5;
  desk.add(bevelLine);
  for (const [lx, lz] of [[-7.6, 3.9], [7.6, 3.9], [-7.6, -2.9], [7.6, -2.9]] as const) {
    const leg = rbox(0.24, 2.4, 0.24, 0.03, darkAlu, lx, -1.45, lz);
    desk.add(leg);
  }
  // Woven desk mat with stitched border.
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
  const matGeo = new THREE.ExtrudeGeometry(matShape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.02, bevelSegments: 2 });
  matGeo.rotateX(-Math.PI / 2);
  const deskMat = new THREE.Mesh(
    matGeo,
    std({ color: new THREE.Color(1.28, 1.28, 1.32), map: fabricScan, roughness: 0.92, metalness: 0, bumpMap: fabricScan, bumpScale: 1.1, envMapIntensity: 0.45 }),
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
    new THREE.LineDashedMaterial({ color: "#cfd8cc", dashSize: 0.09, gapSize: 0.06, transparent: true, opacity: 0.55 }),
  );
  stitch.computeLineDistances();
  desk.add(stitch);

  // Baked ambient occlusion pools + micro-contact lines under the hardware.
  const aoTex = canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const px = (wx: number) => ((wx - 0.25) / 11 + 0.5) * w;
    const py = (wz: number) => ((wz - 0.35) / 5.6 + 0.5) * h;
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
    blob(w * 0.47, h * 0.3, 300, 90, 0.52);
    blob(w * 0.5, h * 0.68, 330, 110, 0.5);
    blob(w * 0.8, h * 0.42, 130, 150, 0.55);
    blob(w * 0.72, h * 0.72, 90, 60, 0.52);
    blob(w * 0.2, h * 0.5, 110, 90, 0.42);
    // Tight contact pools under the prints, mug and notebook so
    // nothing floats on the desk.
    blob(w * 0.255, h * 0.4, 78, 44, 0.42);
    blob(w * 0.7, h * 0.42, 72, 42, 0.42);
    blob(w * 0.835, h * 0.58, 52, 40, 0.4);
    blob(w * 0.185, h * 0.7, 92, 58, 0.34);

    // Precision micro-contact shadows for small desk hardware.
    // Coiled aviator cable & metal connector barrel.
    ctx.strokeStyle = "rgba(0,0,0,0.44)";
    ctx.lineCap = "round";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(px(-1.72), py(-0.37));
    ctx.lineTo(px(-0.82), py(-0.37));
    ctx.stroke();
    blob(px(-1.6), py(-0.37), 22, 8, 0.52);
    // Ergonomic mouse front & rear PTFE skates.
    blob(px(3.08), py(1.24), 24, 11, 0.52);
    blob(px(3.08), py(1.72), 26, 12, 0.54);
    // Ceramic mug base ring.
    blob(px(3.88), py(0.58), 26, 22, 0.58);
    // Notebook spine & pen barrel contact line.
    blob(px(-3.02), py(1.32), 62, 68, 0.36);
    ctx.strokeStyle = "rgba(0,0,0,0.38)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px(-2.48), py(1.34));
    ctx.lineTo(px(-2.06), py(1.76));
    ctx.stroke();
  });
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 5.6),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }),
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.set(0.25, 0.062, 0.35);
  ao.renderOrder = 1;
  desk.add(ao);

  // Faked bloom, additive radial sprites only: a soft halo where
  // light sources sit and a spill pool where the monitor light
  // lands on the desk. A few transparent planes, no post chain.
  const radialTex = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.4, "rgba(255,255,255,0.32)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  wallBiasMat.map = radialTex;
  wallBiasMat.needsUpdate = true;
  const haloMat = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({
      map: radialTex,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  const kbHalo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.15), haloMat("#3dff7a", 0.1));
  kbHalo.position.set(0.02, 0.42, 0.18);
  kbHalo.renderOrder = 3;
  scene.add(kbHalo);
  const spillMat = haloMat("#c9ffe0", 0.14);
  const screenSpill = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.6), spillMat);
  screenSpill.rotation.x = -Math.PI / 2;
  screenSpill.position.set(-0.2, 0.068, 0.55);
  screenSpill.renderOrder = 2;
  scene.add(screenSpill);

  // Asymmetric overhead ScreenBar warm task-light pool across the keyboard & woven mat.
  const taskConeTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.04);
    ctx.lineTo(w * 0.82, h * 0.04);
    ctx.lineTo(w * 0.98, h * 0.96);
    ctx.lineTo(w * 0.02, h * 0.96);
    ctx.closePath();
    ctx.clip();
    const across = ctx.createLinearGradient(0, 0, w, 0);
    across.addColorStop(0, "rgba(255,240,212,0)");
    across.addColorStop(0.24, "rgba(255,240,212,0.58)");
    across.addColorStop(0.5, "rgba(255,244,222,0.92)");
    across.addColorStop(0.76, "rgba(255,240,212,0.58)");
    across.addColorStop(1, "rgba(255,240,212,0)");
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-in";
    const along = ctx.createLinearGradient(0, 0, 0, h);
    along.addColorStop(0, "rgba(255,255,255,0)");
    along.addColorStop(0.28, "rgba(255,255,255,0.85)");
    along.addColorStop(0.72, "rgba(255,255,255,0.42)");
    along.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = along;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  });
  const taskLightMat = new THREE.MeshBasicMaterial({
    map: taskConeTex,
    color: "#fff0d4",
    transparent: true,
    opacity: 0.085,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const taskLightPool = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.35), taskLightMat);
  taskLightPool.rotation.x = -Math.PI / 2;
  taskLightPool.position.set(-0.12, 0.071, 1.18);
  taskLightPool.renderOrder = 2;
  scene.add(taskLightPool);

  // Volumetric Fresnel-faded Venetian sunbeams: three crossed shader
  // planes per window side that attenuate smoothly edge-on (no flat
  // card cutoff in top-down BUILD or side EVENTS angles), modulated
  // by louver stripes and vertical distance decay. Zero extra passes.
  const beamColor = new THREE.Color("#ffe7c2");
  const beamUniforms: Array<{ uColor: { value: THREE.Color }; uOpacity: { value: number } }> = [];
  const makeBeamMat = (opacityMul: number, louverFreq: number) => {
    const uniforms = {
      uColor: { value: beamColor.clone() },
      uOpacity: { value: 0.15 },
      uMul: { value: opacityMul },
      uFreq: { value: louverFreq },
    };
    beamUniforms.push(uniforms);
    return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uMul;
        uniform float uFreq;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float facing = pow(max(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0001), 1.35);
          float across = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
          float along = smoothstep(1.0, 0.82, vUv.y) * pow(max(clamp(vUv.y, 0.0, 1.0), 0.0001), 1.15);
          float slats = 0.68 + 0.32 * sin(vUv.x * uFreq + vUv.y * 6.0);
          float alpha = uOpacity * uMul * facing * across * along * slats;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  };
  const beamMats = [
    makeBeamMat(1.0, 22.0),
    makeBeamMat(0.65, 17.0),
    makeBeamMat(0.48, 15.0),
  ];
  const beamGroup = new THREE.Group();
  beamGroup.position.set(-3.1, 2.65, -2.35);
  beamGroup.rotation.z = 0.52;
  const beamPrimary = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 7.8), beamMats[0]);
  beamPrimary.rotation.y = 0.12;
  beamPrimary.renderOrder = 1;
  const beamCross = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7.6), beamMats[1]);
  beamCross.position.set(0.15, 0, -0.25);
  beamCross.rotation.y = -0.58;
  beamCross.renderOrder = 1;
  const beamSecondary = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 7.2), beamMats[2]);
  beamSecondary.position.set(1.35, 0.1, -0.35);
  beamSecondary.rotation.y = 0.24;
  beamSecondary.renderOrder = 1;
  beamGroup.add(beamPrimary, beamCross, beamSecondary);
  scene.add(beamGroup);

  // Diagonal Venetian gobo light bands falling across the back plaster wall & oak slats.
  const wallGoboTex = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.28);
    ctx.translate(-w / 2, -h / 2);
    for (let i = 0; i < 8; i++) {
      const y = 36 + i * 58;
      const band = ctx.createLinearGradient(0, y, 0, y + 36);
      band.addColorStop(0, "rgba(255,255,255,0)");
      band.addColorStop(0.28, "rgba(255,255,255,0.68)");
      band.addColorStop(0.72, "rgba(255,255,255,0.68)");
      band.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-60, y, w + 120, 36);
    }
    ctx.restore();
    const mask = ctx.createRadialGradient(w / 2, h / 2, 24, w / 2, h / 2, w * 0.52);
    mask.addColorStop(0, "rgba(0,0,0,0)");
    mask.addColorStop(0.62, "rgba(0,0,0,0.32)");
    mask.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });
  const wallGoboMat = new THREE.MeshBasicMaterial({
    map: wallGoboTex,
    color: "#ffe7c2",
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wallGobo = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 5.8), wallGoboMat);
  wallGobo.position.set(-3.2, 2.95, -4.44);
  wallGobo.renderOrder = 1;
  scene.add(wallGobo);

  // Per-room shaft rig: window side, tilt, strength, tint. The
  // evening room gets the strongest, warmest shaft; the boardroom
  // finale is bright and even, so its shaft nearly vanishes.
  const SHAFTS = [
    { x: -3.1, rot: 0.52, op: 0.15, color: "#ffe7c2" },
    { x: 3.2, rot: -0.48, op: 0.11, color: "#dfeaff" },
    { x: 2.9, rot: -0.42, op: 0.12, color: "#d3e7ff" },
    { x: -3.3, rot: 0.62, op: 0.22, color: "#ffb36b" },
    { x: 3.4, rot: -0.46, op: 0.07, color: "#fff1dd" },
  ];
  let shaftOpacity = 0.15;
  let shaftX = -3.1;

  // Grounding the desk in the photographic room: a soft floor
  // shadow under the slab and legs, and a broad shadow bloom
  // behind the setup so the desk sits in the plate's depth
  // instead of pasted over it. Two transparent planes, no cost.
  const floorShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 8.5),
    new THREE.MeshBasicMaterial({ map: radialTex, color: "#000000", transparent: true, opacity: 0.54, depthWrite: false }),
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.set(0.2, -2.68, 0.9);
  floorShadow.renderOrder = 1;
  scene.add(floorShadow);
  const backShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(17, 7.5),
    new THREE.MeshBasicMaterial({ map: radialTex, color: "#060806", transparent: true, opacity: 0.3, depthWrite: false }),
  );
  backShadow.position.set(0.2, 1.15, -3.7);
  backShadow.renderOrder = 0;
  scene.add(backShadow);
  // Window light patch on the exposed oak beside the mat, with
  // mullion stripes. Side, tint and strength follow the room rig
  // in applyRig, so the light on the desk always agrees with the
  // window in the plate and with the shadow direction.
  const patchTex = canvasTexture(512, 320, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const bx = 30 + i * 122;
      const bar = ctx.createLinearGradient(bx, 0, bx + 92, 0);
      bar.addColorStop(0, "rgba(255,255,255,0)");
      bar.addColorStop(0.22, "rgba(255,255,255,0.75)");
      bar.addColorStop(0.78, "rgba(255,255,255,0.75)");
      bar.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = bar;
      ctx.save();
      ctx.transform(1, 0, -0.32, 1, 60, 0);
      ctx.fillRect(bx, -40, 92, h + 80);
      ctx.restore();
    }
    const fade = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.58);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });
  const patchMat = new THREE.MeshBasicMaterial({
    map: patchTex,
    color: "#ffe7c2",
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const windowPatch = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.4), patchMat);
  windowPatch.rotation.x = -Math.PI / 2;
  windowPatch.position.set(-5.6, 0.02, 1.15);
  windowPatch.renderOrder = 2;
  scene.add(windowPatch);

  // ---------- keyboard ----------
  const kb = new THREE.Group();
  kb.position.set(0.02, 0.1, 1.22);
  kb.rotation.y = -0.028;
  scene.add(kb);
  const caseMesh = rbox(4.78, 0.24, 1.78, 0.07, alu, 0, 0.02, 0);
  kb.add(shadowed(caseMesh));
  // Stepped top bezel: a machined aluminium step between case and
  // switch plate, so the board edge catches its own highlight
  // line instead of melting into the desk mat.
  const bezel = rbox(4.7, 0.05, 1.7, 0.025, alu, 0, 0.135, 0);
  kb.add(shadowed(bezel));
  // Dark matte switch plate: the gaps between caps read as real
  // depth against it, with backlight seeping through, while the
  // brushed aluminium case frames the board.
  const plate = rbox(
    4.58, 0.07, 1.58, 0.03,
    std({ color: "#0f1216", roughness: 0.5, metalness: 0.45, bumpMap: noise, bumpScale: 0.3, envMapIntensity: 0.7 }),
    0, 0.16, 0,
  );
  kb.add(shadowed(plate));
  // Case screws + USB-C port + back LED strip.
  const screwGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.02, 16);
  const screwMat = std({ color: "#aeb8c2", roughness: 0.28, metalness: 1, envMapIntensity: 1.2 });
  const slotMat = std({ color: "#22272d", roughness: 0.55, metalness: 0.4 });
  [[-2.32, -0.82], [2.32, -0.82], [-2.32, 0.82], [2.32, 0.82]].forEach(([sx, sz], i) => {
    const screw = new THREE.Mesh(screwGeo, screwMat);
    screw.position.set(sx!, 0.165, sz!);
    kb.add(screw);
    // Slotted head, each screw clocked differently the way a real
    // assembly line leaves them.
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.01), slotMat);
    slot.position.set(sx!, 0.176, sz!);
    slot.rotation.y = 0.5 + i * 0.83;
    kb.add(slot);
  });
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.025, 0.025),
    new THREE.MeshStandardMaterial({ color: "#0c2b18", emissive: "#3dff7a", emissiveIntensity: 1.6, roughness: 0.4 }),
  );
  ledStrip.position.set(0, 0.1, -0.9);
  kb.add(ledStrip);
  // Case seam where the top frame meets the base, a hairline of
  // shadow that sells the machined aluminium at macro distance.
  const caseSeam = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.018, 1.8),
    std({ color: "#15181c", roughness: 0.6, metalness: 0.4 }),
  );
  caseSeam.position.set(0, -0.045, 0);
  kb.add(caseSeam);
  // USB-C port on the back edge with its inner tongue, plus the
  // recessed mode switch beside it.
  const portShell = rbox(0.3, 0.11, 0.05, 0.03, screwMat, -0.7, 0.06, -0.9);
  kb.add(portShell);
  const portHole = rbox(0.24, 0.06, 0.03, 0.02, std({ color: "#0a0c0e", roughness: 0.5 }), -0.7, 0.06, -0.925);
  kb.add(portHole);
  const portTongue = rbox(0.16, 0.02, 0.02, 0.008, std({ color: "#2c333a", roughness: 0.45 }), -0.7, 0.06, -0.93);
  kb.add(portTongue);
  const modeSwitch = rbox(0.16, 0.05, 0.04, 0.015, blackPlastic, -0.32, 0.06, -0.9);
  kb.add(modeSwitch);
  // The plugged USB-C connector: metal shell into the port, black
  // overmoulded housing behind it, ribbed strain relief where the
  // braided cable leaves.
  const plugShell = rbox(0.26, 0.09, 0.12, 0.03, screwMat, -0.7, 0.06, -0.95);
  kb.add(plugShell);
  const plugBody = rbox(0.34, 0.15, 0.24, 0.05, blackPlastic, -0.7, 0.06, -1.12);
  kb.add(shadowed(plugBody));
  for (let i = 0; i < 3; i++) {
    const rib = rbox(0.2 - i * 0.035, 0.11 - i * 0.02, 0.045, 0.02, blackPlastic, -0.7, 0.06, -1.27 - i * 0.055);
    kb.add(rib);
  }
  const glowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.55, 1.55),
    new THREE.MeshBasicMaterial({ color: "#3dff7a", transparent: true, opacity: 0.13, depthWrite: false }),
  );
  glowPlane.rotation.x = -Math.PI / 2;
  glowPlane.position.set(0, 0.205, 0);
  glowPlane.renderOrder = 2;
  kb.add(glowPlane);
  // Per-row backlight strips: the boot cascade ignites them row by
  // row, then they settle to a faint underglow between the caps.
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
  const CELL = 160;
  const atlas = canvasTexture(ATLAS_COLS * CELL, ATLAS_ROWS * CELL, (ctx) => {
    flatKeys.forEach(({ def }, i) => {
      const cx = (i % ATLAS_COLS) * CELL;
      const cy = Math.floor(i / ATLAS_COLS) * CELL;
      drawCapFace(ctx, cx, cy, CELL, def.label, def.sub, !!def.green, def.w);
    });
  });
  const capMat = std({ map: atlas, roughness: 0.42, roughnessMap: noise, metalness: 0.04, bumpMap: noise, bumpScale: 0.22, envMapIntensity: 1.0 });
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
  const boardKeyIndex = new Map<string, number>();
  const baseCapY = 0.2;
  // A constant wide channel around every cap: the same absolute
  // gap beside a 1u cap, ENTER and the spacebar, the way a real
  // board is cut. At 22% of pitch the dark plate, switch housings
  // and backlight read clearly inside the channel from the hero
  // distance, not only in macro.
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
    // Slight per-key tone variation, the way a real PBT set ages
    // unevenly under fingers and window light.
    const tint = 0.9 + ((i * 37) % 13) * 0.011;
    caps.setColorAt(i, new THREE.Color(tint, tint * (0.995 + ((i * 11) % 5) * 0.002), tint * 1.012));
    if (k.def.label.length === 1 && !capHome.has(k.def.label)) {
      const prof = ROW_PROFILE[k.row] ?? ROW_PROFILE[2]!;
      capHome.set(
        k.def.label,
        new THREE.Vector3(k.x + kb.position.x, kb.position.y + baseCapY + prof.y, k.z + kb.position.z),
      );
      capIndexByLetter.set(k.def.label, i);
      capRowByLetter.set(k.def.label, k.row);
    }
    const upper = k.def.label.toUpperCase();
    if (upper === "CSEC") {
      boardKeyIndex.set(" ", i);
      boardKeyIndex.set("SPACE", i);
    } else if (upper === "⌫") {
      boardKeyIndex.set("BACKSPACE", i);
    } else if (upper === "ESC") {
      boardKeyIndex.set("ESCAPE", i);
    } else if (upper === "ENTER" || upper === "TAB" || upper === "SHIFT" || upper === "CAPS") {
      if (!boardKeyIndex.has(upper)) boardKeyIndex.set(upper, i);
    } else if (k.def.label.length === 1 && !boardKeyIndex.has(upper)) {
      boardKeyIndex.set(upper, i);
    }
  });
  const enterBoardIndex = flatKeys.findIndex((k) => k.def.label === "ENTER");
  capGeo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cellAttr, 2));
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  kb.add(caps);
  // Switch housings in the gaps between caps: one instanced mesh,
  // dark translucent-looking shells with a green stem hint, so the
  // macro dive reads as a real board and not caps on a plate.
  const housingGeo = new RoundedBoxGeometry(0.215, 0.13, 0.215, 2, 0.03);
  // Wide keys get stabilizer housings near both ends as well as
  // the centre switch, so an emptied ENTER or SHIFT socket shows
  // the full mechanism in the gap.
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
    std({ color: "#48525c", roughness: 0.34, metalness: 0.08, envMapIntensity: 0.95 }),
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
  const stemGeo = new THREE.BoxGeometry(0.075, 0.07, 0.075);
  const stems = new THREE.InstancedMesh(
    stemGeo,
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

  // Inside the channel: a contact-shadow pool under every cap so
  // the gap has real depth, and a per-key backlight seep that
  // glows between the skirt walls. Two instanced planes, one draw
  // call each, no per-frame work beyond one opacity.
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

  // Braided coiled aviator keyboard cable sweeping to the tower.
  const braid = braidTexture();
  const cableMat = std({ map: braid, roughness: 0.72, metalness: 0.05, bumpMap: braid, bumpScale: 1.2 });
  const cable = (points: Array<[number, number, number]>, radius = 0.028) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, radius, 8), cableMat);
    return shadowed(mesh);
  };
  scene.add(cable([[-0.68, 0.16, -0.14], [-0.72, 0.105, -0.35], [-0.82, 0.095, -0.37]]));
  const coilPts: THREE.Vector3[] = [];
  const coilTurns = 14;
  const coilSamples = 140;
  for (let i = 0; i <= coilSamples; i++) {
    const u = i / coilSamples;
    const angle = u * coilTurns * Math.PI * 2;
    coilPts.push(
      new THREE.Vector3(
        lerp(-0.82, -1.46, u),
        0.095 + Math.sin(angle) * 0.044,
        -0.37 + Math.cos(angle) * 0.044,
      ),
    );
  }
  const coilMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 140, 0.017, 7),
    cableMat,
  );
  scene.add(shadowed(coilMesh));
  const aviator = new THREE.Group();
  aviator.position.set(-1.6, 0.095, -0.37);
  aviator.rotation.z = Math.PI / 2;
  const avBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.24, 20), alu);
  aviator.add(shadowed(avBody));
  for (const ry of [-0.06, 0, 0.06]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 20), darkAlu);
    ring.position.y = ry;
    aviator.add(ring);
  }
  scene.add(aviator);
  scene.add(cable([[-1.72, 0.095, -0.37], [-2.05, 0.08, -0.62], [-1.1, 0.07, -1.05], [1.1, 0.07, -1.28], [2.85, 0.12, -1.35], [3.35, 0.5, -1.5]]));

  // ---------- monitor ----------
  const photoImages: Array<HTMLImageElement | null> = opts.photos.map(() => null);
  const defaultBounce = new THREE.Color("#b8ffd4");
  const photoBounceColors: THREE.Color[] = opts.photos.map(() => defaultBounce.clone());
  const sampleBounceColor = (img: HTMLImageElement): THREE.Color => {
    try {
      const c = document.createElement("canvas");
      c.width = 16;
      c.height = 9;
      const g = c.getContext("2d");
      if (!g) return defaultBounce.clone();
      g.drawImage(img, 0, 0, 16, 9);
      const d = g.getImageData(0, 0, 16, 9).data;
      let r = 0;
      let gr = 0;
      let b = 0;
      const pxCount = 16 * 9;
      for (let k = 0; k < d.length; k += 4) {
        r += d[k]!;
        gr += d[k + 1]!;
        b += d[k + 2]!;
      }
      const avg = new THREE.Color(r / (pxCount * 255), gr / (pxCount * 255), b / (pxCount * 255));
      avg.lerp(defaultBounce, 0.5);
      // Luminance clamp so dark photos never kill monitor bounce light.
      const lum = avg.r * 0.2126 + avg.g * 0.7152 + avg.b * 0.0722;
      if (lum < 0.45) avg.lerp(new THREE.Color("#e8fff0"), (0.45 - lum) * 0.85);
      return avg;
    } catch {
      return defaultBounce.clone();
    }
  };
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 768;
  screenCanvas.height = 432;
  const screenCtx = screenCanvas.getContext("2d")!;
  screenCtx.scale(0.75, 0.75);
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  let screenChapter = 0;
  let screenOn = 1;
  // Screen life state: on a chapter change the terminal types its
  // command, the cursor blinks, the photo crossfades and the panel
  // flickers once, then everything rests. Redraws happen only
  // inside that short window, never as an idle animation.
  let prevScreenChapter = 0;
  let screenChangedAt = -10000;
  let lastScreenKey = "";
  let liveCmd = "";
  let liveOutput: Array<[string, string]> | null = null;
  let liveActiveUntil = 0;

  const drawScreen = (nowMs = performance.now()) => {
    const ctx = screenCtx;
    const w = 1024;
    const h = 576;
    const ch = SCREEN_LINES[screenChapter] ?? SCREEN_LINES[0]!;
    ctx.fillStyle = "#0a120d";
    ctx.fillRect(0, 0, w, h);
    const drawPhoto = (image: HTMLImageElement | null | undefined, alpha: number) => {
      if (!image || !image.complete || image.naturalWidth === 0 || alpha <= 0) return;
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const dw = image.naturalWidth * scale;
      const dh = image.naturalHeight * scale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, (w - dw) / 2, (h - dh) * 0.32, dw, dh);
      ctx.globalAlpha = 1;
    };
    // Gallery crossfade: previous chapter photo under, new one
    // fading in over about 650ms after the chapter change.
    const fade = clamp((nowMs - screenChangedAt) / 650);
    if (fade < 1 && prevScreenChapter !== screenChapter) {
      drawPhoto(photoImages[opts.chapterPhoto[prevScreenChapter] ?? 0], 1);
    }
    drawPhoto(photoImages[opts.chapterPhoto[screenChapter] ?? 0], fade < 1 ? fade : 1);
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "rgba(5,14,8,0.84)");
    shade.addColorStop(0.42, "rgba(5,14,8,0.52)");
    shade.addColorStop(1, "rgba(5,14,8,0.2)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(4,10,6,0.55)";
    ctx.fillRect(0, h - 150, w, 150);
    // Sidebar.
    ctx.fillStyle = "rgba(6,18,10,0.92)";
    ctx.fillRect(0, 0, 196, h);
    ctx.fillStyle = "#3dff7a";
    ctx.font = "900 34px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("CSEC", 26, 52);
    ctx.fillStyle = "#eef4ee";
    ctx.fillText("ASTU", 26, 90);
    const nav = ["whoami", "etcpc", "build", "events", "partner"];
    nav.forEach((label, i) => {
      const y = 138 + i * 52;
      if (i === screenChapter) {
        ctx.fillStyle = "rgba(61,255,122,0.24)";
        ctx.fillRect(14, y - 28, 168, 42);
        ctx.fillStyle = "#3dff7a";
        ctx.fillRect(14, y - 28, 4, 42);
      }
      ctx.fillStyle = i === screenChapter ? "#eafff0" : "rgba(220,235,222,0.62)";
      ctx.font = "700 23px 'JetBrains Mono', monospace";
      ctx.fillText(label, 34, y);
    });
    // Top bar.
    ctx.fillStyle = "rgba(6,18,10,0.9)";
    ctx.fillRect(196, 0, w - 196, 52);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 0 ? "#3dff7a" : "rgba(220,235,222,0.4)";
      ctx.beginPath();
      ctx.arc(228 + i * 30, 26, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(234,255,240,0.88)";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText(`csec@astu:~/workspace · ${(WORDS[screenChapter] ?? "CSEC").toLowerCase()}`, 340, 34);
    ctx.textAlign = "right";
    ctx.fillStyle = "#3dff7a";
    ctx.fillText("140+ active · main", w - 28, 34);
    ctx.textAlign = "left";
    // Terminal: live typed command overrides chapter prompt until
    // cleared or the chapter changes; otherwise types the chapter
    // command after a transition, then rests solid.
    const isLive = liveCmd.length > 0 || liveOutput !== null;
    const sinceChange = nowMs - screenChangedAt;
    const typed = Math.min(ch.cmd.length, Math.floor(sinceChange / 58));
    const cmdShown = isLive ? liveCmd : sinceChange > 4000 ? ch.cmd : ch.cmd.slice(0, typed);
    ctx.fillStyle = "#3dff7a";
    ctx.font = "700 34px 'JetBrains Mono', monospace";
    ctx.fillText(`$ ${cmdShown}`, 238, 122);
    const cursorOn =
      isLive || sinceChange > 1500 || Math.floor(sinceChange / 460) % 2 === 0;
    if (cursorOn) {
      ctx.fillRect(248 + ctx.measureText(`$ ${cmdShown}`).width, 94, 17, 34);
    }
    const activeRows = liveOutput ?? ch.rows;
    activeRows.forEach(([label, value], i) => {
      const y = 196 + i * 72;
      ctx.fillStyle = "rgba(238,246,238,0.94)";
      ctx.font = "500 29px 'JetBrains Mono', monospace";
      ctx.fillText(label, 238, y);
      ctx.textAlign = "right";
      ctx.fillStyle = "#3dff7a";
      ctx.font = "700 29px 'JetBrains Mono', monospace";
      ctx.fillText(value, w - 44, y);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(61,255,122,0.75)";
      ctx.fillRect(238, y + 16, (w - 282) * (0.55 + i * 0.18), 3);
      ctx.fillStyle = "rgba(61,255,122,0.22)";
      ctx.fillRect(238, y + 16, w - 282, 3);
    });
    ctx.fillStyle = "rgba(238,246,238,0.8)";
    ctx.font = "italic 500 27px Georgia, serif";
    ctx.fillText("think · create · solve", 238, 442);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 25px Archivo, sans-serif";
    ctx.fillText(ch.caption.split(" · ")[0] ?? "", w - 44, 462);
    ctx.fillStyle = "rgba(220,240,224,0.75)";
    ctx.font = "500 20px 'JetBrains Mono', monospace";
    ctx.fillText(ch.caption.split(" · ").slice(1).join(" · "), w - 44, 492);
    ctx.textAlign = "left";
    // Status bar.
    ctx.fillStyle = "#1faa52";
    ctx.fillRect(0, h - 40, w, 40);
    ctx.fillStyle = "#04140a";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText("⎇ main*  CSEC  ✓ 0 errors", 22, h - 13);
    ctx.textAlign = "right";
    ctx.fillText("UTF-8  LF  { } TypeScript", w - 24, h - 13);
    ctx.textAlign = "left";
    // Giant ghost word.
    ctx.fillStyle = "rgba(61,255,122,0.08)";
    ctx.font = "900 150px Archivo, sans-serif";
    ctx.fillText(WORDS[screenChapter] ?? "CSEC", 430, 470);
    // Subtle optical IPS subpixel phosphor micro-grid & panel-corner falloff.
    if (subpixelPattern) {
      ctx.save();
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = subpixelPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    const panelVig = ctx.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, w * 0.62);
    panelVig.addColorStop(0, "rgba(0,0,0,0)");
    panelVig.addColorStop(1, "rgba(0,0,0,0.24)");
    ctx.fillStyle = panelVig;
    ctx.fillRect(0, 0, w, h);
    if (screenOn < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - screenOn})`;
      ctx.fillRect(0, 0, w, h);
    }
    screenTex.needsUpdate = true;
  };
  const subpixelPattern = (() => {
    const t = document.createElement("canvas");
    t.width = 64;
    t.height = 64;
    const g = t.getContext("2d");
    if (!g) return null;
    for (let y = 0; y < 64; y += 2) {
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(0, y, 64, 1);
    }
    for (let x = 0; x < 64; x += 6) {
      g.fillStyle = "rgba(255,90,90,0.28)";
      g.fillRect(x, 0, 1, 64);
      g.fillStyle = "rgba(80,255,140,0.28)";
      g.fillRect(x + 2, 0, 1, 64);
      g.fillStyle = "rgba(90,170,255,0.28)";
      g.fillRect(x + 4, 0, 1, 64);
    }
    return screenCtx.createPattern(t, "repeat");
  })();
  drawScreen();
  opts.photos.forEach((p, i) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      photoImages[i] = img;
      photoBounceColors[i] = sampleBounceColor(img);
      if (i === 1) {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        shelfPicAMat.map = tex;
        shelfPicAMat.color.set("#ffffff");
        shelfPicAMat.needsUpdate = true;
      } else if (i === 0) {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        shelfPicBMat.map = tex;
        shelfPicBMat.color.set("#ffffff");
        shelfPicBMat.needsUpdate = true;
      }
      drawScreen();
      requestRender(60);
    };
    img.src = p.src;
  });

  const monitor = new THREE.Group();
  monitor.position.set(-0.28, 0, -1.62);
  monitor.rotation.y = 0.035;
  scene.add(monitor);
  const shell = rbox(5.78, 3.34, 0.17, 0.05, graphite, 0, 2.28, 0);
  monitor.add(shadowed(shell));
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.09),
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: "#ffffff",
      emissiveMap: screenTex,
      emissiveIntensity: 0.92,
      roughness: 0.32,
      metalness: 0,
    }),
  );
  screen.position.set(0, 2.32, 0.092);
  monitor.add(screen);
  // Optical IPS anti-glare micro-coat: fine etched grain, inner bezel chamfer
  // shadow/glint, and tiny micro-dust specks catching grazing room light.
  const screenCoatTex = canvasTexture(512, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const rand = rng(4409);
    for (let i = 0; i < data.length; i += 4) {
      const v = 138 + Math.floor((rand() - 0.5) * 26);
      data[i] = v;
      data[i + 1] = Math.min(255, v + 4);
      data[i + 2] = Math.min(255, v + 2);
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Faint inner bezel edge shadow & specular chamfer.
    const edgeL = ctx.createLinearGradient(0, 0, 22, 0);
    edgeL.addColorStop(0, "rgba(0,0,0,0.45)");
    edgeL.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = edgeL;
    ctx.fillRect(0, 0, 22, h);
    const edgeR = ctx.createLinearGradient(w, 0, w - 22, 0);
    edgeR.addColorStop(0, "rgba(0,0,0,0.45)");
    edgeR.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = edgeR;
    ctx.fillRect(w - 22, 0, 22, h);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    // ~36 microscopic optical glass dust specks.
    for (let i = 0; i < 36; i++) {
      const dx = 18 + rand() * (w - 36);
      const dy = 14 + rand() * (h - 28);
      const dr = 0.7 + rand() * 1.1;
      ctx.fillStyle = rand() > 0.35 ? "rgba(255,255,255,0.65)" : "rgba(220,248,232,0.5)";
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.09),
    new THREE.MeshPhysicalMaterial({
      color: "#dfeee6",
      map: screenCoatTex,
      roughnessMap: screenCoatTex,
      transparent: true,
      opacity: 0.095,
      roughness: 0.14,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.75,
      depthWrite: false,
    }),
  );
  screenGlass.position.set(0, 2.32, 0.1);
  screenGlass.renderOrder = 4;
  monitor.add(screenGlass);
  // Window reflection streak across the screen glass. Its opacity
  // follows the camera angle, so the glass feels physical as the
  // camera tracks, at the cost of one transparent plane.
  const streakTex = canvasTexture(256, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.38, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,252,240,0.55)");
    g.addColorStop(0.62, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
  const screenStreakMat = new THREE.MeshBasicMaterial({
    map: streakTex,
    transparent: true,
    opacity: 0.16,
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
        ctx.fillStyle = "rgba(225,235,226,0.8)";
        ctx.font = "900 30px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CSEC", 128, 34);
      }),
      transparent: true,
    }),
  );
  chinLogo.position.set(0, 0.68, 0.092);
  monitor.add(chinLogo);
  // Anodized aluminium monitor light bar casting warm downward task light onto the keyboard.
  const lightBar = new THREE.Group();
  lightBar.position.set(0, 4.02, 0.14);
  const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 20), darkAlu);
  barTube.rotation.z = Math.PI / 2;
  lightBar.add(shadowed(barTube));
  const barClamp = rbox(0.36, 0.13, 0.34, 0.02, darkAlu, 0, 0.01, -0.14);
  lightBar.add(shadowed(barClamp));
  const barDiffuser = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 0.05),
    new THREE.MeshBasicMaterial({ color: "#fff1d8" }),
  );
  barDiffuser.rotation.x = Math.PI / 2;
  barDiffuser.position.set(0, -0.052, 0.02);
  lightBar.add(barDiffuser);
  const barVeil = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.42),
    new THREE.MeshBasicMaterial({
      map: taskConeTex,
      color: "#fff0d4",
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  barVeil.position.set(0, -0.24, 0.05);
  barVeil.renderOrder = 6;
  lightBar.add(barVeil);
  monitor.add(lightBar);
  // Subtle horizontal anamorphic lens glint texture for bright practical lights.
  const anamorphicTex = canvasTexture(256, 32, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const hor = ctx.createLinearGradient(0, 0, w, 0);
    hor.addColorStop(0, "rgba(255,255,255,0)");
    hor.addColorStop(0.28, "rgba(255,255,255,0.22)");
    hor.addColorStop(0.5, "rgba(255,255,255,0.95)");
    hor.addColorStop(0.72, "rgba(255,255,255,0.22)");
    hor.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hor;
    ctx.fillRect(0, 0, w, h);
    const ver = ctx.createLinearGradient(0, 0, 0, h);
    ver.addColorStop(0, "rgba(0,0,0,1)");
    ver.addColorStop(0.38, "rgba(0,0,0,0.38)");
    ver.addColorStop(0.5, "rgba(0,0,0,0)");
    ver.addColorStop(0.62, "rgba(0,0,0,0.38)");
    ver.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = ver;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    const pin = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, 9);
    pin.addColorStop(0, "rgba(255,255,255,1)");
    pin.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = pin;
    ctx.fillRect(w / 2 - 10, h / 2 - 10, 20, 20);
  });
  const barGlintMat = new THREE.MeshBasicMaterial({
    map: anamorphicTex,
    color: "#ffeacc",
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const barGlint = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.09), barGlintMat);
  barGlint.position.set(0, 3.965, 0.17);
  barGlint.renderOrder = 6;
  monitor.add(barGlint);
  const powerLed = new THREE.Mesh(
    new THREE.CircleGeometry(0.028, 16),
    new THREE.MeshBasicMaterial({ color: "#3dff7a" }),
  );
  powerLed.position.set(2.62, 0.68, 0.095);
  monitor.add(powerLed);
  const ledGlintMat = new THREE.MeshBasicMaterial({
    map: anamorphicTex,
    color: "#3dff7a",
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ledGlint = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.055), ledGlintMat);
  ledGlint.position.set(2.62, 0.68, 0.105);
  ledGlint.renderOrder = 6;
  monitor.add(ledGlint);
  // Webcam lens in the top bezel with a glass glint, and the tiny
  // bezel screws in each corner.
  const webcam = new THREE.Mesh(
    new THREE.CircleGeometry(0.045, 20),
    std({ color: "#0b0e11", roughness: 0.18, metalness: 0.3, envMapIntensity: 1.4 }),
  );
  webcam.position.set(0, 3.9, 0.092);
  monitor.add(webcam);
  const webcamGlint = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 12),
    new THREE.MeshBasicMaterial({ color: "#bfe6ff" }),
  );
  webcamGlint.position.set(0.016, 3.916, 0.096);
  monitor.add(webcamGlint);
  for (const [bx, by] of [[-2.8, 0.66], [2.8, 0.66], [-2.8, 3.9], [2.8, 3.9]] as const) {
    const bs = new THREE.Mesh(new THREE.CircleGeometry(0.026, 14), screwMat);
    bs.position.set(bx, by, 0.09);
    monitor.add(bs);
  }
  const neck = rbox(0.34, 0.85, 0.14, 0.04, darkAlu, 0, 0.42, -0.14);
  neck.rotation.x = 0.08;
  monitor.add(shadowed(neck));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.09, 40), darkAlu);
  base.scale.set(1.25, 1, 0.72);
  base.position.set(0, 0.045, 0.05);
  monitor.add(shadowed(base));
  // Sticky notes on the lower bezel, each with handwriting and a
  // curled lower corner catching the light.
  const stickyNotes: Array<[string, string[]]> = [
    ["#f5d76e", ["etcpc", "practice", "daily!"]],
    ["#9be7a8", ["ship", "the", "portal"]],
    ["#f2a7bb", ["sunday", "tech", "talk"]],
  ];
  stickyNotes.forEach(([color, lines], i) => {
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.3),
      std({
        map: canvasTexture(128, 128, (ctx, w, h) => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, w, h);
          const shade = ctx.createLinearGradient(0, 0, 0, h);
          shade.addColorStop(0, "rgba(255,255,255,0.22)");
          shade.addColorStop(0.25, "rgba(255,255,255,0)");
          shade.addColorStop(1, "rgba(0,0,0,0.14)");
          ctx.fillStyle = shade;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "rgba(38,44,40,0.85)";
          ctx.font = "italic 700 25px Georgia, serif";
          lines.forEach((line, li) => ctx.fillText(line, 14, 42 + li * 32));
        }),
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    note.position.set(1.55 + i * 0.34, 0.52 - (i % 2) * 0.05, 0.1);
    note.rotation.set(-0.1, 0, (i - 1) * 0.09);
    monitor.add(note);
  });
  scene.add(cable([[0.5, 1.15, -1.78], [0.85, 0.45, -1.9], [1.7, 0.08, -1.72], [2.9, 0.1, -1.62], [3.4, 0.55, -1.55]], 0.032));

  // ---------- tower with glass side ----------
  const tower = new THREE.Group();
  tower.position.set(3.52, 0, -0.85);
  tower.rotation.y = 0.3;
  scene.add(tower);
  const TW = 1.28;
  const TH = 3.62;
  const TD = 2.72;
  const front = rbox(TW, TH, 0.12, 0.05, std({ map: perforatedTexture(), roughness: 0.5, metalness: 0.55, bumpMap: noise, bumpScale: 0.7 }), 0, TH / 2, TD / 2);
  tower.add(shadowed(front));
  const topPanel = rbox(TW, 0.1, TD, 0.04, graphite, 0, TH + 0.02, 0);
  tower.add(shadowed(topPanel));
  const backPanel = rbox(TW, TH, 0.1, 0.04, graphite, 0, TH / 2, -TD / 2);
  tower.add(shadowed(backPanel));
  const rightPanel = rbox(0.09, TH, TD, 0.04, darkAlu, TW / 2, TH / 2, 0);
  tower.add(shadowed(rightPanel));
  const bottomPanel = rbox(TW, 0.12, TD, 0.04, graphite, 0, 0.06, 0);
  tower.add(shadowed(bottomPanel));
  for (const [fx, fz] of [[-0.5, 1.15], [0.5, 1.15], [-0.5, -1.15], [0.5, -1.15]] as const) {
    const foot = rbox(0.18, 0.09, 0.3, 0.03, blackPlastic, fx, -0.02, fz);
    tower.add(foot);
  }
  // Interior: motherboard, GPU, RAM, cooler, PSU shroud.
  const mobo = new THREE.Mesh(
    new THREE.PlaneGeometry(TD - 0.25, TH - 0.5),
    std({ map: moboTexture(), roughness: 0.62, metalness: 0.25 }),
  );
  mobo.rotation.y = -Math.PI / 2;
  mobo.position.set(TW / 2 - 0.14, TH / 2 + 0.1, 0);
  tower.add(mobo);
  const gpu = rbox(0.16, 0.52, 1.65, 0.05, blackPlastic, 0.12, 1.62, -0.18);
  tower.add(shadowed(gpu));
  const gpuStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.07, 1.5),
    new THREE.MeshStandardMaterial({ color: "#062b16", emissive: "#3dff7a", emissiveIntensity: 2.2, roughness: 0.4 }),
  );
  gpuStrip.position.set(0.02, 1.82, -0.18);
  tower.add(gpuStrip);
  const gpuFanTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = "#14171a";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(200,215,205,0.5)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#2b3138";
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate((i / 9) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(58, 0, 52, 24, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#39414a";
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.fill();
  });
  for (const gz of [-0.62, 0.26]) {
    const gf = new THREE.Mesh(
      new THREE.CircleGeometry(0.21, 28),
      std({ map: gpuFanTex, roughness: 0.55 }),
    );
    gf.rotation.y = -Math.PI / 2;
    gf.position.set(0.03, 1.62, gz);
    tower.add(gf);
  }
  for (let i = 0; i < 4; i++) {
    const ram = rbox(0.05, 0.78, 0.14, 0.015, std({ color: "#20262d", roughness: 0.45, metalness: 0.4 }), 0.3, 2.78, 0.52 + i * 0.2);
    tower.add(ram);
    const ramGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.05, 0.14),
      new THREE.MeshStandardMaterial({
        color: "#0a2e18",
        emissive: i % 2 ? "#3dff7a" : "#7dd7ff",
        emissiveIntensity: 1.9,
        roughness: 0.4,
      }),
    );
    ramGlow.position.set(0.3, 3.19, 0.52 + i * 0.2);
    tower.add(ramGlow);
  }
  const cooler = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.24, 32), darkAlu);
  cooler.rotation.z = Math.PI / 2;
  cooler.position.set(0.3, 2.82, -0.42);
  tower.add(shadowed(cooler));
  const shroud = rbox(TW - 0.16, 0.72, TD - 0.2, 0.04, graphite, 0, 0.48, 0);
  tower.add(shadowed(shroud));
  const shroudLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 64, (ctx) => {
        ctx.clearRect(0, 0, 256, 64);
        ctx.fillStyle = "rgba(61,255,122,0.9)";
        ctx.font = "900 40px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CSEC", 128, 44);
      }),
      transparent: true,
    }),
  );
  shroudLogo.rotation.y = -Math.PI / 2;
  shroudLogo.position.set(-TW / 2 + 0.1, 0.5, 0.35);
  tower.add(shroudLogo);
  // Power cables with combs: the 24-pin run to the motherboard
  // edge and the GPU feed dropping from the shroud, braided like
  // the desk cables so the interior reads as a real build.
  tower.add(cable([[0.34, 0.86, 0.95], [0.3, 1.5, 1.02], [0.34, 2.2, 0.98], [0.4, 2.62, 0.9]], 0.055));
  tower.add(cable([[0.05, 0.86, -0.35], [-0.02, 1.25, -0.4], [0.02, 1.58, -0.55]], 0.04));
  tower.add(cable([[0.3, 3.35, -0.75], [0.32, 2.95, -0.85], [0.36, 2.6, -0.8]], 0.035));
  for (const cy of [1.35, 1.95]) {
    const comb = rbox(0.14, 0.05, 0.16, 0.015, blackPlastic, 0.32, cy, 1.0);
    tower.add(comb);
  }
  // SSD on the shroud with its label facing the glass.
  const ssd = rbox(0.07, 0.42, 0.72, 0.02, darkAlu, -0.34, 0.98, 0.62);
  tower.add(shadowed(ssd));
  const ssdLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.32),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = "#10151a";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#3dff7a";
        ctx.font = "900 44px Archivo, sans-serif";
        ctx.fillText("CSEC", 18, 56);
        ctx.fillStyle = "rgba(225,238,228,0.8)";
        ctx.font = "700 26px 'JetBrains Mono', monospace";
        ctx.fillText("NVME 1TB", 18, 98);
      }),
    }),
  );
  ssdLabel.rotation.y = -Math.PI / 2;
  ssdLabel.position.set(-0.38, 0.98, 0.62);
  tower.add(ssdLabel);

  // Spinning intake fans behind the glass.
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
  // Motion-blur disc texture: swept arcs, so spinning fans read
  // as blurred rotors instead of crisp pinwheels.
  const fanBlurTex = canvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const rand = rng(88);
    for (let i = 0; i < 130; i++) {
      const r = 34 + rand() * 86;
      const a0 = rand() * Math.PI * 2;
      ctx.strokeStyle = rand() > 0.45 ? "rgba(190,205,198,0.16)" : "rgba(20,26,24,0.2)";
      ctx.lineWidth = 3 + rand() * 9;
      ctx.beginPath();
      ctx.arc(128, 128, r, a0, a0 + 0.5 + rand() * 1.1);
      ctx.stroke();
    }
    const hub = ctx.createRadialGradient(128, 128, 2, 128, 128, 40);
    hub.addColorStop(0, "rgba(70,80,88,0.9)");
    hub.addColorStop(1, "rgba(70,80,88,0)");
    ctx.fillStyle = hub;
    ctx.fillRect(0, 0, 256, 256);
  });
  for (let i = 0; i < 3; i++) {
    const fan = new THREE.Group();
    fan.position.set(-0.18, 2.95 - i * 0.92, TD / 2 - 0.34);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.045, 12, 40),
      std({ color: "#22262b", roughness: 0.45, metalness: 0.4 }),
    );
    fan.add(ring);
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.016, 8, 44),
      new THREE.MeshStandardMaterial({ color: "#062b16", emissive: "#3dff7a", emissiveIntensity: 1.25, roughness: 0.4 }),
    );
    fan.add(ledRing);
    const rotor = new THREE.Group();
    const blades = new THREE.Mesh(fanBladeGeo, std({ color: "#31373f", roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }));
    rotor.add(blades);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 24), graphite);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    fan.add(rotor);
    const blur = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 36),
      new THREE.MeshBasicMaterial({ map: fanBlurTex, transparent: true, opacity: 0.82, depthWrite: false }),
    );
    blur.position.z = 0.045;
    blur.renderOrder = 2;
    fan.add(blur);
    fans.push(rotor);
    tower.add(fan);
  }
  // Tempered glass side with edge tint + thumbscrews.
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(TD - 0.06, TH - 0.06),
    new THREE.MeshPhysicalMaterial({
      color: "#cfe4da",
      transparent: true,
      opacity: 0.13,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 2.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(-TW / 2 - 0.01, TH / 2, 0);
  glass.renderOrder = 5;
  tower.add(glass);
  // Diagonal window streak on the tempered glass plus a soft LED
  // halo inside, both additive planes. The streak slides with the
  // camera so the glass reflection parallaxes like real glass.
  const glassStreakMat = new THREE.MeshBasicMaterial({
    map: streakTex,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glassStreak = new THREE.Mesh(new THREE.PlaneGeometry(TD - 0.1, TH - 0.1), glassStreakMat);
  glassStreak.rotation.y = -Math.PI / 2;
  glassStreak.position.set(-TW / 2 - 0.025, TH / 2, 0);
  glassStreak.renderOrder = 6;
  tower.add(glassStreak);
  const towerHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.3), haloMat("#3dff7a", 0.07));
  towerHalo.rotation.y = -Math.PI / 2;
  towerHalo.position.set(-TW / 2 + 0.06, TH / 2, 0.15);
  towerHalo.renderOrder = 3;
  tower.add(towerHalo);
  const towerGlintMat = new THREE.MeshBasicMaterial({
    map: anamorphicTex,
    color: "#3dff7a",
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const towerGlint = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.08), towerGlintMat);
  towerGlint.rotation.y = -Math.PI / 2;
  towerGlint.position.set(-TW / 2 - 0.03, 2.95, TD / 2 - 0.34);
  towerGlint.renderOrder = 7;
  tower.add(towerGlint);
  for (const [sy, sz] of [[0.24, 1.18], [0.24, -1.18], [TH - 0.24, 1.18], [TH - 0.24, -1.18]] as const) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 18), screwMat);
    screw.rotation.z = Math.PI / 2;
    screw.position.set(-TW / 2 - 0.03, sy, sz);
    tower.add(screw);
  }

  // ---------- mouse + desk props ----------
  const mouse = new THREE.Group();
  mouse.position.set(3.08, 0.07, 1.48);
  mouse.rotation.y = -0.3;
  scene.add(mouse);
  const mouseBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 40, 28),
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
  // Treaded scroll wheel: rubber ridges in the bump map so the
  // wheel catches light tooth by tooth at macro distance.
  const treadTex = canvasTexture(128, 32, (ctx, w, h) => {
    ctx.fillStyle = "#3a3a3a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#c8c8c8";
    for (let x = 0; x < w; x += 10) ctx.fillRect(x, 0, 4, h);
  });
  treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping;
  treadTex.colorSpace = THREE.NoColorSpace;
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.07, 28),
    std({ color: "#1c2024", roughness: 0.62, bumpMap: treadTex, bumpScale: 1.6 }),
  );
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.3, -0.34);
  mouse.add(wheel);
  // DPI button behind the wheel and a second side button.
  const dpiBtn = rbox(0.09, 0.035, 0.16, 0.015, graphite, 0, 0.335, -0.13);
  dpiBtn.rotation.x = 0.18;
  mouse.add(dpiBtn);
  const wheelGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.012, 8, 24),
    new THREE.MeshStandardMaterial({ color: "#062b16", emissive: "#3dff7a", emissiveIntensity: 1.8 }),
  );
  wheelGlow.rotation.y = Math.PI / 2;
  wheelGlow.position.copy(wheel.position);
  mouse.add(wheelGlow);
  for (const sx of [-0.16, 0.16]) {
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.02, 0.42), blackPlastic);
    groove.position.set(sx, 0.315, -0.3);
    groove.rotation.x = 0.22;
    mouse.add(groove);
  }
  const sideBtn = rbox(0.03, 0.07, 0.3, 0.012, graphite, -0.35, 0.17, -0.05);
  mouse.add(sideBtn);
  const sideBtn2 = rbox(0.03, 0.07, 0.22, 0.012, graphite, -0.355, 0.17, 0.26);
  mouse.add(sideBtn2);
  // Glowing logo on the palm rest.
  const mouseLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.11),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 96, (ctx) => {
        ctx.clearRect(0, 0, 256, 96);
        ctx.fillStyle = "rgba(61,255,122,0.95)";
        ctx.font = "900 58px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CSEC", 128, 66);
      }),
      transparent: true,
      opacity: 0.9,
    }),
  );
  mouseLogo.position.set(0, 0.335, 0.3);
  mouseLogo.rotation.x = -1.15;
  mouse.add(mouseLogo);
  scene.add(cable([[3.0, 0.24, 0.98], [2.72, 0.08, 0.35], [3.05, 0.07, -0.35], [3.42, 0.3, -1.05]], 0.02));

  // Notebook + pen, left of the keyboard.
  const notebook = new THREE.Group();
  notebook.position.set(-3.02, 0.03, 1.32);
  notebook.rotation.y = 0.3;
  scene.add(notebook);
  const cover = rbox(1.25, 0.07, 1.7, 0.03, std({ color: "#1d3a28", roughness: 0.72, bumpMap: noise, bumpScale: 0.5 }), 0, 0.035, 0);
  notebook.add(shadowed(cover));
  const pages = rbox(1.16, 0.05, 1.6, 0.02, std({ color: "#f1ead9", roughness: 0.92 }), 0.03, 0.085, 0);
  notebook.add(shadowed(pages));
  const pageLines = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 1.42),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 360, (ctx, w, h) => {
        ctx.fillStyle = "#f4eedd";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(90,120,160,0.4)";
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
        ctx.fillStyle = "rgba(30,45,36,0.75)";
        ctx.font = "italic 500 19px Georgia, serif";
        ctx.fillText("think, create, solve", 22, 96);
        ctx.fillText("etcpc -> icpc", 22, 148);
        ctx.fillText("ship it.", 22, 200);
      }),
    }),
  );
  pageLines.rotation.x = -Math.PI / 2;
  pageLines.position.set(0.03, 0.113, 0);
  notebook.add(pageLines);
  // Spiral binding merged into one mesh, plus the elastic closure
  // band across the cover.
  const ringGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const ring = new THREE.TorusGeometry(0.055, 0.012, 8, 18);
    ring.rotateY(Math.PI / 2);
    ring.translate(-0.6, 0.075, -0.68 + i * 0.17);
    ringGeos.push(ring);
  }
  const spiral = new THREE.Mesh(mergeGeometries(ringGeos)!, screwMat);
  notebook.add(spiral);
  const elastic = rbox(0.05, 0.02, 1.72, 0.008, std({ color: "#10160f", roughness: 0.85 }), 0.48, 0.125, 0);
  notebook.add(elastic);
  const pen = new THREE.Group();
  pen.position.set(0.78, 0.09, 0.25);
  pen.rotation.set(0, -0.5, Math.PI / 2);
  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 18), std({ color: "#14532d", roughness: 0.35, metalness: 0.3 }));
  pen.add(shadowed(penBody));
  const penTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.14, 18), screwMat);
  penTip.position.y = -0.5;
  penTip.rotation.x = Math.PI;
  pen.add(penTip);
  notebook.add(pen);

  // Ceramic mug behind the mouse.
  const mug = new THREE.Group();
  mug.position.set(3.88, 0, 0.58);
  scene.add(mug);
  const mugMat = new THREE.MeshPhysicalMaterial({ color: "#e8e2d4", roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.52, 36, 1, true), mugMat);
  cup.position.y = 0.26;
  mug.add(shadowed(cup));
  const cupBottom = new THREE.Mesh(new THREE.CircleGeometry(0.2, 36), mugMat);
  cupBottom.rotation.x = -Math.PI / 2;
  cupBottom.position.y = 0.012;
  mug.add(cupBottom);
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.215, 36),
    std({ color: "#2a1608", roughness: 0.12, envMapIntensity: 1.2 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.46;
  mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 12, 28, Math.PI), mugMat);
  handle.position.set(0.25, 0.27, 0);
  handle.rotation.z = -Math.PI / 2;
  mug.add(shadowed(handle));
  const mugBand = new THREE.Mesh(new THREE.CylinderGeometry(0.243, 0.233, 0.13, 36, 1, true), std({ color: "#177245", roughness: 0.4 }));
  mugBand.position.y = 0.3;
  mug.add(mugBand);
  const mugLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.09),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 80, (ctx) => {
        ctx.clearRect(0, 0, 256, 80);
        ctx.fillStyle = "#eafff0";
        ctx.font = "900 52px Archivo, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CSEC", 128, 56);
      }),
      transparent: true,
    }),
  );
  mugLogo.position.set(0, 0.3, 0.242);
  mug.add(mugLogo);
  // Steam: three soft sprites rising and swaying over the coffee.
  // They animate only while frames already render (scroll, boot,
  // presses) and rest as a faint wisp when the scene sleeps.
  const steamSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: radialTex,
        color: "#ffffff",
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      }),
    );
    sprite.scale.set(0.2, 0.46, 1);
    sprite.position.set(0, 0.68 + i * 0.22, 0);
    sprite.renderOrder = 6;
    mug.add(sprite);
    steamSprites.push(sprite);
  }

  // ---------- polaroid prints ----------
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
    const card = rbox(1.06, 1.32, 0.035, 0.02, std({ color: "#f3efe6", roughness: 0.86, bumpMap: noise, bumpScale: 0.25 }), 0, 0, 0);
    group.add(shadowed(card));
    // Glossy photo paper: clearcoat sheen over the print, matte
    // card around it, the way a real polaroid catches light.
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
      new THREE.MeshStandardMaterial({ color: "#e9e2c8", transparent: true, opacity: 0.62, roughness: 0.6, depthWrite: false }),
    );
    tape.position.set(0, 0.68, 0.026);
    tape.rotation.z = 0.06;
    tape.renderOrder = 3;
    group.add(tape);
    scene.add(group);
    return { group, photoMat, captionTex, captionCanvas, index: -1, baseY: group.position.y, baseRotZ: rotZ };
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
    ctx.fillStyle = "#3c463e";
    ctx.font = "italic 500 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(photo.caption, 256, 56, 480);
    ctx.fillStyle = "rgba(90,100,90,0.8)";
    ctx.font = "700 21px 'JetBrains Mono', monospace";
    ctx.fillText("CSEC ASTU", 256, 98);
    print.captionTex.needsUpdate = true;
  };

  // ---------- keyword caps ----------
  // The lifted spelling caps are the macro subject, so each one is
  // built like a real moulded cap: detailed dished shell, thick
  // underside walls around a hollow cavity, a cross socket boss,
  // legend relief, and its own contact shadow plus backlight pool
  // lying flat on the board below it. Seven caps total, all static
  // geometry and shared radial textures, so the realism costs no
  // per-frame work beyond transforms the timeline already sets.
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
  const kwTexCache = new Map<string, { tex: THREE.CanvasTexture; bumpTex: THREE.CanvasTexture }>();
  const getKwTextures = (label: string, green: boolean) => {
    const key = `${green ? "g" : "d"}:${label}`;
    const cached = kwTexCache.get(key);
    if (cached) return cached;
    const capCanvas = document.createElement("canvas");
    capCanvas.width = 512;
    capCanvas.height = 512;
    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = 512;
    bumpCanvas.height = 512;
    const ctx = capCanvas.getContext("2d")!;
    drawCapFace(ctx, 0, 0, 512, label, undefined, green, green ? 1.8 : 1);
    drawKeywordCapFinish(ctx, 512, label, green);
    const bumpCtx = bumpCanvas.getContext("2d")!;
    drawKeywordCapBump(bumpCtx, 512, label);
    const tex = new THREE.CanvasTexture(capCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.colorSpace = THREE.NoColorSpace;
    bumpTex.anisotropy = 8;
    const entry = { tex, bumpTex };
    kwTexCache.set(key, entry);
    return entry;
  };
  const kwInitialDark = getKwTextures("C", false);
  const kwInitialGreen = getKwTextures("ENTER", true);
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
  // Thick PBT wall frame: a rounded-rect ring extruded under the
  // shell, so the declined cap shows real wall thickness around a
  // hollow underside instead of a paper-thin open loft.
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
    curveSegments: 10,
  });
  kwWallGeo.rotateX(Math.PI / 2);
  const kwCavityGeo = new RoundedBoxGeometry(0.72, 0.035, 0.72, 2, 0.05);
  const kwBossGeo = new THREE.CylinderGeometry(0.125, 0.145, 0.17, 24);
  const kwSocketGeoA = new THREE.BoxGeometry(0.25, 0.035, 0.07);
  const kwSocketGeoB = new THREE.BoxGeometry(0.07, 0.035, 0.25);
  const kwRibGeoA = new THREE.BoxGeometry(0.62, 0.09, 0.045);
  const kwRibGeoB = new THREE.BoxGeometry(0.045, 0.09, 0.62);
  const makeKwCap = (green = false): KwCap => {
    const group = new THREE.Group();
    const initial = green ? kwInitialGreen : kwInitialDark;
    const mat = new THREE.MeshPhysicalMaterial({
      map: initial.tex,
      roughness: 0.46,
      roughnessMap: noise,
      metalness: 0,
      bumpMap: initial.bumpTex,
      bumpScale: 0.055,
      clearcoat: 0.22,
      clearcoatRoughness: 0.46,
      sheen: 0.34,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color("#dfe8e2"),
      specularIntensity: 0.62,
      envMapIntensity: 1.08,
    });
    // Version-proof grazing-angle studio Fresnel rim computed in vertex shader.
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `varying float vRim;\n${shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vRim = pow(max(1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz))), 0.0001), 2.8);`,
      )}`;
      shader.fragmentShader = `varying float vRim;\n${shader.fragmentShader.replace(
        "#include <tonemapping_fragment>",
        `gl_FragColor.rgb += vec3(0.86, 0.94, 0.90) * (vRim * 0.065);
         #include <tonemapping_fragment>`,
      )}`;
    };
    const mesh = new THREE.Mesh(kwShellGeo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    // Underside: wall frame, recessed cavity roof, reinforcing
    // ribs and the cross socket that grips the switch stem. The
    // switch stem itself stays on the board in its housing.
    const undersideMat = new THREE.MeshPhysicalMaterial({
      color: green ? "#1d7a3f" : "#454d55",
      map: absScan,
      roughness: 0.58,
      metalness: 0,
      bumpMap: absScan,
      bumpScale: 0.35,
      clearcoat: 0.08,
      clearcoatRoughness: 0.7,
      envMapIntensity: 0.72,
    });
    const wall = new THREE.Mesh(kwWallGeo, undersideMat);
    wall.position.y = 0.035;
    wall.castShadow = false;
    wall.receiveShadow = true;
    group.add(wall);
    const cavity = new THREE.Mesh(
      kwCavityGeo,
      std({ color: green ? "#0d4d24" : "#171b20", roughness: 0.72, envMapIntensity: 0.35 }),
    );
    cavity.position.y = 0.085;
    cavity.receiveShadow = true;
    group.add(cavity);
    const ribMat = std({ color: green ? "#176b36" : "#31383f", roughness: 0.62, envMapIntensity: 0.5 });
    const ribA = new THREE.Mesh(kwRibGeoA, ribMat);
    ribA.position.y = 0.025;
    const ribB = new THREE.Mesh(kwRibGeoB, ribMat);
    ribB.position.y = 0.025;
    group.add(ribA, ribB);
    const boss = new THREE.Mesh(kwBossGeo, undersideMat);
    boss.position.y = -0.015;
    boss.castShadow = false;
    group.add(boss);
    const socketMat = std({ color: "#090c0f", roughness: 0.8, envMapIntensity: 0.2 });
    const socketA = new THREE.Mesh(kwSocketGeoA, socketMat);
    socketA.position.y = -0.104;
    const socketB = new THREE.Mesh(kwSocketGeoB, socketMat);
    socketB.position.y = -0.104;
    group.add(socketA, socketB);
    // Halo that travels with the cap, strongest on the press.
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
    // Board-level grounding, kept in scene space so both pools lie
    // flat on the switch plate while the cap declines above them.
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
  const kwCaps: KwCap[] = Array.from({ length: 6 }, () => makeKwCap());
  const enterCap = makeKwCap(true);
  const paintKwCap = (cap: KwCap, label: string) => {
    if (cap.letter === label) return;
    cap.letter = label;
    const entry = getKwTextures(label, cap.green);
    cap.mat.map = entry.tex;
    cap.mat.bumpMap = entry.bumpTex;
  };
  paintKwCap(enterCap, "ENTER");
  // Pre-warm all unique keyword letters upfront (fast ImageData tiles, zero mid-scroll stutter).
  for (const ch of "ABCDEILNPSTUV") {
    getKwTextures(ch, false);
  }

  // Dual-layer atmospheric dust & optical bokeh motes (1 draw call):
  // 140 crisp sunbeam micro-motes + 50 softer foreground air bokeh discs.
  const dustCount = 190;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSize = new Float32Array(dustCount);
  const dustAlpha = new Float32Array(dustCount);
  const dustSeed = new Float32Array(dustCount);
  {
    const rand = rng(2027);
    for (let i = 0; i < dustCount; i++) {
      if (i < 140) {
        const t = rand();
        dustPos[i * 3] = lerp(-4.4, 0.9, t) + (rand() - 0.5) * 1.7;
        dustPos[i * 3 + 1] = lerp(4.2, 0.3, t) + (rand() - 0.5) * 1.1;
        dustPos[i * 3 + 2] = -2.2 + rand() * 2.8;
        dustSize[i] = 0.028 + rand() * 0.027;
        dustAlpha[i] = 0.55 + rand() * 0.4;
      } else {
        dustPos[i * 3] = (rand() - 0.5) * 8.4;
        dustPos[i * 3 + 1] = 0.25 + rand() * 3.15;
        dustPos[i * 3 + 2] = -1.5 + rand() * 4.9;
        dustSize[i] = 0.065 + rand() * 0.06;
        dustAlpha[i] = 0.16 + rand() * 0.18;
      }
      dustSeed[i] = rand() * Math.PI * 2;
    }
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute("aAlpha", new THREE.BufferAttribute(dustAlpha, 1));
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(dustSeed, 1));
  const dustUniforms = {
    uColor: { value: beamColor.clone() },
    uOpacity: { value: 0.42 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
    uTime: { value: 0 },
  };
  const dustMat = new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSeed;
      uniform float uPixelRatio;
      uniform float uTime;
      varying float vAlpha;
      varying float vTwinkle;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vAlpha = aAlpha;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 1.5 + aSeed);
        gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.2, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vTwinkle;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        if (r > 1.0) discard;
        float disc = pow(max(1.0 - r, 0.0001), 2.2) * 0.75 + smoothstep(1.0, 0.35, r) * 0.25;
        gl_FragColor = vec4(uColor, disc * vAlpha * vTwinkle * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // ---------- state + render loop ----------
  // One velocity-damped master timeline: scroll sets the target,
  // the scene glides to it on a fast critically damped spring and
  // sleeps when settled. Reverse scroll retraces the same path.
  let progress = -1;
  let targetProgress = -1;
  const bootStart = opts.boot ? performance.now() : -1;
  let bootSkipped = !opts.boot;
  let spotlight = opts.spotlightVisible;
  let chapterShown = -1;
  let printSwapAt = 0;
  let disposed = false;
  const presses = new Map<number, number>();
  const prevScrollPressed = new Uint8Array(7);
  const boardPresses = new Map<number, number>();
  const boardTouched = new Set<number>();
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const introPos = new THREE.Vector3(-1.5, 0.66, 2.9);
  const introArcPos = new THREE.Vector3(-0.35, 0.98, 3.7);
  const introLook = new THREE.Vector3(-0.55, 0.45, 1.35);
  const macroPos = new THREE.Vector3();
  const macroLook = new THREE.Vector3();
  const ROUTE_POSES: Record<"work" | "events" | "partner", { pos: [number, number, number]; look: [number, number, number]; fovDelta: number }> = {
    work: { pos: [-0.95, 2.36, 3.85], look: [-0.18, 2.12, -1.45], fovDelta: -2.5 },
    events: { pos: [-2.05, 1.88, 3.65], look: [-1.25, 0.58, -0.52], fovDelta: -1.8 },
    partner: { pos: [1.58, 1.48, 3.65], look: [0.82, 0.34, 1.08], fovDelta: -3.0 },
  };
  let currentRoute: SceneRoute = "home";
  let lastSubRoute: "work" | "events" | "partner" = "work";
  let routeBlend = 0;
  const routeFromPos = new THREE.Vector3();
  const routeFromLook = new THREE.Vector3();
  const routeToPos = new THREE.Vector3();
  const routeToLook = new THREE.Vector3();
  const routeGoalPos = new THREE.Vector3();
  const routeGoalLook = new THREE.Vector3();
  let routeCrossStart = -10000;
  let routeFromFov = 0;
  let routeToFov = 0;
  let routeGoalFov = 0;
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  let baseFov = 34;
  const isPhone = () => canvas.clientWidth < 760;
  const dprTiers = () => (isPhone() ? [1.25, 1.05, 0.9, 0.8] : [1.5, 1.25, 1.0, 0.85]);
  let dprTier = 0;
  let slowFrames = 0;
  let lastDropAt = 0;
  let visible = true;
  let shadowsDirty = true;
  const lastShadowKeyPos = new THREE.Vector3(999, 999, 999);
  let canvasRect = canvas.getBoundingClientRect();

  // Pre-build remaining room reflection envs staggered after mount so PMREM never stalls mid-scroll.
  const envTimers: number[] = [];
  for (let idx = 1; idx < ROOMS.length; idx++) {
    envTimers.push(window.setTimeout(() => { if (!disposed) buildStudioEnv(idx); }, 250 + idx * 140));
  }

  const applySize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const tier = dprTiers()[dprTier] ?? 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier));
    renderer.setSize(w, h, false);
    canvasRect = canvas.getBoundingClientRect();
    camera.aspect = w / h;
    baseFov = camera.aspect < 0.8 ? 54 : camera.aspect < 1.2 ? 44 : 34;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
    key.shadow.mapSize.set(isPhone() ? 768 : 1024, isPhone() ? 768 : 1024);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
    shadowsDirty = true;
  };
  applySize();
  const resizeObserver = new ResizeObserver(() => {
    applySize();
    requestRender(60);
  });
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

  let raf = 0;
  let readySent = false;
  let animUntil = 0;
  let lastFrameAt = 0;
  function requestRender(ms = 0) {
    if (disposed || !visible) return;
    animUntil = Math.max(animUntil, performance.now() + ms);
    if (!raf) raf = requestAnimationFrame(frame);
  }

  const applyRig = (roomFloat: number) => {
    const i = Math.min(3, Math.floor(roomFloat));
    const frac = smooth(clamp((roomFloat - i - 0.32) / 0.36));
    const a = ROOMS[i]!;
    const b = ROOMS[i + 1]!;
    key.color.copy(tmpColorA.set(a.key)).lerp(tmpColorB.set(b.key), frac);
    key.intensity = lerp(a.keyIntensity, b.keyIntensity, frac);
    key.position.set(
      lerp(a.keyPos[0], b.keyPos[0], frac),
      lerp(a.keyPos[1], b.keyPos[1], frac),
      lerp(a.keyPos[2], b.keyPos[2], frac),
    );
    hemi.color.copy(tmpColorA.set(a.hemiSky)).lerp(tmpColorB.set(b.hemiSky), frac);
    hemi.groundColor.copy(tmpColorA.set(a.hemiGround)).lerp(tmpColorB.set(b.hemiGround), frac);
    hemi.intensity = lerp(a.hemiIntensity, b.hemiIntensity, frac);
    renderer.toneMappingExposure = lerp(a.exposure, b.exposure, frac);
    scene.environmentIntensity = lerp(a.env, b.env, frac) * 1.14;
    if (scene.fog) {
      scene.fog.color.copy(tmpColorA.set(a.fog)).lerp(tmpColorB.set(b.fog), frac);
      bgColor.copy(scene.fog.color);
    }
    const accent = lerp(a.accent, b.accent, frac);
    (ledStrip.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 * accent;
    // Sync studio window bays and warm wall bias with room rig.
    const winLeft = lerp(0.18, 0.92, clamp(1 - key.position.x / 5));
    const winRight = lerp(0.18, 0.92, clamp(1 + key.position.x / 5));
    winGlowLeftMat.color.copy(key.color);
    winGlowLeftMat.opacity = winLeft;
    winGlowRightMat.color.copy(key.color);
    winGlowRightMat.opacity = winRight;
    wallBiasLight.intensity = lerp(2.2, 3.8, clamp((accent - 0.48) / 0.65));
    wallBiasMat.opacity = lerp(0.14, 0.28, clamp((accent - 0.48) / 0.65));
    taskLightMat.opacity = 0.065 + accent * 0.045;
    // Light shaft follows the room: window side, tilt, tint and
    // strength, crossfading with the key light so the shaft and
    // the shadows always come from the same window. Chapter
    // colour temperature is carried by key, hemi and shaft tint
    // together; ACES gives the highlight roll-off, and exposure
    // stays low enough that blacks stay deep without crushing.
    const sa = SHAFTS[i]!;
    const sb = SHAFTS[i + 1]!;
    shaftOpacity = lerp(sa.op, sb.op, frac);
    shaftX = lerp(sa.x, sb.x, frac);
    const shaftRot = lerp(sa.rot, sb.rot, frac);
    beamColor.copy(tmpColorA.set(sa.color)).lerp(tmpColorB.set(sb.color), frac);
    for (const bu of beamUniforms) {
      bu.uColor.value.copy(beamColor);
      bu.uOpacity.value = shaftOpacity;
    }
    beamGroup.position.x = shaftX;
    beamGroup.rotation.z = shaftRot;
    beamGroup.scale.x = shaftX < 0 ? 1 : -1;
    // Back-wall Venetian gobo follows the active window side and light hue.
    wallGobo.position.x = shaftX * 1.08;
    wallGobo.rotation.z = shaftRot * 0.35;
    wallGoboMat.color.copy(beamColor);
    wallGoboMat.opacity = shaftOpacity * 0.72;
    // Window patch on the oak follows the same window: side,
    // tint and strength, fading as it crosses behind the mat
    // during a room change.
    windowPatch.position.x = Math.sign(shaftX || 1) * 5.6;
    windowPatch.rotation.z = shaftRot * 0.55;
    patchMat.color.copy(beamColor);
    patchMat.opacity = shaftOpacity * 0.62 * clamp(Math.abs(shaftX) / 3.1);
    // Grounding shadow falls away from the window, and the rim
    // light sits opposite the key, so every room's light comes
    // from one believable direction.
    floorShadow.position.x = 0.2 - Math.sign(shaftX || 1) * 0.85;
    backShadow.position.x = 0.2 - Math.sign(shaftX || 1) * 0.5;
    rim.position.x = -key.position.x * 0.62;
    return accent;
  };

  const update = (now: number, dt: number) => {
    const roomFloat = clamp(progress, 0, 4);
    const accent = applyRig(roomFloat);
    // Procedural studio IBL: build the next room early, swap at
    // the midpoint with a short intensity dip so reflections move.
    const envIdx = clamp(Math.round(roomFloat), 0, 4);
    buildStudioEnv(envIdx);
    buildStudioEnv(Math.min(4, envIdx + 1));
    const studioEnv = studioEnvs.get(envIdx);
    if (studioEnv && envRoom !== envIdx) {
      envRoom = envIdx;
      scene.environment = studioEnv;
      envDipUntil = now + 420;
    }
    if (now < envDipUntil) {
      scene.environmentIntensity *= 0.72 + 0.28 * (1 - (envDipUntil - now) / 420);
    }
    const chapter = clamp(Math.round(progress), 0, 4);
    const hero = progress < -0.45;
    const center = hero ? -1 : chapter;
    const word = hero ? "CSEC" : (WORDS[chapter] ?? "CSEC");
    // Boot sequence, performed by the real scene over 3s: extreme
    // macro on a keycap in near-dark, backlight ignites row by row,
    // the monitor flickers on to the club photo, C S E C caps press
    // on the board, then the camera cranes back and up revealing
    // the desk in the bright club room as the hero type assembles.
    const introT = bootSkipped ? 1 : clamp((now - bootStart) / 3000);
    const crane = smoother(clamp((introT - 0.52) / 0.47));
    // No key floats at the start. In the hero and through the
    // whole boot every cap stays seated in the board; the boot
    // presses C S E C in place. Lifting exists only at the
    // chapter zoom beat, as a plateau: fully lifted and declined
    // for the whole macro hold (|d| up to 0.18, about 45dvh of
    // scroll), then each cap settles back into its socket before
    // the next room, and before the hero on reverse scroll.
    const lift = hero
      ? 0
      : smoother(clamp(1 - (Math.abs(progress - center) - 0.18) / 0.34));
    // Macro zoom weight: dives in from d=-0.52 to -0.18, holds to
    // +0.20 while the caps press, pulls back by +0.52 for the wide
    // room travel. The finale holds macro to the end of the scroll.
    const macroD = progress - center;
    const macroW = hero
      ? 0
      : Math.min(
          smoother(clamp((macroD + 0.52) / 0.34)),
          1 - smoother(clamp((macroD - 0.2) / 0.32)),
        );
    if (introT < 1) {
      // Room light blooms in; exposure never drops below the floor
      // and green stays light and accent only, never a flat wash.
      const bloom = 0.3 + 0.7 * smoother(clamp((introT - 0.16) / 0.72));
      key.intensity *= bloom;
      hemi.intensity *= 0.45 + 0.55 * bloom;
      renderer.toneMappingExposure = Math.max(0.68, renderer.toneMappingExposure * (0.62 + 0.38 * bloom));
      // A light sweep travels across the aluminium case.
      const sweep = bump(clamp((introT - 0.44) / 0.3));
      rim.intensity = 0.85 + sweep * 2.4;
      rim.position.x = lerp(-6, 6, clamp((introT - 0.44) / 0.3));
    } else {
      // Gentle rim on caps and tower, stronger in the darker
      // rooms where the accent light carries the scene.
      rim.intensity = 0.72 + accent * 0.5;
    }

    // Spaced keyword layout, shared by the camera framing below and
    // the caps themselves so they can never disagree. The gap is
    // between the lifted letters: on a phone CSEC caps stand 0.26
    // apart edge to edge and EVENTS 0.16, on desktop 0.38 and 0.26.
    // Shorter words spread wider, the six-letter word stays framed,
    // and the finale leaves the same clear air before ENTER.
    const phone = camera.aspect < 0.8;
    const finaleRow = chapter === 4 && !hero;
    const capScale = phone ? 0.42 : 0.46;
    const spacing = phone
      ? finaleRow
        ? 0.56
        : word.length >= 6
          ? 0.54
          : word.length === 5
            ? 0.58
            : 0.62
      : finaleRow
        ? 0.68
        : word.length >= 6
          ? 0.66
          : word.length === 5
            ? 0.7
            : 0.76;
    const rowCenterX = finaleRow ? (phone ? -0.5 : -0.6) : 0;
    const enterWidth = phone ? 0.76 : 0.86;
    const enterCenterX = phone ? 1.15 : 1.36;
    const rowMid = (word.length - 1) / 2;
    const rowLeft = rowCenterX - rowMid * spacing - capScale / 2;
    const rowRight = finaleRow
      ? enterCenterX + enterWidth / 2
      : rowCenterX + rowMid * spacing + capScale / 2;
    const rowWidth = rowRight - rowLeft;

    // Camera: one spline, side to side and up and down, retraced
    // exactly in reverse. Phone framing dollies back so the whole
    // keyword row and desk fit the narrow frame.
    catmull(CAM_POS, progress + 1, camPos);
    catmull(CAM_LOOK, progress + 1, camLook);
    if (camera.aspect < 0.8) {
      camPos.z *= 1.5;
      camPos.y += 0.42;
      camPos.x *= 0.86;
    } else if (camera.aspect < 1.2) {
      camPos.z *= 1.16;
    }
    // Dive to the macro beat: keys fill the frame, the room and
    // monitor fall behind the declined caps. On a phone the macro
    // angle stays centred and a little higher; the framing
    // guarantee below then dollies back only as far as the full
    // keyword needs, never to the old wide distance.
    if (macroW > 0) {
      const mp = MACRO_POS[chapter] ?? MACRO_POS[0]!;
      const ml = MACRO_LOOK[chapter] ?? MACRO_LOOK[0]!;
      const phoneCam = camera.aspect < 0.8;
      macroPos.set(phoneCam ? mp[0] * 0.64 : mp[0], mp[1] + (phoneCam ? 0.3 : 0), mp[2]);
      macroLook.set(ml[0], ml[1], ml[2]);
      camPos.lerp(macroPos, macroW);
      camLook.lerp(macroLook, macroW);
      // Shallow-depth feel without post-processing: the far room
      // hazes off while the caps stay crisp in the foreground.
      fog.near = lerp(8.5, 5.8, macroW);
      fog.far = lerp(25, 18.2, macroW);
    } else {
      fog.near = 8.5;
      fog.far = 25;
    }
    // Lateral tracking: between chapters the camera arcs sideways
    // (alternating direction each leg, counter-panning the look
    // point so desk, monitor, tower and room parallax against
    // each other), and during each macro hold it keeps sliding
    // slowly across the keys while the caps press. Combined with
    // the crane spline and the macro dive, no shot sits frontal
    // and still. Pure function of the damped timeline, so reverse
    // scroll retraces the same arc.
    const travelArc = Math.sin(progress * Math.PI) * 0.62 * (1 - macroW * 0.6);
    const holdDir = chapter % 2 === 0 ? 1 : -1;
    const holdSlide = hero ? 0 : clamp(macroD, -0.24, 0.24) * 1.35 * holdDir * macroW;
    camPos.x += travelArc + holdSlide;
    camLook.x -= travelArc * 0.34 + holdSlide * 0.3;
    camPos.y += Math.abs(Math.sin(progress * Math.PI)) * 0.16 * (1 - macroW);
    // Cinematic lens: the macro dive tightens the focal length a
    // touch (longer lens, caps loom larger, room compresses), and
    // scroll velocity adds a small FOV kick plus camera roll that
    // settle out as the damped timeline arrives. Anticipation and
    // settle, no extra render cost.
    // Route pose dolly for spatial continuity across /work, /events and /partner.
    const routeTarget = currentRoute === "work" || currentRoute === "events" || currentRoute === "partner" ? 1 : 0;
    const blendStep = clamp(dt / 220, 0.04, 0.25);
    routeBlend = lerp(routeBlend, routeTarget, blendStep);
    if (Math.abs(routeBlend - routeTarget) < 0.002) routeBlend = routeTarget;

    const vel = targetProgress - progress;
    let nextFov = baseFov - macroW * 2.4 + clamp(Math.abs(vel) * 5, 0, 2.2);

    if (routeBlend > 0.001) {
      const ct = smoother(clamp((now - routeCrossStart) / 560));
      routeGoalPos.lerpVectors(routeFromPos, routeToPos, ct);
      routeGoalLook.lerpVectors(routeFromLook, routeToLook, ct);
      routeGoalFov = lerp(routeFromFov, routeToFov, ct);
      const rb = smoother(routeBlend);
      camPos.lerp(routeGoalPos, rb);
      camLook.lerp(routeGoalLook, rb);
      nextFov = lerp(nextFov, baseFov + routeGoalFov, rb);
      fog.near = lerp(fog.near, 6.2, rb);
      fog.far = lerp(fog.far, 20.5, rb);
    }

    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    // Framing guarantee: dolly back until the full keyword row fits
    // the horizontal field of view with a slim margin, at any
    // aspect. Blended by lift so the dolly never pops.
    if (lift > 0.02) {
      const hFov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      const rowMidX = (rowLeft + rowRight) / 2;
      const needed =
        0.58 + (rowWidth / 2 + Math.abs(rowMidX - camLook.x) + 0.35) / Math.tan(hFov / 2);
      if (camPos.z < needed) camPos.z = lerp(camPos.z, needed, lift);
    }
    if (introT < 1) {
      // Macro dolly with a slow arc across the caps, then the crane
      // pull-back to the hero framing. Motion from frame one.
      const dolly = smoother(clamp(introT / 0.52));
      macroPos.lerpVectors(introPos, introArcPos, dolly);
      macroPos.y += Math.sin(dolly * Math.PI) * 0.12;
      macroLook.copy(introLook);
      macroLook.x = lerp(-0.62, -0.1, dolly);
      camPos.lerpVectors(macroPos, camPos, crane);
      camLook.lerpVectors(macroLook, camLook, crane);
    }
    parallax.x = lerp(parallax.x, parallax.tx, 0.08);
    parallax.y = lerp(parallax.y, parallax.ty, 0.08);
    camera.position.set(
      camPos.x + parallax.x * 0.32,
      camPos.y - parallax.y * 0.2,
      camPos.z,
    );
    camera.lookAt(camLook.x + parallax.x * 0.14, camLook.y - parallax.y * 0.08, camLook.z);
    camera.rotateZ(clamp(vel * -0.06, -0.03, 0.03));
    // Glass streaks, anamorphic practical glints and spill track the camera angle.
    const camGlintAmt = clamp(Math.abs(camera.position.x) / 5, 0, 1);
    screenStreakMat.opacity = 0.1 + camGlintAmt * 0.14;
    glassStreakMat.opacity = 0.13 + clamp((camera.position.x + 3) / 7, 0, 1) * 0.16;
    glassStreak.position.z = clamp(camera.position.x * -0.09, -0.45, 0.45);
    barGlintMat.opacity = 0.16 + camGlintAmt * 0.1;
    ledGlintMat.opacity = (0.24 + (1 - camGlintAmt) * 0.14) * screenOn;
    towerGlintMat.opacity = 0.14 + clamp((camera.position.x + 2) / 6, 0, 1) * 0.12;

    // Monitor chapter + power-on flicker during the boot crane.
    // A chapter change starts the screen-life window: typing,
    // cursor blink, photo crossfade and one short panel flicker.
    // The canvas redraws only when the visible state actually
    // changes inside that window, then rests.
    if (chapter !== screenChapter) {
      prevScreenChapter = screenChapter;
      screenChapter = chapter;
      screenChangedAt = now;
      liveCmd = "";
      liveOutput = null;
      liveActiveUntil = 0;
    }
    if (liveActiveUntil > 0 && now > liveActiveUntil && liveCmd.length === 0 && liveOutput !== null) {
      liveOutput = null;
      liveActiveUntil = 0;
      lastScreenKey = "";
    }
    const bootFlicker = introT > 0.14 && introT < 0.28 ? (Math.sin(now * 0.09) > -0.2 ? 1 : 0.25) : 1;
    const sinceScreenChange = now - screenChangedAt;
    const chapterFlicker =
      sinceScreenChange < 240 && introT >= 1
        ? Math.sin(now * 0.11) > -0.35
          ? 1
          : 0.55
        : 1;
    const nextOn = introT < 0.14 ? 0.05 : Math.min(bootFlicker, chapterFlicker);
    const cmdLen = (SCREEN_LINES[screenChapter] ?? SCREEN_LINES[0]!).cmd.length;
    const typedNow = Math.min(cmdLen, Math.floor(sinceScreenChange / 58));
    const cursorNow =
      sinceScreenChange > 1500 || Math.floor(sinceScreenChange / 460) % 2 === 0 ? 1 : 0;
    const fadeBucket = Math.min(6, Math.floor(sinceScreenChange / 110));
    const screenKey = `${screenChapter}|${typedNow}|${cursorNow}|${fadeBucket}|${nextOn.toFixed(2)}|${liveCmd}|${liveOutput ? 1 : 0}`;
    if (screenKey !== lastScreenKey) {
      lastScreenKey = screenKey;
      screenOn = nextOn;
      drawScreen(now);
    }
    const transitionFlash = bump(clamp((Math.abs(progress - center) - 0.3) / 0.2));
    const targetBounce = photoBounceColors[opts.chapterPhoto[chapter] ?? 0] ?? defaultBounce;
    screenGlow.color.lerp(targetBounce, 0.08);
    spillMat.color.lerp(targetBounce, 0.08);
    screenGlow.intensity = 3.8 * screenOn + transitionFlash * 2.2 + accent * 0.7;
    spillMat.opacity = 0.1 * screenOn + transitionFlash * 0.07;

    // Polaroid prints swap per chapter with a small lift.
    if (chapter !== chapterShown) {
      chapterShown = chapter;
      printSwapAt = now;
      prevScrollPressed.fill(0);
      let bIndex = opts.chapterPhotoB[chapter] ?? 4;
      if (bIndex === 5 && !spotlight) bIndex = 1;
      setPrint(prints[0]!, opts.chapterPhoto[chapter] ?? 0);
      setPrint(prints[1]!, bIndex);
      prints[0]!.group.userData.photoIndex = prints[0]!.index;
      prints[1]!.group.userData.photoIndex = prints[1]!.index;
    }
    const swapLift = bump(clamp((now - printSwapAt) / 680));
    prints.forEach((print, i) => {
      print.group.position.y = print.baseY + swapLift * 0.17;
      print.group.rotation.z = print.baseRotZ + swapLift * (i === 0 ? 0.05 : -0.05);
    });

    // Keyword caps: glide from their home keys to the spaced
    // spelling row, decline toward the camera so the legends face
    // the viewer, and press in sequence across the macro hold.
    // Duplicates (both C caps in CSEC and ETCPC) get their own
    // slot and press too. The row stays balanced around the frame
    // centre with only a whisper of depth stagger, so the air
    // between letters reads evenly from C to C and E to S.
    const mid = rowMid;
    const pressStep = 0.3 / Math.max(1, word.length - 1);
    const seen = new Map<string, number>();
    let pressAvg = 0;
    // Board-cap modifications for this frame: lifted keyword caps
    // leave an empty socket (board cap withdrawn, housing and
    // stem exposed), hero and boot presses dip the seated cap.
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
      // Seated means invisible duplicate: at lift zero the board's
      // own caps are the only caps on screen.
      cap.group.visible = !!letter && lift > 0.015;
      if (!letter) {
        cap.shadow.visible = false;
        cap.underglow.visible = false;
        return;
      }
      paintKwCap(cap, letter);
      const occ = seen.get(letter) ?? 0;
      seen.set(letter, occ + 1);
      const home = capHome.get(letter) ?? new THREE.Vector3(0, 0.3, 1.22);
      const prof = ROW_PROFILE[capRowByLetter.get(letter) ?? 2] ?? ROW_PROFILE[2]!;
      const slotX = rowCenterX + (i - mid) * spacing;
      const bob = Math.sin(now * 0.0016 + i * 0.9) * 0.02 * lift;
      // Press sequence runs inside the macro hold, first cap at
      // d=-0.20, last finishing by d=+0.20, then the huge DOM
      // title has match-cut in underneath.
      const scrollPress = hero ? 0 : bump((progress - (center - 0.2 + i * pressStep)) / 0.1);
      if (i < 6) {
        if (scrollPress > 0.72 && prevScrollPressed[i] === 0) {
          prevScrollPressed[i] = 1;
          opts.onKeyPress?.(i, false);
        } else if (scrollPress < 0.25) {
          prevScrollPressed[i] = 0;
        }
      }
      const manualAt = presses.get(i);
      const manualPress = manualAt ? bump((now - manualAt) / 430) : 0;
      const introPress = hero && introT < 1 ? bump((introT - (0.3 + i * 0.06)) / 0.09) : 0;
      const press = Math.max(scrollPress, manualPress, introPress);
      pressAvg += press / Math.max(1, word.length);
      // The board cap under a lifting keyword cap withdraws into
      // its socket, exposing housing and stem in the gap. In the
      // hero and boot the same cap simply dips when pressed,
      // seated the whole time. Duplicates share the one socket.
      const boardIndex = capIndexByLetter.get(letter);
      if (boardIndex !== undefined && occ === 0) {
        if (lift > 0.015) addBoardMod(boardIndex, lift * 0.1, Math.max(0.001, 1 - lift));
        else if (press > 0) addBoardMod(boardIndex, press * 0.07, 1);
      }
      const arc = (1 - (mid > 0 ? ((i - mid) / mid) ** 2 : 0)) * 0.045;
      cap.group.position.set(
        lerp(home.x + occ * 0.06 * lift, slotX, lift),
        lerp(home.y, 0.9 + arc + bob, lift) - press * 0.11 * lift,
        lerp(home.z + occ * 0.05 * lift, 0.58 + Math.abs(i - mid) * 0.018 + (i % 2) * 0.012, lift),
      );
      // Seated scale matches the board cap exactly, gap included,
      // so the lift starts from a perfect seat with no pop.
      const sx = lerp(capFootD, capScale, lift);
      cap.group.scale.set(
        sx,
        lerp(0.36 * prof.h, capScale * 0.88, lift),
        lerp(capFootD, capScale, lift),
      );
      // Decline toward the camera: 0.66 rad tips the legend face
      // up to the lens, outer caps yaw inward like a fan opening
      // toward the viewer. A press dips the cap back a touch.
      cap.group.rotation.set(
        lerp(prof.tilt, 0.66, lift) - press * 0.08 * lift,
        lerp(0, (i - mid) * -0.045, lift),
        lerp(0, (i - mid) * 0.012, lift),
      );
      cap.mat.emissive.set("#1d7a3f");
      cap.mat.emissiveIntensity = press * 0.14 * lift;
      const glow = cap.group.userData.glow as THREE.Mesh;
      (glow.material as THREE.MeshBasicMaterial).opacity = (0.06 + press * 0.28) * lift;
      // Grounding pools on the switch plate: shadow falls away
      // from the room window, backlight seeps under the cap and
      // flares as it presses. Both fade with lift, so the seated
      // start stays clean.
      const poolVisible = lift > 0.02;
      cap.shadow.visible = poolVisible;
      cap.underglow.visible = poolVisible;
      cap.shadow.position.set(
        cap.group.position.x - Math.sign(key.position.x || 1) * 0.1 * lift,
        0.314,
        cap.group.position.z + 0.16,
      );
      cap.shadow.scale.set(capScale * (1.65 + lift * 0.45), capScale * (1.08 + lift * 0.3), 1);
      cap.shadowMat.opacity = 0.36 * lift * (1 - press * 0.22);
      cap.underglow.position.set(cap.group.position.x, 0.318, cap.group.position.z + 0.1);
      cap.underglow.scale.set(capScale * (1.5 + lift * 0.35), capScale * (1 + lift * 0.25), 1);
      cap.underglowMat.opacity = (0.1 + press * 0.3) * lift;
      cap.group.userData.kwIndex = i;
    });
    (glowPlane.material as THREE.MeshBasicMaterial).opacity = 0.07 + accent * 0.03 + pressAvg * 0.08;
    keyGlowMat.opacity =
      (introT < 1 ? smoother(clamp((introT - 0.08) / 0.4)) * 0.34 : 0.34) + pressAvg * 0.22;
    (kbHalo.material as THREE.MeshBasicMaterial).opacity = 0.05 + accent * 0.05 + pressAvg * 0.12;
    rowGlows.forEach((strip, r) => {
      const ignite = introT < 1 ? bump(clamp((introT - (0.05 + r * 0.055)) / 0.16)) : 0;
      const settled = introT < 1 ? smoother(clamp((introT - (0.05 + r * 0.055)) / 0.2)) * 0.13 : 0.085;
      (strip.material as THREE.MeshBasicMaterial).opacity = settled + ignite * 0.5 + pressAvg * 0.06;
    });

    // Finale ENTER cap: joins the declined macro row beside ASTU
    // and presses last, inside the hold.
    const enterLift = smoother(clamp((progress - 3.48) / 0.34));
    const enterScrollPress = bump((progress - 3.88) / 0.12);
    if (enterScrollPress > 0.72 && prevScrollPressed[6] === 0) {
      prevScrollPressed[6] = 1;
      opts.onKeyPress?.(6, true);
    } else if (enterScrollPress < 0.25) {
      prevScrollPressed[6] = 0;
    }
    const enterPress = Math.max(
      enterScrollPress,
      presses.has(99) ? bump((now - (presses.get(99) ?? 0)) / 430) : 0,
    );
    enterCap.group.visible = enterLift > 0.01;
    if (enterBoardIndex >= 0 && enterLift > 0.01) {
      addBoardMod(enterBoardIndex, enterLift * 0.1, Math.max(0.001, 1 - enterLift));
    }
    enterCap.group.position.set(
      lerp(1.9, enterCenterX, enterLift),
      lerp(0.3, 0.9, enterLift) - enterPress * 0.11 * enterLift,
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
    (enterGlow.material as THREE.MeshBasicMaterial).opacity =
      (0.08 + enterPress * 0.28) * enterLift;
    enterCap.shadow.visible = enterLift > 0.02;
    enterCap.underglow.visible = enterLift > 0.02;
    enterCap.shadow.position.set(
      enterCap.group.position.x - Math.sign(key.position.x || 1) * 0.1 * enterLift,
      0.314,
      enterCap.group.position.z + 0.16,
    );
    enterCap.shadow.scale.set(enterWidth * 1.55, capScale * (1.08 + enterLift * 0.3), 1);
    enterCap.shadowMat.opacity = 0.36 * enterLift * (1 - enterPress * 0.22);
    enterCap.underglow.position.set(enterCap.group.position.x, 0.318, enterCap.group.position.z + 0.1);
    enterCap.underglow.scale.set(enterWidth * 1.42, capScale * (1 + enterLift * 0.25), 1);
    enterCap.underglowMat.opacity = (0.12 + enterPress * 0.3) * enterLift;
    enterCap.group.userData.kwIndex = 99;

    // Live physical typing presses folded into the same per-frame
    // board modifications as socket withdrawals and seated hero presses.
    if (boardPresses.size > 0) {
      boardPresses.forEach((startedAt, index) => {
        const t = (now - startedAt) / 380;
        if (t >= 1) {
          boardPresses.delete(index);
        } else {
          const p = bump(t);
          addBoardMod(index, p * 0.072, 1);
          pressAvg = Math.min(1, pressAvg + p * 0.22);
        }
      });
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

    // 1:1 mouse scroll wheel spin synced to scroll progress, plus subtle desk micro-glide.
    wheel.rotation.x = progress * -5.4;
    mouse.position.x = 3.08 + parallax.x * 0.07;
    mouse.position.z = 1.48 + parallax.y * 0.05;
    mouse.rotation.y = -0.3 - parallax.x * 0.04;

    // Fans, dust, wheel: alive while frames render, asleep after.
    const spin = Math.min(dt, 50) * 0.011 * (0.35 + introT * 0.65);
    fans.forEach((fan, i) => {
      fan.rotation.z -= spin * (1 + i * 0.12);
    });
    // Dust drifts as one cloud: a slow group sway, no per-point
    // rewrite or buffer upload, so the motes cost near zero.
    dust.position.set(
      Math.sin(now * 0.00011) * 0.35,
      Math.sin(now * 0.00017 + 1.3) * 0.16,
      Math.cos(now * 0.00009) * 0.2,
    );
    dust.rotation.y = Math.sin(now * 0.00007) * 0.05;
    // Dust brightness follows the shaft: strongest in the evening
    // room, softly visible in the bright boardroom finale. The
    // cloud mirrors to the window side of the current room.
    dust.scale.x = shaftX < 0 ? 1 : -1;
    dustUniforms.uColor.value.copy(beamColor);
    dustUniforms.uOpacity.value = clamp(shaftOpacity * 2.8, 0.12, 0.68) * clamp((introT - 0.2) / 0.25);
    dustUniforms.uTime.value = now * 0.001;
    dustUniforms.uPixelRatio.value = renderer.getPixelRatio();
    // Mug steam rises and sways while frames render.
    steamSprites.forEach((sprite, i) => {
      const phase = (now * 0.00016 + i / 3) % 1;
      sprite.position.set(
        Math.sin(now * 0.0011 + i * 2.1) * 0.05 * phase,
        0.58 + phase * 0.72,
        0,
      );
      sprite.scale.set(0.16 + phase * 0.16, 0.38 + phase * 0.3, 1);
      const mat = sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.sin(phase * Math.PI) * 0.15 * clamp((introT - 0.3) / 0.3);
      mat.rotation = Math.sin(now * 0.0007 + i * 1.7) * 0.35;
    });

    if (
      shadowsDirty ||
      key.position.distanceToSquared(lastShadowKeyPos) > 0.25
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowKeyPos.copy(key.position);
      shadowsDirty = false;
    }
    renderer.render(scene, camera);
  };

  function frame(now: number) {
    raf = 0;
    if (disposed || !visible) return;
    const dt = lastFrameAt ? now - lastFrameAt : 16;
    lastFrameAt = now;
    // Adaptive pixel ratio: drop a tier promptly under sustained load.
    if (dt > 22 && dt < 90) slowFrames += 1;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 12 && dprTier < 3 && now - lastDropAt > 1800) {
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
    const introActive = !bootSkipped && now - bootStart < 3050;
    // Keep frames coming only while the monitor is typing or
    // crossfading after a chapter change, then sleep as before.
    const screenActive = now - screenChangedAt < 1700;
    if (now < animUntil || introActive || screenActive) {
      raf = requestAnimationFrame(frame);
    } else {
      lastFrameAt = 0;
    }
  }

  // Tap a polaroid print to open it; tap a keyword cap to press it.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = 0;
  let downX = 0;
  let downY = 0;
  const pick = (clientX: number, clientY: number) => {
    if (currentRoute !== "home") return null;
    const rect = canvasRect.width > 0 ? canvasRect : canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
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
      opts.onKeyPress?.(hit.kw, hit.kw === 99);
      requestRender(520);
    }
  };
  let hoverAt = 0;
  let lastHoverLabel: string | null = null;
  const emitHover = (label: string | null) => {
    if (label === lastHoverLabel) return;
    lastHoverLabel = label;
    opts.onHoverTarget?.(label);
  };
  const pickWithBoard = (clientX: number, clientY: number) => {
    const primary = pick(clientX, clientY);
    if (primary) {
      if (typeof primary.photo === "number") return "INSPECT PRINT ↗";
      if (typeof primary.kw === "number") {
        if (primary.kw === 99) return "PRESS [ENTER] ↵";
        const cap = kwCaps[primary.kw];
        return cap ? `PRESS [${cap.letter}] ↵` : "PRESS KEY ↵";
      }
    }
    if (currentRoute !== "home") return null;
    const chapter = clamp(Math.round(progress), 0, 4);
    const lift = progress < -0.45 ? 0 : smoother(clamp(1 - (Math.abs(progress - chapter) - 0.18) / 0.34));
    if (lift >= 0.15) return null;
    const rect = canvasRect.width > 0 ? canvasRect : canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const kbHits = raycaster.intersectObjects([caseMesh, plate], false);
    return kbHits.length > 0 ? "TYPE LIVE ON KEYBOARD ⌨" : null;
  };
  const onPointerLeave = () => {
    canvas.style.cursor = "";
    emitHover(null);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !visible) return;
    const rect = canvasRect.width > 0 ? canvasRect : canvas.getBoundingClientRect();
    parallax.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    parallax.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (currentRoute !== "home") {
      canvas.style.cursor = "";
      emitHover(null);
      return;
    }
    requestRender(160);
    if (nowThrottle()) {
      const label = pickWithBoard(e.clientX, e.clientY);
      canvas.style.cursor = label ? "pointer" : "";
      emitHover(label);
    }
    function nowThrottle() {
      const t = performance.now();
      if (t - hoverAt < 110) return false;
      hoverAt = t;
      return true;
    }
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    opts.onPaused();
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointermove", onPointerMove, { passive: true });
  canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
  canvas.addEventListener("webglcontextlost", onContextLost);

  setPrint(prints[0]!, opts.chapterPhoto[0] ?? 0);
  let initialB = opts.chapterPhotoB[0] ?? 4;
  if (initialB === 5 && !spotlight) initialB = 1;
  setPrint(prints[1]!, initialB);
  prints[0]!.group.userData.photoIndex = prints[0]!.index;
  prints[1]!.group.userData.photoIndex = prints[1]!.index;
  requestRender(opts.boot ? 3200 : 500);

  return {
    setProgress(pos: number, vel = 0) {
      progress = clamp(pos, -1, 4);
      targetProgress = clamp(pos + vel, -1, 4);
      if (disposed || !visible) return;
      const now = performance.now();
      const dt = lastFrameAt ? Math.min(50, now - lastFrameAt) : 16;
      lastFrameAt = now;
      try {
        update(now, dt);
        if (!readySent) {
          readySent = true;
          opts.onReady();
        }
      } catch {
        opts.onPaused();
      }
      // Keep background rAF alive only when monitor typing/crossfade needs follow-up frames.
      if (now - screenChangedAt < 1700) {
        requestRender(120);
      }
    },
    setRoutePose(route: SceneRoute) {
      if (route === currentRoute) return;
      const now = performance.now();
      const prevSub = lastSubRoute;
      currentRoute = route;
      if (route === "work" || route === "events" || route === "partner") {
        const nextPose = ROUTE_POSES[route];
        const prevPose = ROUTE_POSES[prevSub];
        if (routeBlend < 0.05) {
          routeFromPos.set(...nextPose.pos);
          routeFromLook.set(...nextPose.look);
          routeFromFov = nextPose.fovDelta;
        } else {
          routeFromPos.copy(routeGoalPos.lengthSq() > 0 ? routeGoalPos : new THREE.Vector3(...prevPose.pos));
          routeFromLook.copy(routeGoalLook.lengthSq() > 0 ? routeGoalLook : new THREE.Vector3(...prevPose.look));
          routeFromFov = routeGoalFov || prevPose.fovDelta;
        }
        routeToPos.set(...nextPose.pos);
        routeToLook.set(...nextPose.look);
        routeToFov = nextPose.fovDelta;
        routeCrossStart = now;
        lastSubRoute = route;
        canvas.style.cursor = "";
        emitHover(null);
        requestRender(620);
      } else if (route === "home") {
        requestRender(620);
      }
    },
    setVisible(nextVisible: boolean) {
      if (visible === nextVisible) return;
      visible = nextVisible;
      if (!visible) {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        lastFrameAt = 0;
      } else {
        canvasRect = canvas.getBoundingClientRect();
        requestRender(80);
      }
    },
    skipIntro() {
      bootSkipped = true;
      requestRender(160);
    },
    pressHero(letterIndex: number) {
      presses.set(letterIndex, performance.now());
      requestRender(520);
    },
    pressLetter(letter: string) {
      const chapter = clamp(Math.round(progress), 0, 4);
      const word = progress < -0.45 ? "CSEC" : (WORDS[chapter] ?? "CSEC");
      const idx = word.indexOf(letter.toUpperCase());
      if (idx >= 0) {
        presses.set(idx, performance.now());
      } else {
        const capIndex = capIndexByLetter.get(letter.toUpperCase());
        if (capIndex !== undefined) boardPresses.set(capIndex, performance.now());
      }
      requestRender(520);
    },
    typeKey(rawKey: string) {
      if (disposed) return null;
      const now = performance.now();
      const upper = rawKey.toUpperCase();
      const boardIdx = boardKeyIndex.get(upper) ?? (rawKey === " " ? boardKeyIndex.get("SPACE") : undefined);
      if (boardIdx !== undefined) boardPresses.set(boardIdx, now);

      // If this letter matches an actively lifted macro keyword cap, press it too.
      const chapter = clamp(Math.round(progress), 0, 4);
      const word = progress < -0.45 ? "CSEC" : (WORDS[chapter] ?? "CSEC");
      const lift = progress < -0.45 ? 0 : smoother(clamp(1 - (Math.abs(progress - chapter) - 0.18) / 0.34));
      if (lift > 0.2 && rawKey.length === 1) {
        const kwIdx = word.indexOf(upper);
        if (kwIdx >= 0) presses.set(kwIdx, now);
      }
      if (rawKey === "Enter" && lift > 0.2 && chapter === 4) {
        presses.set(99, now);
      }

      let route: "work" | "events" | "partner" | "admin" | null = null;
      if (rawKey === "Escape") {
        liveCmd = "";
        liveOutput = null;
        liveActiveUntil = 0;
        lastScreenKey = "";
        drawScreen(now);
      } else if (rawKey === "Backspace") {
        liveCmd = liveCmd.slice(0, -1);
        liveOutput = null;
        liveActiveUntil = liveCmd.length > 0 ? now + 12000 : 0;
        lastScreenKey = "";
        drawScreen(now);
      } else if (rawKey === "Enter") {
        const cmd = liveCmd.trim().toLowerCase();
        if (cmd.length > 0) {
          if (cmd === "help") {
            liveOutput = [
              ["commands", "whoami · icpc · portal"],
              ["navigate", "work · events · partner"],
              ["reset", "clear or ESC"],
            ];
            liveCmd = "";
            liveActiveUntil = now + 12000;
          } else if (cmd === "whoami" || cmd === "csec") {
            liveOutput = [
              ["club", "CSEC ASTU (est. 2015)"],
              ["active", "140+ engineers"],
              ["campus", "Adama, Ethiopia"],
            ];
            liveCmd = "";
            liveActiveUntil = now + 12000;
          } else if (cmd === "icpc" || cmd === "etcpc") {
            liveOutput = [
              ["world finals", "Team Andalus (Dhaka)"],
              ["host", "11th ETCPC at ASTU"],
              ["ctf", "3rd · 400,000 ETB"],
            ];
            liveCmd = "";
            liveActiveUntil = now + 12000;
          } else if (cmd === "portal" || cmd === "build") {
            liveOutput = [
              ["shipped", "colleges.astu.edu.et"],
              ["tracks", "5 divisions + Web3"],
              ["status", "LIVE IN PROD"],
            ];
            liveCmd = "";
            liveActiveUntil = now + 12000;
          } else if (cmd === "clear") {
            liveCmd = "";
            liveOutput = null;
            liveActiveUntil = 0;
          } else if (cmd === "work" || cmd === "events" || cmd === "partner" || cmd === "admin") {
            liveCmd = "";
            liveOutput = null;
            liveActiveUntil = 0;
            route = cmd;
          } else if (cmd === "join") {
            liveCmd = "";
            liveOutput = null;
            liveActiveUntil = 0;
            route = "partner";
          } else {
            liveOutput = [
              ["exec", cmd],
              ["hint", "try: help · icpc · portal"],
              ["nav", "work · events · partner"],
            ];
            liveCmd = "";
            liveActiveUntil = now + 12000;
          }
          lastScreenKey = "";
          drawScreen(now);
        }
      } else if (rawKey.length === 1 && /^[a-zA-Z0-9 \-./_]$/.test(rawKey)) {
        if (liveCmd.length < 22) {
          liveCmd += rawKey.toLowerCase();
          liveOutput = null;
          liveActiveUntil = now + 12000;
          lastScreenKey = "";
          drawScreen(now);
        }
      }
      requestRender(460);
      return route;
    },
    setSpotlight(visible: boolean) {
      spotlight = visible;
      chapterShown = -1;
      requestRender(300);
    },
    dispose() {
      disposed = true;
      envTimers.forEach((t) => window.clearTimeout(t));
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      scene.traverse((o) => {
        const renderable = o as THREE.Mesh | THREE.Points | THREE.Sprite;
        if (
          (o as THREE.Mesh).isMesh ||
          (o as THREE.Points).isPoints ||
          (o as THREE.Sprite).isSprite
        ) {
          renderable.geometry?.dispose();
          const mats = Array.isArray(renderable.material)
            ? renderable.material
            : [renderable.material];
          mats.forEach((m) => {
            const stdMat = m as THREE.MeshStandardMaterial;
            stdMat.map?.dispose();
            stdMat.bumpMap?.dispose();
            stdMat.roughnessMap?.dispose();
            stdMat.emissiveMap?.dispose();
            m.dispose();
          });
        }
      });
      macroRoughTex.dispose();
      taskConeTex.dispose();
      screenCoatTex.dispose();
      wallAoTex.dispose();
      exteriorWinTex.dispose();
      wallGoboTex.dispose();
      anamorphicTex.dispose();
      printTextures.forEach((t) => t.dispose());
      kwTexCache.forEach(({ tex, bumpTex }) => {
        tex.dispose();
        bumpTex.dispose();
      });
      studioEnvs.forEach((t) => t.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
