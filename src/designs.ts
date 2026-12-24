// 폴더에 입힐 디자인: 기본으로 주는 것, 저장한 것, 그리고 그리는 법.
import type { Key } from "./text";

export type Buddy = "poodle" | "maltese";

export type Picture =
  | { kind: "dog"; name: string }
  | { kind: "emoji"; text: string }
  | { kind: "photo"; original: string; cleaned: string | null; clean: boolean };

export interface Design {
  color: string;
  picture: Picture | null;
  /** 가운데에서 옮긴 거리. 폴더 전체 너비가 512 */
  x: number;
  y: number;
  scale: number;
  /** 폴더 없이 그림만 */
  only: boolean;
}

export const COLORS = {
  cYellow: "#F5B83D",
  cCoral: "#EF8C82",
  cMint: "#82C3B4",
  cSky: "#78AAEB",
  cViolet: "#AA91E1",
  cChoco: "#5A463C",
  cPink: "#F4A9C0",
} as const;

export const EMOJI = [..."📷🎵🎮📚💼🧳🌸⭐💖🌙🔥🍀🐱🐰🐻🐧🍓🍰☕🎨🎬💰🏠🎁"];

export const plain = (color: string = COLORS.cYellow, picture: Picture | null = null): Design => ({
  color, picture, x: 0, y: 0, scale: 1, only: false,
});

const dogs: Record<Buddy, [string, Key, keyof typeof COLORS][]> = {
  poodle: [
    ["face", "dFace", "cMint"], ["left", "dLeft", "cSky"], ["jump", "dJump", "cViolet"],
    ["back", "dBack", "cCoral"], ["front", "dFront", "cYellow"], ["right", "dRight", "cChoco"],
  ],
  maltese: [
    ["face", "dFace", "cSky"], ["jump", "dJump", "cCoral"], ["right", "dRight", "cYellow"],
    ["back", "dBack", "cViolet"], ["front", "dFront", "cMint"], ["left", "dLeft", "cChoco"],
  ],
};

const things: [string, Key, keyof typeof COLORS][] = [
  ["📷", "dPhoto", "cCoral"], ["🎵", "dMusic", "cYellow"], ["🎮", "dGame", "cPink"], ["📚", "dStudy", "cMint"], ["💼", "dWork", "cSky"],
  ["🧳", "dTravel", "cYellow"], ["🌸", "dFlower", "cMint"], ["⭐", "dStar", "cViolet"], ["💖", "dHeart", "cSky"], ["☁️", "dCloud", "cCoral"],
];

const dogDesigns = (buddy: Buddy) =>
  dogs[buddy].map(([pose, label, color]) => ({ label, design: plain(COLORS[color], { kind: "dog", name: `${buddy}-${pose}` }) }));

/** 함께하는 강아지가 먼저 나온다. */
export const recommended = (buddy: Buddy) => [
  ...dogDesigns(buddy),
  ...things.map(([text, label, color]) => ({ label, design: plain(COLORS[color], { kind: "emoji", text }) })),
  ...dogDesigns(buddy === "poodle" ? "maltese" : "poodle"),
];

// ── 그리기 ──

const files = import.meta.glob<string>("./assets/*-*.svg", { eager: true, query: "?url", import: "default" });
export const dogUrl = (name: string) => files[`./assets/${name}.svg`];

const images = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(url: string): Promise<HTMLImageElement> {
  let image = images.get(url);
  if (!image) {
    const element = new Image();
    element.src = url;
    image = element.decode().then(() => element);
    image.catch(() => images.delete(url));
    // 사진은 크므로 계속 들고 있지 않는다
    if (url.startsWith("data:") && images.size > 40) images.delete(images.keys().next().value!);
    images.set(url, image);
  }
  return image;
}

export const photoUrl = (p: Extract<Picture, { kind: "photo" }>) => (p.clean && p.cleaned) || p.original;

function drawFolder(c: CanvasRenderingContext2D, color: string) {
  const fill = (style: string, x: number, y: number, w: number, h: number, r: number) => {
    c.fillStyle = style;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const back = new Path2D();
  back.roundRect(24, 62, 212, 118, 26);
  back.roundRect(24, 96, 464, 324, 26);
  c.fillStyle = color;
  c.fill(back);
  c.fillStyle = "#0003";
  c.fill(back);
  fill(color, 24, 142, 464, 310, 30);
  fill("#ffffff1f", 24, 142, 464, 310, 30);
}

/** 글자가 폴더 색에 묻히지 않게 밝은 색이나 어두운 색을 고른다. */
function inkOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#4A3524" : "#FFFFFF";
}

const turn = new WeakMap<HTMLCanvasElement, number>();

/** 미리보기와 실제 아이콘이 똑같도록 둘 다 이 함수로 그린다. */
export async function paint(canvas: HTMLCanvasElement, design: Design) {
  const mine = (turn.get(canvas) ?? 0) + 1;
  turn.set(canvas, mine);
  const { picture, only } = design;
  let image: HTMLImageElement | null = null;
  if (picture?.kind === "dog") image = await loadImage(dogUrl(picture.name));
  if (picture?.kind === "photo") image = await loadImage(photoUrl(picture));
  // 기다리는 사이에 더 새로운 그림이 왔으면 그만둔다
  if (turn.get(canvas) !== mine) return;

  const c = canvas.getContext("2d")!;
  c.setTransform(canvas.width / 512, 0, 0, canvas.height / 512, 0, 0);
  c.clearRect(0, 0, 512, 512);
  c.imageSmoothingQuality = "high";
  if (!only || !picture) drawFolder(c, design.color);
  if (!picture) return;

  const box = (only ? 512 : 290) * design.scale;
  c.translate(256 + design.x, (only ? 256 : 296) + design.y);
  if (image) {
    const fit = box / Math.max(image.naturalWidth, image.naturalHeight);
    const [w, h] = [image.naturalWidth * fit, image.naturalHeight * fit];
    c.drawImage(image, -w / 2, -h / 2, w, h);
  } else if (picture.kind === "emoji") {
    c.font = `200px Jua, "Segoe UI Emoji", "Malgun Gothic", sans-serif`;
    c.fillStyle = only ? design.color : inkOn(design.color);
    const m = c.measureText(picture.text);
    const [w, h] = [m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
    if (!w || !h) return;
    const fit = (box * (only ? 0.95 : 0.84)) / Math.max(w, h);
    c.scale(fit, fit);
    c.fillText(picture.text, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
  }
}

/** 아이콘으로 만들 그림. 크기는 Rust의 icon::MASTER와 같다. */
export async function toPng(design: Design): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  await paint(canvas, design);
  return canvas.toDataURL("image/png");
}

// ── 내 디자인 ──

export function savedDesigns(): Design[] {
  try {
    return JSON.parse(localStorage.getItem("designs") ?? "[]");
  } catch {
    return [];
  }
}

/** 자리가 없으면 false */
export function writeDesigns(list: Design[]): boolean {
  try {
    localStorage.setItem("designs", JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export async function saveDesign(design: Design): Promise<boolean> {
  let picture = design.picture;
  if (picture?.kind === "photo") {
    const image = await loadImage(photoUrl(picture));
    const fit = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * fit));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * fit));
    const c = canvas.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    picture = { kind: "photo", original: canvas.toDataURL("image/webp", 0.9), cleaned: null, clean: false };
  }
  return writeDesigns([{ ...design, picture }, ...savedDesigns()]);
}
