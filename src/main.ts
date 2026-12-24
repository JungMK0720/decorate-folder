import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { reason, t, toggleLanguage, translatePage } from "./text";

type Outcome = { folder: string; error: string | null };
type Styled = { folder: string; icon: string };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const COLORS = ["#f5b83d", "#ef6f6c", "#f28fb1", "#9b7ede", "#4f8ef7", "#3bb3a6", "#6bbf59", "#8a94a6"];

const preview = $<HTMLImageElement>("#preview");
const color = $<HTMLInputElement>("#color");
const scale = $<HTMLInputElement>("#scale");
const removeBackground = $<HTMLInputElement>("#remove-background");
const mainAction = $<HTMLButtonElement>("#main-action");

let targets: string[] = [];
let styled: Styled[] = [];
let tab: "targets" | "styled" = "targets";
let hasImage = false;
let busy = false;
let confirming = false;

// ---- 그림과 미리보기 ----

const look = () => ({
  style: $<HTMLInputElement>("input[name=style]:checked").value,
  color: color.value,
  scale: Number(scale.value) / 100,
  removeBackground: removeBackground.checked,
});

let drawing = false;
let drawAgain = false;

/** 조절하는 동안 요청이 쌓이지 않게, 그리는 중이면 끝난 뒤 마지막 모습만 한 번 더 그린다. */
async function draw() {
  if (!hasImage) return;
  if (drawing) {
    drawAgain = true;
    return;
  }
  drawing = true;
  try {
    do {
      drawAgain = false;
      const url = await invoke<string>("preview", { look: look() });
      preview.src = url;
      for (const image of document.querySelectorAll<HTMLImageElement>("#sizes img")) image.src = url;
    } while (drawAgain);
  } catch (error) {
    say(reason(String(error)), true);
  } finally {
    drawing = false;
  }
}

async function openImage(path: string) {
  try {
    const { hasBackground } = await invoke<{ hasBackground: boolean }>("open_image", { path });
    removeBackground.disabled = !hasBackground;
    removeBackground.checked = hasBackground;
  } catch {
    say(t("badImage"), true);
    return;
  }
  hasImage = true;
  say("");
  render();
  // 첫 그림이 나온 뒤에 보여서 빈 상자가 비치지 않게 한다
  await draw();
  $<HTMLFieldSetElement>("#controls").disabled = false;
  $("#empty").hidden = true;
  $("#sizes").hidden = false;
  preview.hidden = false;
}

function updateLook() {
  $("#colors").classList.toggle("off", look().style === "plain");
  for (const s of document.querySelectorAll<HTMLElement>("#swatches button")) {
    s.setAttribute("aria-pressed", String(s.dataset.color === color.value));
  }
  void draw();
}

// ---- 폴더 목록 ----

function addTargets(folders: string[]) {
  targets = [...new Set([...targets, ...folders])];
  show("targets");
}

function show(next: typeof tab) {
  tab = next;
  confirming = false;
  render();
}

function render() {
  $("#tab-targets").setAttribute("aria-selected", String(tab === "targets"));
  $("#tab-styled").setAttribute("aria-selected", String(tab === "styled"));
  $("#target-count").textContent = targets.length ? String(targets.length) : "";
  $("#styled-count").textContent = styled.length ? String(styled.length) : "";

  const rows =
    tab === "targets"
      ? targets.map((folder) => row(folder, null, "✕", t("remove"), () => {
          targets = targets.filter((f) => f !== folder);
          render();
        }))
      : styled.map(({ folder, icon }) => row(folder, icon, t("restore"), t("restore"), () => restore([folder])));
  if (!rows.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = t(tab === "targets" ? "noTargets" : "noStyled");
    rows.push(empty);
  }
  $("#list").replaceChildren(...rows);

  if (tab === "targets") {
    mainAction.textContent = t("apply");
    mainAction.disabled = busy || !hasImage || !targets.length;
  } else {
    mainAction.textContent = t(confirming ? "confirmAll" : "restoreAll");
    mainAction.disabled = busy || !styled.length;
  }
  $("#add-folder").hidden = tab !== "targets";
}

function row(folder: string, icon: string | null, label: string, title: string, action: () => void) {
  const item = document.createElement("li");
  if (icon) {
    const image = document.createElement("img");
    image.src = icon;
    image.alt = "";
    item.append(image);
  }
  const cut = folder.lastIndexOf("\\");
  const name = document.createElement("span");
  const bold = document.createElement("b");
  const small = document.createElement("small");
  bold.textContent = folder.slice(cut + 1) || folder;
  small.textContent = folder.slice(0, cut);
  name.title = folder;
  name.append(bold, small);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.title = title;
  button.setAttribute("aria-label", `${title}: ${bold.textContent}`);
  button.disabled = busy;
  button.onclick = action;
  item.append(name, button);
  return item;
}

function say(text: string, bad = false) {
  const message = $("#message");
  message.textContent = text;
  message.classList.toggle("bad", bad);
}

function report(outcomes: Outcome[], done: "applied" | "restored") {
  const failed = outcomes.filter((o) => o.error);
  const parts = [];
  if (failed.length < outcomes.length) parts.push(t(done, { n: outcomes.length - failed.length }));
  if (failed.length) parts.push(t("failed", { n: failed.length, why: reason(failed[0].error!) }));
  say(parts.join(" "), failed.length > 0);
}

async function work(action: () => Promise<void>) {
  if (busy) return;
  busy = true;
  confirming = false;
  render();
  try {
    await action();
  } catch (error) {
    say(reason(String(error)), true);
  } finally {
    busy = false;
    render();
  }
}

const apply = () =>
  work(async () => {
    const outcomes = await invoke<Outcome[]>("apply", { folders: targets, look: look() });
    // 실패한 폴더만 남겨 다시 해 볼 수 있게 한다
    targets = outcomes.filter((o) => o.error).map((o) => o.folder);
    await loadStyled();
    report(outcomes, "applied");
    if (!targets.length) tab = "styled";
  });

const restore = (folders: string[]) =>
  work(async () => {
    const outcomes = await invoke<Outcome[]>("restore", { folders });
    await loadStyled();
    report(outcomes, "restored");
  });

async function loadStyled() {
  styled = await invoke<Styled[]>("styled_folders");
}

// ---- 연결 ----

for (const value of COLORS) {
  const swatch = document.createElement("button");
  swatch.type = "button";
  swatch.dataset.color = value;
  swatch.style.background = value;
  swatch.setAttribute("aria-label", value);
  swatch.onclick = () => {
    color.value = value;
    updateLook();
  };
  $("#swatches").append(swatch);
}
$("#controls").addEventListener("input", updateLook);

$("#pick-image").onclick = async () => {
  const extensions = ["png", "jpg", "jpeg", "gif", "bmp", "webp", "ico"];
  const path = await open({ filters: [{ name: "Images", extensions }] });
  if (path) await openImage(path);
};
$("#add-folder").onclick = async () => {
  const folders = await open({ directory: true, multiple: true });
  if (folders) addTargets(folders);
};
$("#tab-targets").onclick = () => show("targets");
$("#tab-styled").onclick = () => show("styled");
mainAction.onclick = () => {
  if (tab === "targets") return void apply();
  if (confirming) return void restore(styled.map((s) => s.folder));
  confirming = true;
  render();
};
$("#language").onclick = () => {
  toggleLanguage();
  translatePage();
  say("");
  render();
};

void getCurrentWebview().onDragDropEvent(async ({ payload }) => {
  $("#drop").hidden = payload.type !== "enter" && payload.type !== "over";
  if (payload.type !== "drop" || busy) return;
  const { folders, image } = await invoke<{ folders: string[]; image: string | null }>("sort_dropped", {
    paths: payload.paths,
  });
  if (folders.length) addTargets(folders);
  if (image) await openImage(image);
  if (!folders.length && !image) say(t("nothingUseful"), true);
});

translatePage();
updateLook();
render();
void loadStyled().then(render);
