/** What is painted on the pieces and the board of a xiangqi set. */
import * as THREE from "three";

import { getLang } from "../../i18n";
import type { Faction } from "../../core/types";
import { drawWood, type GridSpec } from "../../kit/scene/grid";
import { HANZI } from "../pieces";
import hanziFont from "./hanzi.woff2?url";

export type Face = "hanzi" | "letters" | "icons";
export const INK: Record<Faction, string> = { w: "#b3170f", b: "#13233a" };
export const LETTERS = {
  vi: { k: "Tg", a: "S", b: "T", n: "M", r: "X", c: "P", p: "B" },
  en: { k: "K", a: "A", b: "E", n: "H", r: "R", c: "C", p: "P" },
} as Record<"vi" | "en", Record<string, string>>;

const FONT = "CovuaHanzi";
let loading: Promise<void> | null = null;

/** The characters come with the game: a computer without Chinese fonts must show them too. */
export function loadHanzi(): Promise<void> {
  loading ??= (async () => {
    try {
      const face = new FontFace(FONT, `url(${hanziFont})`);
      document.fonts.add(await face.load());
    } catch (error) {
      console.warn("[xiangqi] the Hanzi font did not load", error);
    }
  })();
  return loading;
}

export const hanzi = (size: number): string => `700 ${size}px ${FONT}, "Songti TC", "KaiTi", "Noto Serif TC", serif`;

type Path = (ctx: CanvasRenderingContext2D) => void;
/** Small pictures of what each piece is, on a 100 x 100 field, filled in the piece's ink. */
const ICONS: Record<string, Path> = {
  // A plumed helmet.
  k: (c) => {
    c.beginPath();
    c.moveTo(22, 66);
    c.bezierCurveTo(20, 30, 38, 24, 50, 24);
    c.bezierCurveTo(62, 24, 80, 30, 78, 66);
    c.lineTo(68, 66);
    c.lineTo(66, 54);
    c.lineTo(34, 54);
    c.lineTo(32, 66);
    c.closePath();
    c.fill();
    c.fillRect(18, 68, 64, 8);
    c.beginPath();
    c.moveTo(47, 24);
    c.quadraticCurveTo(44, 6, 66, 6);
    c.quadraticCurveTo(54, 12, 53, 24);
    c.fill();
    c.fillRect(30, 80, 12, 10);
    c.fillRect(58, 80, 12, 10);
  },
  // An official's winged cap.
  a: (c) => {
    c.fillRect(34, 22, 32, 24);
    c.beginPath();
    c.roundRect(24, 42, 52, 24, 6);
    c.fill();
    c.beginPath();
    c.ellipse(13, 54, 13, 5, 0, 0, 7);
    c.ellipse(87, 54, 13, 5, 0, 0, 7);
    c.fill();
    c.fillRect(20, 70, 60, 7);
  },
  // An elephant's head.
  b: (c) => {
    c.beginPath();
    c.ellipse(20, 40, 17, 23, -0.2, 0, 7);
    c.ellipse(80, 40, 17, 23, 0.2, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(50, 38, 23, 25, 0, 0, 7);
    c.fill();
    c.lineWidth = 15;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(50, 52);
    c.bezierCurveTo(50, 78, 52, 88, 68, 86);
    c.stroke();
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(35, 62);
    c.quadraticCurveTo(28, 76, 16, 74);
    c.moveTo(65, 62);
    c.quadraticCurveTo(72, 74, 84, 72);
    c.stroke();
  },
  // A horse's head.
  n: (c) => {
    c.beginPath();
    c.moveTo(30, 88);
    c.bezierCurveTo(28, 60, 24, 34, 48, 20);
    c.lineTo(50, 8);
    c.lineTo(60, 19);
    c.bezierCurveTo(72, 24, 78, 40, 88, 54);
    c.lineTo(80, 66);
    c.bezierCurveTo(70, 66, 64, 58, 56, 58);
    c.bezierCurveTo(62, 72, 72, 78, 74, 88);
    c.closePath();
    c.fill();
  },
  // A chariot wheel.
  r: (c) => {
    c.lineWidth = 9;
    c.beginPath();
    c.arc(50, 50, 36, 0, 7);
    c.stroke();
    c.lineWidth = 6;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(50 - Math.cos(a) * 34, 50 - Math.sin(a) * 34);
      c.lineTo(50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34);
      c.stroke();
    }
    c.beginPath();
    c.arc(50, 50, 10, 0, 7);
    c.fill();
  },
  // A gun on its carriage.
  c: (c) => {
    c.save();
    c.translate(46, 46);
    c.rotate(-0.42);
    c.beginPath();
    c.roundRect(-34, -13, 68, 24, 8);
    c.fill();
    c.fillRect(30, -17, 12, 32);
    c.restore();
    c.lineWidth = 8;
    c.beginPath();
    c.arc(42, 68, 17, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(82, 18, 7, 0, 7);
    c.fill();
  },
  // A war hat over crossed spears.
  p: (c) => {
    c.beginPath();
    c.moveTo(50, 14);
    c.lineTo(90, 50);
    c.quadraticCurveTo(50, 62, 10, 50);
    c.closePath();
    c.fill();
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(28, 90);
    c.lineTo(66, 62);
    c.moveTo(72, 90);
    c.lineTo(34, 62);
    c.stroke();
  },
};

const cache = new Map<string, THREE.CanvasTexture>();

export function drawFace(ctx: CanvasRenderingContext2D, size: number, kind: string, side: Faction, face: Face): void {
  const ink = INK[side];
  const c = size / 2;
  ctx.fillStyle = "#ecd2a0";
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  const shade = ctx.createRadialGradient(c * 0.8, c * 0.7, c * 0.1, c, c, c);
  shade.addColorStop(0, "rgba(255,248,226,0.65)");
  shade.addColorStop(1, "rgba(120,74,24,0.28)");
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = size * 0.028;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = size * 0.01;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.76, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if (face === "icons") {
    ctx.save();
    const s = size * 0.0056;
    ctx.translate(c - 50 * s, c - 50 * s);
    ctx.scale(s, s);
    ICONS[kind](ctx);
    ctx.restore();
    return;
  }
  const text = face === "hanzi" ? HANZI[side][kind] : LETTERS[getLang()][kind];
  ctx.font = face === "hanzi" ? hanzi(size * 0.6) : `700 ${size * (text.length > 1 ? 0.42 : 0.56)}px "Crimson Pro", Georgia, serif`;
  const box = ctx.measureText(text);
  ctx.fillText(text, c, c + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
}

/** The painted top of one piece. Kept for as long as the page lives: there are at most 56. */
export function faceTexture(kind: string, side: Faction, face: Face): THREE.CanvasTexture {
  const key = `${face}:${face === "letters" ? getLang() : ""}:${side}${kind}`;
  let texture = cache.get(key);
  if (!texture) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    drawFace(canvas.getContext("2d") as CanvasRenderingContext2D, 256, kind, side, face);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    cache.set(key, texture);
  }
  return texture;
}

const LINE = "#4a2410";

/** Nine files, ten ranks, two palaces and the river. */
export const BOARD: GridSpec = {
  cols: 9,
  rows: 10,
  cell: 1,
  margin: 0.95,
  piece: 0.42,
  side: 0x7a4a22,
  name: (col, row) => `${"abcdefghi"[col]}${row + 1}`,
  draw(ctx, { width, height, unit, at }) {
    drawWood(ctx, width, height, "#d9a860", "#7a4516");
    const line = (a: [number, number], b: [number, number]): void => {
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    };
    ctx.strokeStyle = LINE;
    ctx.fillStyle = LINE;
    ctx.lineCap = "round";
    const [left, top] = at(0, 9);
    const [right, bottom] = at(8, 0);
    // The river runs between ranks 5 and 6.
    const [, north] = at(0, 5);
    const [, south] = at(0, 4);
    const river = ctx.createLinearGradient(0, north, 0, south);
    river.addColorStop(0, "rgba(38,96,120,0.10)");
    river.addColorStop(0.5, "rgba(38,96,120,0.34)");
    river.addColorStop(1, "rgba(38,96,120,0.10)");
    ctx.fillStyle = river;
    ctx.fillRect(left, north, right - left, south - north);
    ctx.fillStyle = LINE;

    ctx.lineWidth = unit * 0.05;
    const frame = unit * 0.1;
    ctx.strokeRect(left - frame, top - frame, right - left + frame * 2, bottom - top + frame * 2);
    ctx.lineWidth = unit * 0.026;
    for (let row = 0; row < 10; row += 1) line(at(0, row), at(8, row));
    for (let col = 0; col < 9; col += 1) {
      if (col === 0 || col === 8) line(at(col, 0), at(col, 9));
      else {
        line(at(col, 0), at(col, 4));
        line(at(col, 5), at(col, 9));
      }
    }
    for (const base of [0, 7]) {
      line(at(3, base), at(5, base + 2));
      line(at(5, base), at(3, base + 2));
    }
    // Corner ticks where cannons and soldiers start.
    const near = unit * 0.07;
    const arm = unit * 0.15;
    const posts: [number, number][] = [[1, 2], [7, 2], [1, 7], [7, 7], ...[0, 2, 4, 6, 8].flatMap((col): [number, number][] => [[col, 3], [col, 6]])];
    for (const [col, row] of posts) {
      const [x, y] = at(col, row);
      for (const sx of [-1, 1]) {
        if ((col === 0 && sx < 0) || (col === 8 && sx > 0)) continue;
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + sx * near, y + sy * (near + arm));
          ctx.lineTo(x + sx * near, y + sy * near);
          ctx.lineTo(x + sx * (near + arm), y + sy * near);
          ctx.stroke();
        }
      }
    }
    ctx.font = hanzi(unit * 0.62);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const middle = (north + south) / 2;
    ctx.globalAlpha = 0.8;
    ctx.fillText("楚", at(1.5, 0)[0], middle);
    ctx.fillText("河", at(2.5, 0)[0], middle);
    // The far bank reads from the far side.
    ctx.save();
    ctx.translate(at(6, 0)[0], middle);
    ctx.rotate(Math.PI);
    ctx.fillText("漢", -unit * 0.5, 0);
    ctx.fillText("界", unit * 0.5, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
    // Files are counted from each player's right: 1 to 9, as the notation has them.
    ctx.font = `700 ${unit * 0.27}px "Crimson Pro", Georgia, serif`;
    for (let col = 0; col < 9; col += 1) {
      const [x] = at(col, 0);
      ctx.fillText(String(9 - col), x, bottom + unit * 0.7);
      ctx.save();
      ctx.translate(x, top - unit * 0.7);
      ctx.rotate(Math.PI);
      ctx.fillText(String(col + 1), 0, 0);
      ctx.restore();
    }
  },
};
