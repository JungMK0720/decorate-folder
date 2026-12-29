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

/** 그림을 옮기고 키울 수 있는 만큼 */
export const MOVE_LIMIT = 220;
export const SCALE_MIN = 0.3;
export const SCALE_MAX = 1.6;
/** 직접 입력하는 글자 수 */
export const TEXT_LIMIT = 12;
/** 저장하는 사진의 크기 */
const SAVED_PHOTO = 512;

export const COLORS = {
  cYellow: "#F5B83D",
  cCoral: "#EF8C82",
  cMint: "#82C3B4",
  cSky: "#78AAEB",
  cViolet: "#AA91E1",
  cChoco: "#5A463C",
  cPink: "#F4A9C0",
  cRed: "#E0605A",
  cGreen: "#74AF5F",
  cNavy: "#46608F",
  cGray: "#9C9FA6",
} as const;

/** 글자 하나짜리만 넣는다. 여러 개가 합쳐진 이모지는 쪼개진다. */
export const EMOJI = [..."📷🎵🎮📚💼🧳🌸⭐💖🌙🔥🍀🐱🐰🐻🐧🍓🍰☕🎨🎬💰🏠🎁📄📝📥📦💾💻📱🔧🔒🔑📌📅📊📧💡🔬🎓🎧🎤🎸⚽🏀🏃💪💊🏥👪👶🎂🎉🛒👕🍳🍕🌈🌊🌲🌻🚗🚀"];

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
  ["📄", "dDocs", "cSky"], ["📥", "dDownload", "cMint"], ["💻", "dCode", "cViolet"], ["⚽", "dSport", "cYellow"], ["💊", "dHealth", "cMint"], ["👪", "dFamily", "cPink"],
  ["🍳", "dCook", "cCoral"], ["🎬", "dMovie", "cYellow"], ["💰", "dMoney", "cMint"], ["🏠", "dHome", "cSky"], ["🎁", "dGift", "cViolet"], ["🎨", "dArt", "cPink"],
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

/** 화면에 붙이지 않는 캔버스. 대비 테마에서는 화면에 붙은 캔버스에 쓰는 이모지가 흑백이 된다. */
const desk = document.createElement("canvas");
const turn = new WeakMap<HTMLCanvasElement, number>();

/** 미리보기와 실제 아이콘이 똑같도록 둘 다 이 함수로 그린다. */
export async function paint(canvas: HTMLCanvasElement, design: Design) {
  const mine = (turn.get(canvas) ?? 0) + 1;
  turn.set(canvas, mine);
  const { picture } = design;
  let image: HTMLImageElement | null = null;
  if (picture?.kind === "dog") image = await loadImage(dogUrl(picture.name));
  if (picture?.kind === "photo") image = await loadImage(photoUrl(picture));
  // 기다리는 사이에 더 새로운 그림이 왔으면 그만둔다
  if (turn.get(canvas) !== mine) return;

  [desk.width, desk.height] = [canvas.width, canvas.height];
  draw(desk.getContext("2d")!, design, image);
  const c = canvas.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.drawImage(desk, 0, 0);
}

function draw(c: CanvasRenderingContext2D, design: Design, image: HTMLImageElement | null) {
  const { picture, only } = design;
  c.setTransform(c.canvas.width / 512, 0, 0, c.canvas.height / 512, 0, 0);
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

/** 내보낸 파일을 읽는다. 남이 만든 파일일 수 있으므로 아는 것만 골라 새로 담고, 하나라도 이상하면 모두 거절한다. */
export async function readDesigns(text: string): Promise<Design[]> {
  try {
    const { app, designs } = JSON.parse(text);
    if (app !== FILE_MARK || !Array.isArray(designs)) throw 0;
    return await Promise.all(designs.map(readDesign));
  } catch {
    throw "errDesigns";
  }
}

const FILE_MARK = "decorate-folder";
export const designsFile = (designs: Design[]) => JSON.stringify({ app: FILE_MARK, version: 1, designs });

/** 폴더에 함께 적어 둘 디자인. 사진은 커서 적지 않고, 파일의 글자 인코딩을 타지 않게 영어 글자만 쓴다. */
export const designNote = (design: Design) => design.picture?.kind === "photo" ? null
  : JSON.stringify(design).replace(/[^ -~]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/** 폴더에 적어 둔 디자인. 누구나 고칠 수 있는 파일이라, 이상하면 없는 것으로 본다. */
export async function readNote(note: string): Promise<Design | null> {
  try {
    return await readDesign(JSON.parse(note));
  } catch {
    return null;
  }
}

async function readDesign({ color, picture, x, y, scale, only }: Design): Promise<Design> {
  const between = (v: number, min: number, max: number) => typeof v === "number" && v >= min && v <= max;
  const good = typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) && typeof only === "boolean"
    && between(x, -MOVE_LIMIT, MOVE_LIMIT) && between(y, -MOVE_LIMIT, MOVE_LIMIT) && between(scale, SCALE_MIN, SCALE_MAX);
  if (!good) throw 0;
  return { color, picture: picture && (await readPicture(picture)), x, y, scale, only };
}

async function readPicture(picture: Picture): Promise<Picture> {
  if (picture.kind === "dog" && Object.hasOwn(files, `./assets/${picture.name}.svg`)) return { kind: "dog", name: picture.name };
  if (picture.kind === "emoji" && typeof picture.text === "string" && picture.text && picture.text.length <= TEXT_LIMIT) return { kind: "emoji", text: picture.text };
  if (picture.kind === "photo" && /^data:image\/(webp|png);base64,[a-z0-9+/]+=*$/i.test(picture.original)) {
    const image = await loadImage(picture.original);
    if (Math.max(image.naturalWidth, image.naturalHeight) <= SAVED_PHOTO) return { kind: "photo", original: picture.original, cleaned: null, clean: false };
  }
  throw 0;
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
    const fit = Math.min(1, SAVED_PHOTO / Math.max(image.naturalWidth, image.naturalHeight));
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
