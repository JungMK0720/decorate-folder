// 화면. 상태(state)가 바뀌면 go()로 화면 하나를 통째로 다시 그린다.
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import logo from "./assets/logo.svg?raw";
import {
  type Buddy, COLORS, type Design, dogUrl, EMOJI, loadImage, paint, type Picture, plain, recommended, saveDesign, savedDesigns, toPng, writeDesigns,
} from "./designs";
import { type Key, type Language, reason, setLanguage, t } from "./text";

type Screen = "choose" | "tutorial" | "home" | "edit" | "done" | "list" | "settings" | "license";
type Tab = "tabRecommend" | "tabColor" | "tabEmoji" | "tabPhoto" | "tabMine";
type Photo = Extract<Picture, { kind: "photo" }>;
interface Target { folder: string; styled: boolean; error: string | null }
interface Outcome { folder: string; error: string | null }
interface Styled { folder: string; icon: string }

const NOTICE = `폴더 꾸미기 (Decorate Folder)
Copyright (C) 2026 JungMK0720
https://github.com/JungMK0720/decorate-folder

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License, version 3, as published by the Free Software Foundation.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License below for more details.`;

const EXTENSIONS = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "ico"];

const settings = {
  buddy: null as Buddy | null,
  theme: "system" as "system" | "light" | "dark",
  language: (navigator.language.startsWith("ko") ? "ko" : "en") as Language,
  motion: true,
};
try {
  Object.assign(settings, JSON.parse(localStorage.getItem("settings") ?? "{}"));
} catch { /* 처음 값으로 시작한다 */ }

const state = {
  screen: "home" as Screen,
  /** 설정·목록에서 돌아갈 화면 */
  from: "home" as Screen,
  targets: [] as Target[],
  design: plain(),
  /** 디자인을 하나라도 골랐는가 */
  chosen: false,
  /** 이미 꾸민 폴더라면 지금 아이콘 */
  icon: null as string | null,
  tab: "tabRecommend" as Tab,
  adjusting: false,
  photo: null as Photo | null,
  done: [] as string[],
};

const buddy = () => settings.buddy ?? "poodle";
const nameOf = (folder: string) => folder.split(/[\\/]/).filter(Boolean).pop() ?? folder;
const $ = (id: string) => document.getElementById(id)!;

// ── 작은 도구 ──

type Child = Node | string | false | null | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.includes("-") || name === "role") node.setAttribute(name, String(value));
    else (node as unknown as Record<string, unknown>)[name] = value;
  }
  node.append(...children.filter((c): c is Node | string => !!c));
  return node;
}

const button = (label: Child, onclick: () => void, className = "btn") => el("button", { type: "button", className, onclick }, label);
const dog = (pose: string, className = "", who: Buddy = buddy()) => el("img", { src: dogUrl(`${who}-${pose}`), alt: "", className, draggable: false });

function folderCanvas(size: number, design: Design) {
  const canvas = el("canvas", { width: size, height: size, "aria-hidden": true });
  void paint(canvas, design);
  return canvas;
}

function cell(design: Design, label: string, on: boolean, pick: () => void, name = label) {
  const node = el("button", { type: "button", className: on ? "cell on" : "cell", "aria-pressed": on, "aria-label": name }, folderCanvas(192, design), label && el("span", {}, label));
  node.onclick = () => {
    for (const other of node.closest(".grid")?.querySelectorAll(".cell") ?? []) {
      other.classList.toggle("on", other === node);
      other.setAttribute("aria-pressed", String(other === node));
    }
    pick();
  };
  return node;
}

/** 여러 개 중 하나를 고르는 버튼 묶음 */
function choices<T extends string>(label: string, items: [T, Child][], now: T, pick: (value: T) => void, className = "seg") {
  const nodes = items.map(([value, text], i) => button(text, () => { mark(i); pick(value); }, ""));
  const mark = (on: number) => nodes.forEach((node, i) => {
    node.classList.toggle("on", i === on);
    node.setAttribute("aria-pressed", String(i === on));
  });
  mark(items.findIndex(([value]) => value === now));
  return el("div", { className, role: "group", "aria-label": label }, ...nodes);
}

const toggle = (label: string, checked: boolean, change: (on: boolean) => void) => {
  const input = el("input", { type: "checkbox", className: "switch", role: "switch", checked });
  input.onchange = () => change(input.checked);
  return el("label", { className: "row" }, label, input);
};

let toastTimer = 0;
function toast(text: string) {
  const box = $("toast");
  box.textContent = text;
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => box.classList.remove("show"), 4000);
}

let busy = false;
/** 한 번에 한 가지 일만 하고, 실패하면 알려 준다. */
async function work(job: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  try {
    await job();
  } catch (error) {
    toast(reason(error));
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}

// ── 화면 ──

function header(...right: Child[]) {
  const mark = el("span", { className: "logo", "aria-hidden": true });
  mark.innerHTML = logo;
  return el("header", {}, mark, t("appName"), el("span", { className: "right" }, ...right));
}

const goList = () => button(t("listLink"), () => leave("list"), "link");
const goSettings = () => {
  const gear = button("⚙", () => leave("settings"), "gear");
  gear.ariaLabel = gear.title = t("settings");
  return gear;
};
const goBack = (to: () => Screen) => button(t("back"), () => go(to()), "link");

/** 설정이나 목록으로 간다. 돌아올 곳을 기억한다. */
function leave(to: Screen) {
  if (state.screen !== "settings" && state.screen !== "list") state.from = state.screen === "done" ? "home" : state.screen;
  go(to);
}

const screens: Record<Screen, () => Child[]> = {
  choose() {
    let who: Buddy = buddy();
    const cards = choices<Buddy>(
      t("chooseTitle"),
      (["poodle", "maltese"] as const).map((name) => [name, card(name)]),
      who,
      (name) => {
        who = name;
        document.documentElement.dataset.buddy = name;
      },
      "pick",
    );
    const start = button(t("chooseGo"), () => {
      save({ buddy: who });
      go("tutorial");
    });
    return [el("main", {}, el("h1", {}, t("chooseTitle")), el("p", {}, t("chooseDesc")), cards, start)];
  },

  tutorial() {
    const folder = folderCanvas(580, plain());
    const bubble = el("div", { className: "bubble", role: "status" }, t("tutorialPick"));
    const next = button(t("tutorialGo"), () => go("home"));
    next.style.visibility = "hidden";
    const cells = recommended(buddy()).slice(0, 4).map(({ label, design }) => cell(design, t(label), false, () => {
      void paint(folder, design);
      bubble.textContent = t("tutorialNice");
      next.style.visibility = "";
    }));
    return [
      header(button(t("skip"), () => go("home"), "link")),
      el("main", {},
        el("h1", {}, t("tutorialTitle")), el("p", {}, t("tutorialDesc")),
        el("div", { className: "practice" }, dog("right", "bob"), folder, bubble),
        el("div", { className: "grid four" }, ...cells), next),
    ];
  },

  home: () => [
    header(goList(), goSettings()),
    el("main", { className: "top" }, el("div", { className: "zone" },
      dog("jump", "bob"), el("h1", {}, t("homeTitle")), el("p", {}, t(state.photo ? "pictureFirst" : "homeDesc")), button(t("homePick"), () => void work(pickFolders)))),
  ],

  edit() {
    const { targets } = state;
    const usable = targets.map((x) => nameOf(x.folder));
    const name = usable.length > 1 ? t("moreFolders", { name: usable[0], n: usable.length - 1 }) : usable[0];
    const canvas = el("canvas", { width: 600, height: 600, className: "preview", role: "img", "aria-label": name });
    const bubble = el("div", { className: "bubble" });
    const applyButton = button(t("apply"), () => void work(applyDesign), "btn go");

    const draw = () => {
      const movable = !!state.design.picture;
      canvas.classList.toggle("movable", movable);
      canvas.tabIndex = movable ? 0 : -1;
      bubble.textContent = t(movable ? "bubbleDrag" : buddy() === "poodle" ? "bubblePoodle" : "bubbleMaltese");
      applyButton.disabled = !state.chosen;
      applyButton.title = state.chosen ? "" : t("chooseFirst");
      if (!state.chosen && state.icon) void showIcon(canvas, state.icon);
      else void paint(canvas, state.design).catch(() => toast(t("badImage")));
    };
    const change = (part: Partial<Design>) => {
      Object.assign(state.design, part);
      state.chosen = true;
      draw();
    };
    dragPicture(canvas, change);

    const tabs = choices<Tab>(
      t("tabRecommend"),
      (["tabRecommend", "tabColor", "tabEmoji", "tabPhoto", "tabMine"] as const).map((key) => [key, t(key)]),
      state.tab,
      (tab) => { state.tab = tab; fill(); },
      "tabs",
    );
    const title = el("h2", {}, t("adjust"));
    const body = el("div", { className: "body" });
    const adjust = button("", () => { state.adjusting = !state.adjusting; fill(); }, "btn ghost");
    const fill = () => {
      tabs.hidden = state.adjusting;
      title.hidden = !state.adjusting;
      adjust.textContent = t(state.adjusting ? "adjustDone" : "adjust");
      body.replaceChildren(state.adjusting ? adjustPanel(change, fill) : tabPanel(change, fill));
    };
    const styled = targets.filter((x) => x.styled).map((x) => x.folder);
    const restore = !!styled.length && button(t("restore"), () => void work(() => restoreFolders(styled, "home")), "btn ghost");
    fill();
    draw();
    return [
      header(goBack(() => "home"), goSettings()),
      el("main", { className: "top" }, el("div", { className: "edit" },
        el("div", { className: "panel see" }, el("h1", { title: targets.map((x) => x.folder).join("\n") }, name), canvas, el("div", { className: "talk" }, dog("front"), bubble)),
        el("div", { className: "panel" }, tabs, title, body, el("div", { className: "actions" }, restore, adjust, applyButton)))),
    ];
  },

  done: () => [
    header(goList(), goSettings()),
    el("main", {},
      el("div", { className: "practice" }, folderCanvas(580, state.design), dog("jump", "bob")),
      el("h1", {}, t("doneTitle")), el("p", {}, t("doneDesc", { n: state.done.length })),
      el("div", { className: "actions" },
        button(t("doneShow"), () => void work(() => invoke("show_folder", { folder: state.done[0] })), "btn ghost"),
        button(t("doneAgain"), () => go("home")))),
  ],

  list() {
    const box = el("div", { className: "folders" });
    void invoke<Styled[]>("styled_folders").then((folders) => {
      if (!folders.length) box.replaceChildren(el("div", { className: "empty" }, dog("back"), el("p", {}, t("listEmpty"))));
      else box.replaceChildren(...folders.map(({ folder, icon }) => el("div", { className: "item" },
        el("img", { src: icon, alt: "" }),
        el("div", { className: "name", title: folder }, el("b", {}, nameOf(folder)), el("small", {}, folder)),
        button(t("doneShow"), () => void work(() => invoke("show_folder", { folder })), "btn ghost small"),
        button(t("listChange"), () => void work(() => receive([folder])), "btn ghost small"),
        button(t("restore"), () => void work(() => restoreFolders([folder], "list")), "btn ghost small"))));
    }, (error) => toast(reason(error)));
    return [header(goBack(() => state.from), goSettings()), el("main", { className: "top" }, el("h1", {}, t("listTitle")), box)];
  },

  settings() {
    const face = (who: Buddy): [Buddy, Child] => [who, el("span", {}, dog("face", "", who), t(who))];
    const change = (part: Partial<typeof settings>) => { save(part); go("settings"); };
    const row = (label: string, control: Node) => el("div", { className: "row" }, label, control);
    const all = button(t("restoreAll"), () => {
      if (all.dataset.sure) return void work(restoreAll);
      all.dataset.sure = "1";
      all.textContent = t("restoreAllAsk");
      setTimeout(() => { delete all.dataset.sure; all.textContent = t("restoreAll"); }, 4000);
    }, "btn ghost small");
    const about = el("p", { className: "about" });
    void getVersion().then((name) => (about.textContent = t("about", { name })));
    return [
      header(goBack(() => state.from)),
      el("main", {}, el("div", { className: "panel set" },
        el("h1", {}, t("settings")),
        row(t("friend"), choices(t("friend"), [face("poodle"), face("maltese")], buddy(), (who) => change({ buddy: who }), "friends")),
        row(t("theme"), choices(t("theme"), [["system", t("themeSystem")], ["light", t("themeLight")], ["dark", t("themeDark")]], settings.theme, (theme) => change({ theme }))),
        row(t("language"), choices(t("language"), [["ko", "한국어"], ["en", "English"]], settings.language, (language) => change({ language }))),
        toggle(t("motion"), settings.motion, (motion) => save({ motion })),
        row(t("tutorialAgain"), button(t("tutorialAgainGo"), () => go("tutorial"), "btn ghost small")),
        row(t("listTitle"), all),
        row(t("license"), button(t("licenseView"), () => go("license"), "btn ghost small")),
        about)),
    ];
  },

  license() {
    const text = el("pre", { tabIndex: 0 });
    // 글이 길어서 볼 때만 불러온다
    const show = async (which: "ours" | "others") => {
      text.textContent = which === "ours"
        ? `${NOTICE}\n\n\n${(await import("../LICENSE?raw")).default}`
        : (await import("../THIRD-PARTY-LICENSES.txt?raw")).default;
      text.scrollTop = 0;
    };
    void show("ours");
    return [
      header(goBack(() => "settings")),
      el("main", { className: "top" },
        el("h1", {}, t("license")), el("p", {}, t("licenseDesc")),
        el("div", { className: "panel legal" },
          choices(t("license"), [["ours", t("appName")], ["others", t("licenseOthers")]], "ours", (which) => void show(which)),
          text)),
    ];
  },
};

function go(screen: Screen) {
  const same = state.screen === screen;
  state.screen = screen;
  const app = $("app");
  const focused = same ? [...app.querySelectorAll("button, input")].indexOf(document.activeElement as Element) : -1;
  app.className = same ? "" : "enter";
  app.replaceChildren(...(screens[screen]().filter(Boolean) as Node[]));
  // 설정을 바꿔 같은 화면을 다시 그렸으면 누르던 자리를 지킨다
  if (focused >= 0) (app.querySelectorAll("button, input")[focused] as HTMLElement | undefined)?.focus();
}

function card(who: Buddy) {
  return el("span", {}, dog("front", "", who), el("b", {}, t(who)), el("small", {}, t(who === "poodle" ? "poodleHello" : "malteseHello")));
}

// ── 꾸미기 ──

type Change = (part: Partial<Design>) => void;

function tabPanel(change: Change, refill: () => void): Node {
  const { design, tab } = state;
  const grid = (...cells: Child[]) => el("div", { className: "grid" }, ...cells);
  const same = (a: Picture | null, b: Picture | null) => JSON.stringify(a) === JSON.stringify(b);
  const samePicture = (picture: Picture) => state.chosen && design.picture?.kind === picture.kind && same(design.picture, picture);

  if (tab === "tabRecommend") {
    return grid(...recommended(buddy()).map((x) =>
      cell(x.design, t(x.label), samePicture(x.design.picture!) && design.color === x.design.color, () => change(structuredClone(x.design)))));
  }
  if (tab === "tabColor") {
    return grid(
      ...Object.entries(COLORS).map(([key, color]) => cell(plain(color), t(key as Key), state.chosen && design.color === color, () => change({ color, only: false }))),
      colorInput(change),
      design.picture && button(t("noPicture"), () => { change({ picture: null, only: false }); refill(); }, "btn ghost small wide"),
    );
  }
  if (tab === "tabEmoji") {
    const own = el("input", { type: "text", maxLength: 12, placeholder: t("emojiOwn"), "aria-label": t("emojiOwn"), value: "" });
    own.oninput = () => own.value.trim() && change({ picture: { kind: "emoji", text: own.value.trim() } });
    return el("div", { className: "stack" }, own, grid(...EMOJI.map((text) => {
      const picture: Picture = { kind: "emoji", text };
      return cell(plain(design.color, picture), "", samePicture(picture), () => change({ picture }), text);
    })));
  }
  if (tab === "tabPhoto") {
    const pick = button(t(state.photo ? "photoOther" : "photoPick"), () => void work(async () => {
      const path = await open({ filters: [{ name: t("tabPhoto"), extensions: EXTENSIONS }] });
      if (path) await usePhoto(path);
    }), state.photo ? "btn ghost" : "btn");
    if (!state.photo) return el("div", { className: "stack middle" }, dog("face"), pick, el("p", {}, t("photoDesc")));
    const { photo } = state;
    return el("div", { className: "stack" },
      el("div", { className: "grid" }, cell(plain(design.color, photo), t("dPhoto"), design.picture?.kind === "photo", () => { change({ picture: photo }); refill(); })),
      photoOptions(change), pick, el("p", {}, t("photoDesc")));
  }

  const mine = savedDesigns();
  if (!mine.length) return el("div", { className: "stack middle" }, dog("back"), el("p", {}, t("mineEmpty")));
  return grid(...mine.map((saved, i) => {
    const remove = button("×", () => { writeDesigns(mine.filter((_, n) => n !== i)); refill(); }, "remove");
    remove.ariaLabel = remove.title = t("remove");
    return el("div", { className: "mine" }, cell(saved, "", false, () => change(structuredClone(saved)), `${t("tabMine")} ${i + 1}`), remove);
  }));
}

function colorInput(change: Change) {
  const input = el("input", { type: "color", value: state.design.color, "aria-label": t("customColor") });
  input.oninput = () => change({ color: input.value });
  return el("label", { className: "custom" }, input, t("customColor"));
}

const photoOptions = (change: Change) => {
  const picture = state.design.picture;
  return el("div", {},
    picture?.kind === "photo" && !!picture.cleaned && toggle(t("removeBackground"), picture.clean, (clean) => {
      state.photo = { ...picture, clean };
      change({ picture: state.photo });
    }),
    !!picture && toggle(t("pictureOnly"), state.design.only, (only) => change({ only, x: 0, y: 0 })));
};

function adjustPanel(change: Change, refill: () => void): Node {
  const { design } = state;
  const swatches = Object.entries(COLORS).map(([key, color]) => {
    const node = button("", () => { change({ color }); refill(); }, design.color === color ? "swatch on" : "swatch");
    node.style.background = color;
    node.ariaLabel = node.title = t(key as Key);
    node.setAttribute("aria-pressed", String(design.color === color));
    return node;
  });
  const size = el("input", { type: "range", min: "30", max: "160", value: String(design.scale * 100) });
  size.oninput = () => change({ scale: size.valueAsNumber / 100 });
  return el("div", { className: "stack" },
    el("div", { className: "row" }, t("folderColor"), el("div", { className: "swatches" }, ...swatches)),
    colorInput(change),
    !!design.picture && el("label", { className: "row" }, t("stickerSize"), size),
    !!design.picture && el("div", { className: "row" }, t("bubbleDrag"), button(t("center"), () => change({ x: 0, y: 0 }), "btn ghost small")),
    photoOptions(change),
    state.chosen && button(t("saveMine"), () => void work(async () => toast(t((await saveDesign(state.design)) ? "saved" : "saveFull"))), "btn ghost"));
}

/** 그림을 마우스로 끌거나 화살표 키로 옮긴다. */
function dragPicture(canvas: HTMLCanvasElement, change: Change) {
  const move = (dx: number, dy: number) => {
    const inside = (v: number) => Math.max(-220, Math.min(220, v));
    change({ x: inside(state.design.x + dx), y: inside(state.design.y + dy) });
  };
  // movementX는 화면 배율에 따라 단위가 달라질 수 있어 위치 차이로 계산한다
  let last = { x: 0, y: 0 };
  canvas.onpointerdown = (e) => {
    if (!state.design.picture) return;
    canvas.setPointerCapture(e.pointerId);
    last = { x: e.clientX, y: e.clientY };
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    const unit = 512 / canvas.clientWidth;
    move((e.clientX - last.x) * unit, (e.clientY - last.y) * unit);
    last = { x: e.clientX, y: e.clientY };
  };
  canvas.onkeydown = (e) => {
    const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (!step || !state.design.picture) return;
    e.preventDefault();
    move(step[0], step[1]);
  };
}

async function showIcon(canvas: HTMLCanvasElement, icon: string) {
  const image = await loadImage(icon);
  if (state.chosen) return;
  const c = canvas.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
}

// ── 일 ──

async function pickFolders() {
  const folders = await open({ directory: true, multiple: true });
  if (folders?.length) await receive(folders);
}

async function loadPhoto(path: string) {
  let photo: { original: string; cleaned: string | null };
  try {
    photo = await invoke("open_photo", { path });
  } catch {
    throw t("badImage");
  }
  state.photo = { kind: "photo", ...photo, clean: !!photo.cleaned };
}

async function usePhoto(path: string) {
  await loadPhoto(path);
  Object.assign(state.design, { picture: state.photo, x: 0, y: 0, scale: 1 });
  state.chosen = true;
  state.tab = "tabPhoto";
  state.adjusting = false;
  go("edit");
}

/** 창에 놓았거나 고른 폴더와 그림을 받는다. */
async function receive(paths: string[]) {
  const { folders, image } = await invoke<{ folders: Target[]; image: string | null }>("sort_dropped", { paths });
  const good = folders.filter((x) => !x.error);
  const bad = folders.filter((x) => x.error);
  if (!folders.length && !image) return toast(t("nothingUseful"));
  if (bad.length) toast(t("failed", { n: bad.length, why: reason(bad[0].error) }));

  const editing = state.screen === "edit";
  if (good.length) {
    state.targets = good;
    state.icon = null;
    if (good[0].styled) state.icon = (await invoke<Styled[]>("styled_folders")).find((x) => x.folder === good[0].folder)?.icon ?? null;
    if (!editing) Object.assign(state, { design: plain(), chosen: false, tab: "tabRecommend", adjusting: false });
  }
  if (image) await loadPhoto(image);
  if (!good.length && !editing) return image ? go("home") : undefined;
  // 홈에서 먼저 놓아 둔 그림도 여기서 쓴다
  if (state.photo && (image || !editing)) {
    Object.assign(state.design, { picture: state.photo, x: 0, y: 0, scale: 1 });
    Object.assign(state, { chosen: true, tab: "tabPhoto", adjusting: false });
  }
  go("edit");
}

async function applyDesign() {
  await document.fonts.load("20px Jua");
  const picture = await toPng(state.design);
  const outcomes = await invoke<Outcome[]>("apply", { folders: state.targets.map((x) => x.folder), picture });
  state.done = report(outcomes);
  if (!state.done.length) return;
  state.photo = null;
  go("done");
}

/** 실패한 것이 있으면 알리고, 성공한 폴더만 돌려준다. */
function report(outcomes: Outcome[]) {
  const failed = outcomes.filter((x) => x.error);
  if (failed.length) toast(t("failed", { n: failed.length, why: reason(failed[0].error) }));
  return outcomes.filter((x) => !x.error).map((x) => x.folder);
}

async function restoreFolders(folders: string[], next: Screen) {
  const restored = report(await invoke<Outcome[]>("restore", { folders }));
  if (!restored.length) return;
  if (restored.length === folders.length) toast(t("restored", { n: restored.length }));
  // 뒤로 갔을 때 이미 되돌린 폴더가 "꾸민 폴더"로 남아 있지 않게 한다
  for (const target of state.targets) if (restored.includes(target.folder)) target.styled = false;
  state.icon = null;
  go(next);
}

async function restoreAll() {
  const folders = (await invoke<Styled[]>("styled_folders")).map((x) => x.folder);
  if (folders.length) await restoreFolders(folders, "settings");
  else toast(t("listEmpty"));
}

// ── 설정 ──

const systemDark = matchMedia("(prefers-color-scheme: dark)");

function look() {
  const { theme, motion, language } = settings;
  setLanguage(language);
  const root = document.documentElement.dataset;
  root.buddy = buddy();
  root.theme = theme === "system" ? (systemDark.matches ? "dark" : "light") : theme;
  root.motion = motion ? "on" : "off";
  document.title = t("appName");
  $("drop").textContent = t("dropHere");
}

function save(part: Partial<typeof settings>) {
  Object.assign(settings, part);
  localStorage.setItem("settings", JSON.stringify(settings));
  look();
  void matchWindow();
}

/** 제목 표시줄도 같은 테마와 언어로 맞춘다. */
async function matchWindow() {
  const appWindow = getCurrentWindow();
  await appWindow.setTheme(settings.theme === "system" ? null : settings.theme);
  await appWindow.setTitle(t("appName"));
}

async function start() {
  systemDark.addEventListener("change", look);
  look();
  go(settings.buddy ? "home" : "choose");
  await getCurrentWebview().onDragDropEvent(({ payload }) => {
    const ready = state.screen !== "choose" && !busy;
    if (payload.type !== "over") $("drop").hidden = payload.type !== "enter" || !ready;
    if (payload.type === "drop" && ready) void work(() => receive(payload.paths));
  });
  try {
    await matchWindow();
    await Promise.race([document.fonts.load("20px Jua"), new Promise((r) => setTimeout(r, 800))]);
  } finally {
    await getCurrentWindow().show();
  }
}

void start();
