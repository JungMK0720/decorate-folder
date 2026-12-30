// 화면. 상태(state)가 바뀌면 go()로 화면 하나를 통째로 다시 그린다.
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, type OpenDialogOptions, save as askWhere } from "@tauri-apps/plugin-dialog";
import logo from "./assets/logo.svg?raw";
import {
  type Buddy, COLORS, type Design, designNote, designsFile, dogUrl, EMOJI, loadImage, MOVE_LIMIT, paint, type Picture, plain, readDesigns, readNote, recommended, saveDesign,
  savedDesigns, SCALE_MAX, SCALE_MIN, TEXT_LIMIT, toPng, writeDesigns,
} from "./designs";
import { firstLanguage, type Key, type Language, LANGUAGES, reason, setLanguage, t } from "./text";

type Screen = "choose" | "tutorial" | "home" | "edit" | "done" | "list" | "make" | "settings" | "license";
type Tab = "tabRecommend" | "tabColor" | "tabEmoji" | "tabPhoto" | "tabMine";
type Photo = Extract<Picture, { kind: "photo" }>;
interface Target { folder: string; styled: boolean; design: string | null; error: string | null }
interface Outcome { folder: string; error: string | null }
interface Styled { folder: string; icon: string }
interface Job { picture: string; ico: string }

const NOTICE = `폴더 꾸미기 (Decorate Folder)
Copyright (C) 2026 JungMK0720
https://github.com/JungMK0720/decorate-folder

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License, version 3, as published by the Free Software Foundation.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License below for more details.`;

const EXTENSIONS = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "ico"];

const settings = {
  buddy: null as Buddy | null,
  theme: "system" as "system" | "light" | "dark",
  language: firstLanguage(),
  motion: true,
  /** 탐색기 우클릭 메뉴에 넣었는가 */
  menu: false,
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
  /** ICO 파일처럼 이미 아이콘이라 폴더에 얹지 않고 쓸 그림인가 */
  photoOnly: false,
  /** 붙여넣은 그림이면 비어 있다 */
  photoPath: "",
  done: [] as string[],
  /** 방금 사진으로 만든 ICO를 따로 저장할지 묻는가 */
  askSave: false,
  /** 꾸민 폴더 목록에서 찾는 글자 */
  find: "",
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

/** 되돌릴 수 없는 일은 4초 안에 한 번 더 눌러야 한다. */
function sureButton(label: string, ask: string, job: () => void, className: string, asking?: (on: boolean) => void) {
  const mark = (on: boolean) => {
    node.toggleAttribute("data-sure", on);
    node.textContent = on ? ask : label;
    asking?.(on);
  };
  const node = button(label, () => {
    if (node.hasAttribute("data-sure")) return job();
    mark(true);
    setTimeout(() => mark(false), 4000);
  }, className);
  return node;
}

const toggle = (label: Child, checked: boolean, change: (on: boolean) => void) => {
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

/** 별과 후원 버튼. 둘 다 인터넷 브라우저로 연다. */
function supportButtons() {
  const link = (icon: string, label: Key, page: "star" | "sponsor", name: string) => {
    const node = button(`${icon} ${t(label)}`, () => void work(() => invoke("open_page", { page })), "btn ghost small");
    node.title = t("opensBrowser", { name });
    return node;
  };
  return el("div", { className: "support" }, link("⭐", "star", "star", "GitHub"), link("☕", "coffee", "sponsor", "GitHub Sponsors"));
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
  if (to === "list") state.find = "";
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
      arrive();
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
      dog("jump", "bob"), el("h1", {}, t("homeTitle")), el("p", {}, t(state.photo ? "pictureFirst" : "homeDesc")),
      button(t("homePick"), () => void work(pickFolders)), button(t("makeTitle"), () => go("make"), "link"))),
  ],

  make: () => [
    header(goBack(() => "home")),
    el("main", { className: "top" }, el("div", { className: "zone", id: "make" },
      dog("face", "bob"), el("h1", {}, t("makeTitle")), el("p", {}, t("makeDesc")),
      el("div", { className: "actions" },
        button(t("photoPick"), () => pickIcos({ filters: [{ name: t("tabPhoto"), extensions: EXTENSIONS.filter((x) => x !== "ico") }] })),
        button(t("homePick"), () => pickIcos({ directory: true }), "btn ghost")))),
  ],

  edit() {
    const { targets } = state;
    const usable = targets.map((x) => nameOf(x.folder));
    const name = usable.length > 1 ? t("moreFolders", { name: usable[0], n: usable.length - 1 }) : usable[0];
    const canvas = el("canvas", { width: 600, height: 600, className: "preview", "aria-label": name });
    const bubble = el("div", { className: "bubble" });
    const applyButton = button(t("apply"), () => void work(applyDesign), "btn go");

    const draw = () => {
      const movable = !!state.design.picture;
      canvas.classList.toggle("movable", movable);
      canvas.tabIndex = movable ? 0 : -1;
      // 화면 낭독기는 application일 때만 화살표 키를 앱에 넘겨준다
      canvas.setAttribute("role", movable ? "application" : "img");
      canvas.setAttribute("aria-description", movable ? t("bubbleDrag") : "");
      bubble.textContent = t(movable ? "bubbleDrag" : buddy() === "poodle" ? "bubblePoodle" : "bubbleMaltese");
      applyButton.disabled = !state.chosen;
      applyButton.title = state.chosen ? "" : t("chooseFirst");
      const size = body.querySelector<HTMLInputElement>("input[type=range]");
      if (size) size.value = String(state.design.scale * 100);
      if (!state.chosen && state.icon) void showIcon(canvas, state.icon);
      else void paint(canvas, state.design).catch(() => toast(t("errPicture")));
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
      keepFocus(body, () => body.replaceChildren(state.adjusting ? adjustPanel(change, fill) : tabPanel(change, fill)));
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
      state.askSave && saveQuestion(),
      el("div", { className: "actions" },
        button(t("doneShow"), () => void work(() => invoke("show", { path: state.done[0] })), "btn ghost"),
        button(t("doneAgain"), () => go("home"))),
      el("div", { className: "thanks" }, el("p", {}, t("supportAsk")), supportButtons())),
  ],

  list() {
    const box = el("div", { className: "folders" });
    void invoke<Styled[]>("styled_folders").then((folders) => {
      if (!folders.length) box.replaceChildren(el("div", { className: "empty" }, dog("back"), el("p", {}, t("listEmpty"))));
      else {
        const items = folders.map(({ folder, icon }) => el("div", { className: "item" },
          el("img", { src: icon, alt: "" }),
          el("div", { className: "name", title: folder }, el("b", {}, nameOf(folder)), el("small", {}, folder)),
          button(t("doneShow"), () => void work(() => invoke("show", { path: folder })), "btn ghost small"),
          button(t("listChange"), () => void work(() => receive([folder])), "btn ghost small"),
          button(t("restore"), () => void work(() => restoreFolders([folder], "list")), "btn ghost small")));
        const none = el("p", { role: "status" });
        const find = el("input", { type: "text", placeholder: t("find"), "aria-label": t("find"), value: state.find });
        const same = (text: string) => text.normalize().toLowerCase();
        find.oninput = () => {
          state.find = find.value;
          items.forEach((item, i) => (item.hidden = !same(folders[i].folder).includes(same(find.value.trim()))));
          none.textContent = items.every((item) => item.hidden) ? t("findNone") : "";
        };
        box.replaceChildren(find, none, ...items);
        find.oninput(new InputEvent("input"));
      }
    }, (error) => toast(reason(error)));
    return [header(goBack(() => state.from), goSettings()), el("main", { className: "top" }, el("h1", {}, t("listTitle")), box)];
  },

  settings() {
    const face = (who: Buddy): [Buddy, Child] => [who, el("span", {}, dog("face", "", who), t(who))];
    const change = (part: Partial<typeof settings>) => { save(part); go("settings"); };
    const row = (label: string, control: Node) => el("div", { className: "row" }, label, control);
    const all = sureButton(t("restoreAll"), t("restoreAllAsk"), () => void work(restoreAll), "btn ghost small");
    const about = el("p", { className: "about" });
    void getVersion().then((name) => (about.textContent = t("about", { name })));
    return [
      header(goBack(() => state.from)),
      el("main", {}, el("div", { className: "panel set" },
        el("h1", {}, t("settings")),
        row(t("friend"), choices(t("friend"), [face("poodle"), face("maltese")], buddy(), (who) => change({ buddy: who }), "friends")),
        row(t("theme"), choices(t("theme"), [["system", t("themeSystem")], ["light", t("themeLight")], ["dark", t("themeDark")]], settings.theme, (theme) => change({ theme }))),
        row(t("language"), choices(t("language"), Object.entries(LANGUAGES) as [Language, string][], settings.language, (language) => change({ language }))),
        toggle(t("motion"), settings.motion, (motion) => save({ motion })),
        menuAvailable && toggle(el("span", {}, t("menu"), el("small", {}, t("menuHint"))), settings.menu, (menu) => save({ menu })),
        row(t("tutorialAgain"), button(t("tutorialAgainGo"), () => go("tutorial"), "btn ghost small")),
        row(t("listTitle"), all),
        row(t("support"), supportButtons()),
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
  app.className = same ? "" : "enter";
  const draw = () => app.replaceChildren(...(screens[screen]().filter(Boolean) as Node[]));
  if (same) keepFocus(app, draw);
  else draw();
}

/** 같은 내용을 다시 그릴 때 누르던 자리를 지킨다. */
function keepFocus(box: Element, draw: () => void) {
  const items = () => [...box.querySelectorAll<HTMLElement>("button, input")];
  const at = items().indexOf(document.activeElement as HTMLElement);
  draw();
  items()[at]?.focus();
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
      el("label", { className: "custom" }, colorInput(change), t("customColor")),
      design.picture && button(t("noPicture"), () => { change({ picture: null, only: false }); refill(); }, "btn ghost small wide"),
    );
  }
  if (tab === "tabEmoji") {
    const typed = design.picture?.kind === "emoji" && !EMOJI.includes(design.picture.text) ? design.picture.text : "";
    const own = el("input", { type: "text", maxLength: TEXT_LIMIT, placeholder: t("emojiOwn"), "aria-label": t("emojiOwn"), value: typed });
    own.oninput = () => own.value.trim() && change({ picture: { kind: "emoji", text: own.value.trim() }, only: false });
    return el("div", { className: "stack" }, own, grid(...EMOJI.map((text) => {
      const picture: Picture = { kind: "emoji", text };
      return cell(plain(design.color, picture), "", samePicture(picture), () => change({ picture, only: false }), text);
    })));
  }
  if (tab === "tabPhoto") {
    const { photo } = state;
    const pick = button(t(photo ? "photoOther" : "photoPick"), () => void work(async () => {
      const path = await open({ filters: [{ name: t("tabPhoto"), extensions: EXTENSIONS }] });
      if (!path) return;
      await loadPhoto(path);
      putPhoto();
      go("edit");
    }), photo ? "btn ghost" : "btn");
    if (!photo) return el("div", { className: "stack middle" }, dog("face"), pick, el("p", {}, t("photoDesc")));
    const way = (only: boolean, label: Key) =>
      cell({ ...plain(design.color, photo), only }, t(label), design.picture === photo && design.only === only, () => change({ picture: photo, only, x: 0, y: 0, scale: 1 }));
    return el("div", { className: "stack" },
      el("div", { className: "grid ways" }, way(false, "photoOnFolder"), way(true, "photoAsFolder")),
      backgroundToggle(photo, change, refill), pick, el("p", {}, t("photoDesc")));
  }

  const mine = savedDesigns();
  const bring = button(t("mineImport"), () => void work(async () => { if (await importDesigns()) refill(); }), "btn ghost small");
  if (!mine.length) return el("div", { className: "stack middle" }, dog("back"), el("p", {}, t("mineEmpty")), bring);
  const cells = mine.map((saved, i) => {
    const asking = (on: boolean) => {
      remove.ariaLabel = remove.title = t(on ? "removeAsk" : "remove");
      if (on) toast(t("removeAsk"));
    };
    const remove = sureButton("×", t("remove"), () => { writeDesigns(mine.filter((_, n) => n !== i)); refill(); }, "remove", asking);
    asking(false);
    return el("div", { className: "mine" }, cell(saved, "", false, () => change(structuredClone(saved)), `${t("tabMine")} ${i + 1}`), remove);
  });
  return el("div", { className: "stack" }, grid(...cells),
    el("div", { className: "actions" }, button(t("mineExport"), () => void work(exportDesigns), "btn ghost small"), bring));
}

function colorInput(change: Change) {
  const input = el("input", { type: "color", value: state.design.color, title: t("customColor"), "aria-label": t("customColor") });
  input.oninput = () => change({ color: input.value });
  return input;
}

const backgroundToggle = (photo: Photo, change: Change, refill: () => void) =>
  !!photo.cleaned && toggle(t("removeBackground"), photo.clean, (clean) => {
    const used = state.design.picture === photo;
    state.photo = { ...photo, clean };
    if (used) change({ picture: state.photo });
    refill();
  });

function adjustPanel(change: Change, refill: () => void): Node {
  const { design } = state;
  const { picture } = design;
  const swatches = Object.entries(COLORS).map(([key, color]) => {
    const node = button("", () => { change({ color }); refill(); }, design.color === color ? "swatch on" : "swatch");
    node.style.background = color;
    node.ariaLabel = node.title = t(key as Key);
    node.setAttribute("aria-pressed", String(design.color === color));
    return node;
  });
  const size = el("input", { type: "range", min: String(SCALE_MIN * 100), max: String(SCALE_MAX * 100), value: String(design.scale * 100) });
  size.oninput = () => change({ scale: size.valueAsNumber / 100 });
  return el("div", { className: "stack" },
    el("div", { className: "row" }, t("folderColor"), el("div", { className: "swatches" }, ...swatches, colorInput(change))),
    !!picture && el("label", { className: "row" }, t("stickerSize"), size),
    !!picture && el("div", { className: "row" }, t("bubbleDrag"), button(t("center"), () => change({ x: 0, y: 0 }), "btn ghost small")),
    picture?.kind === "photo" && backgroundToggle(picture, change, refill),
    !!picture && toggle(t("pictureOnly"), design.only, (only) => change({ only, x: 0, y: 0 })),
    state.chosen && button(t("saveMine"), () => void work(async () => toast(t((await saveDesign(state.design)) ? "saved" : "saveFull"))), "btn ghost"));
}

/** 그림을 끌거나 화살표 키로 옮기고, 마우스 휠이나 + - 키로 크기를 바꾼다. */
function dragPicture(canvas: HTMLCanvasElement, change: Change) {
  const move = (dx: number, dy: number) => {
    const inside = (v: number) => Math.max(-MOVE_LIMIT, Math.min(MOVE_LIMIT, v));
    change({ x: inside(state.design.x + dx), y: inside(state.design.y + dy) });
  };
  const resize = (times: number) =>
    change({ scale: Math.max(SCALE_MIN, Math.min(SCALE_MAX, state.design.scale * times)) });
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
  canvas.onwheel = (e) => {
    if (!state.design.picture) return;
    e.preventDefault();
    resize(Math.exp(-e.deltaY / 1000));
  };
  canvas.onkeydown = (e) => {
    const step = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    // Shift 없이 +를 누르면 =가 온다
    const times = { "+": 1.05, "=": 1.05, "-": 1 / 1.05 }[e.key];
    if (!(step || times) || !state.design.picture || e.ctrlKey) return;
    e.preventDefault();
    if (step) move(step[0], step[1]);
    if (times) resize(times);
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

type Opened = Pick<Photo, "original" | "cleaned">;

async function loadPhoto(path: string) {
  keepPhoto(await invoke<Opened>("open_photo", { path }), path);
  state.photoPath = path;
}

function keepPhoto(photo: Opened, name: string) {
  state.photoPath = "";
  state.photoOnly = /\.ico$/i.test(name);
  state.photo = { kind: "photo", ...photo, clean: !state.photoOnly && !!photo.cleaned };
}

/** 복사한 그림을 붙여넣는다. 글자를 쓰던 중이면 글자가 먼저다. */
function paste(e: ClipboardEvent) {
  if (!["home", "edit", "done"].includes(state.screen)) return;
  const file = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
  const typing = (e.target as Element | null)?.matches?.("input[type=text]") && e.clipboardData?.getData("text/plain");
  if (!file || typing) return;
  e.preventDefault();
  void work(async () => {
    const picture = await new Promise<string>((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result as string);
      reader.onerror = () => fail("errPicture");
      reader.readAsDataURL(file);
    });
    keepPhoto(await invoke<Opened>("open_pasted", { picture }), file.name);
    if (state.screen === "edit") putPhoto();
    go(state.screen === "edit" ? "edit" : "home");
  });
}

/** 불러온 그림을 지금 디자인에 쓴다. */
function putPhoto() {
  const { design, photo, photoOnly } = state;
  Object.assign(design, { picture: photo, x: 0, y: 0, scale: 1, only: design.only || photoOnly });
  Object.assign(state, { chosen: true, tab: "tabPhoto", adjusting: false });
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
    if (!editing) {
      // 이미 꾸민 폴더면 지난번 디자인에서 이어 간다. 새 그림을 가져왔으면 그 그림이 먼저다.
      const past = !image && !state.photo && good[0].design ? await readNote(good[0].design) : null;
      const tab: Tab = past && !past.picture ? "tabColor" : past?.picture?.kind === "emoji" ? "tabEmoji" : "tabRecommend";
      Object.assign(state, { design: past ?? plain(), chosen: !!past, tab, adjusting: false });
    }
  }
  if (image) await loadPhoto(image);
  if (!good.length && !editing) return image ? go("home") : undefined;
  // 홈에서 먼저 놓아 둔 그림도 여기서 쓴다
  if (state.photo && (image || !editing)) putPhoto();
  go("edit");
}

let arriving = 0;
let arrived = { at: -Infinity, paths: [] as string[] };
/** 탐색기에서 넘어온 폴더를 받는다. 여러 개를 골라도 하나씩 따로 오므로, 잇달아 온 것은 한 묶음으로 본다. */
function arrive(wait = 300) {
  clearTimeout(arriving);
  arriving = window.setTimeout(() => {
    // 처음 켰으면 강아지를 고른 뒤에 다시 부른다
    if (state.screen === "choose") return;
    if (busy) return arrive();
    void work(async () => {
      const paths = await invoke<string[]>("take_opened");
      if (!paths.length) return;
      const now = performance.now();
      if (now - arrived.at < 2000) paths.unshift(...arrived.paths);
      arrived = { at: now, paths: [...new Set(paths)] };
      await receive(arrived.paths);
    });
  }, wait);
}

const designFiles = () => [{ name: t("mineFile"), extensions: ["json"] }];

async function exportDesigns() {
  const designs = savedDesigns();
  const to = await askWhere({ defaultPath: `${t("mineFile")}.json`, filters: designFiles() });
  if (!to) return;
  await invoke("write_designs", { to, text: designsFile(designs) });
  toast(t("exported", { n: designs.length }));
}

/** 이미 있는 디자인은 그대로 두고, 없는 것만 더한다. 더했으면 true */
async function importDesigns() {
  const path = await open({ filters: designFiles() });
  if (!path) return false;
  const mine = savedDesigns();
  const have = new Set(mine.map((x) => JSON.stringify(x)));
  const added = (await readDesigns(await invoke<string>("read_designs", { path }))).filter((x) => !have.has(JSON.stringify(x)));
  const full = !writeDesigns([...added, ...mine]);
  toast(full ? t("saveFull") : added.length ? t("imported", { n: added.length }) : t("importNothing"));
  return !full && !!added.length;
}

async function applyDesign() {
  await document.fonts.load("20px Jua");
  const picture = await toPng(state.design);
  const outcomes = await invoke<Outcome[]>("apply", { folders: state.targets.map((x) => x.folder), picture, design: designNote(state.design) });
  state.done = report(outcomes);
  if (!state.done.length) return;
  // 처음부터 ICO였으면 이미 파일이 있으니 묻지 않는다
  state.askSave = !!state.photo && state.design.picture === state.photo && !state.photoOnly;
  state.photo = null;
  go("done");
}

function saveQuestion() {
  const box = el("div", { className: "panel ask" }, el("p", {}, t("saveAsk")), el("div", { className: "actions" },
    button(t("saveYes"), () => void work(async () => {
      const name = state.photoPath.replace(/\.[^.\\/]*$/, "") || nameOf(state.done[0]);
      const to = await askWhere({ defaultPath: `${name}.ico`, filters: [{ name: "ICO", extensions: ["ico"] }] });
      if (!to) return;
      await invoke("save_ico", { folder: state.done[0], to });
      answered("saveDone");
    }), "btn small"),
    button(t("saveNo"), () => answered("saveSkipped"), "btn ghost small")));
  const answered = (key: Key) => {
    state.askSave = false;
    box.remove();
    toast(t(key));
  };
  return box;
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

// ── ICO 파일 만들기 ──

const pickIcos = (options: OpenDialogOptions) => void work(async () => {
  const paths = await open({ ...options, multiple: true });
  if (paths?.length) await makeIcos(paths);
});

/** 그림을 하나씩 바꾼다. 화면을 나가면 거기서 멈춘다. */
async function makeIcos(paths: string[]) {
  const zone = $("make");
  const jobs = await invoke<Job[]>("plan_icos", { paths });
  if (!jobs.length) return toast(t("makeNothing"));

  const bar = el("progress", { max: jobs.length, value: 0, "aria-label": t("makeWorking") });
  const count = el("p");
  zone.replaceChildren(dog("right", "bob"), el("h1", {}, t("makeWorking")), bar, count);
  const made: string[] = [];
  const failed: string[] = [];
  let why = "";
  for (const job of jobs) {
    if (!zone.isConnected) break;
    count.textContent = `${bar.value + 1} / ${jobs.length}`;
    try {
      await invoke("make_ico", { job });
      made.push(job.ico);
    } catch (error) {
      failed.push(nameOf(job.picture));
      why = reason(error);
    }
    bar.value++;
  }

  // 모두 안 됐으면 까닭을, 몇 개만 안 됐으면 그 그림의 이름을 알린다
  if (made.length) why = failed.length > 1 ? t("moreFolders", { name: failed[0], n: failed.length - 1 }) : failed[0];
  const problem = failed.length ? t("failed", { n: failed.length, why }) : "";
  const done = t("makeDone", { n: made.length });
  if (zone.isConnected && made.length) {
    return zone.replaceChildren(
      dog("jump", "bob"), el("h1", {}, done), el("p", {}, t("makeWhere", { name: made[0].split(/[\\/]/).at(-2)! })), problem && el("p", {}, problem),
      el("div", { className: "actions" },
        button(t("doneShow"), () => void work(() => invoke("show", { path: made[0] })), "btn ghost"),
        button(t("makeAgain"), () => go("make"))));
  }
  if (zone.isConnected) go("make");
  if (problem || made.length) toast(problem || done);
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
  if ("menu" in part || settings.menu) matchMenu();
}

let menuAvailable = false;
/** 탐색기 우클릭 메뉴를 설정대로 맞춘다. 켜져 있으면 고른 언어와 지금 앱 위치로 새로 적는다. */
function matchMenu() {
  if (menuAvailable) invoke("set_menu", { label: settings.menu ? t("menuItem") : null }).catch((error) => toast(reason(error)));
}

/** 제목 표시줄도 같은 테마와 언어로 맞춘다. */
async function matchWindow() {
  const appWindow = getCurrentWindow();
  await appWindow.setTheme(settings.theme === "system" ? null : settings.theme);
  await appWindow.setTitle(t("appName"));
}

async function start() {
  systemDark.addEventListener("change", look);
  document.addEventListener("paste", paste);
  look();
  go(settings.buddy ? "home" : "choose");
  await getCurrentWebview().onDragDropEvent(({ payload }) => {
    const ready = state.screen !== "choose" && !busy;
    if (payload.type !== "over") $("drop").hidden = payload.type !== "enter" || !ready;
    if (payload.type === "drop" && ready) void work(() => (state.screen === "make" ? makeIcos : receive)(payload.paths));
  });
  await listen("opened", () => arrive());
  arrive(0);
  menuAvailable = await invoke<boolean>("menu_available");
  if (settings.menu) matchMenu();
  try {
    await matchWindow();
    await Promise.race([document.fonts.load("20px Jua"), new Promise((r) => setTimeout(r, 800))]);
  } finally {
    await getCurrentWindow().show();
  }
}

void start();
