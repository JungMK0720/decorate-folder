// 화면에 나오는 글은 모두 여기에 두 언어로 적는다.
const texts = {
  dropImage: ["그림을 끌어다 놓으세요", "Drop a picture here"],
  dropHint: ["또는 눌러서 고르기", "or click to choose one"],
  dropHere: ["그림이나 폴더를 놓으세요", "Drop pictures or folders"],
  realSize: ["실제 크기", "Actual size"],
  styleFolder: ["폴더에 얹기", "On a folder"],
  stylePlain: ["그림만", "Picture only"],
  customColor: ["다른 색 고르기", "Pick another color"],
  size: ["그림 크기", "Picture size"],
  removeBackground: ["배경 지우기", "Remove background"],
  targets: ["바꿀 폴더", "Folders"],
  styled: ["바꾼 폴더", "Changed"],
  addFolder: ["폴더 추가", "Add folders"],
  noTargets: ["아이콘을 바꿀 폴더를 끌어다 놓으세요.", "Drop the folders you want to change."],
  noStyled: ["아직 바꾼 폴더가 없습니다.", "No folders changed yet."],
  apply: ["아이콘 적용", "Apply icon"],
  restore: ["원래대로", "Restore"],
  restoreAll: ["모두 원래대로", "Restore all"],
  confirmAll: ["한 번 더 누르면 모두 되돌립니다", "Click again to restore all"],
  remove: ["목록에서 빼기", "Remove from list"],
  applied: ["{n}개 폴더에 적용했습니다. 바로 안 보이면 F5를 눌러 보세요.", "Applied to {n} folder(s). Press F5 if you don't see it yet."],
  restored: ["{n}개 폴더를 되돌렸습니다.", "Restored {n} folder(s)."],
  failed: ["{n}개는 바꾸지 못했습니다: {why}", "{n} failed: {why}"],
  badImage: ["이 그림은 열 수 없습니다. PNG, JPG, GIF, BMP, WebP, ICO를 쓸 수 있습니다.", "Can't open this picture. PNG, JPG, GIF, BMP, WebP and ICO are supported."],
  nothingUseful: ["그림이나 폴더만 놓을 수 있습니다.", "Only pictures and folders can be dropped."],
  "not-folder": ["폴더를 찾을 수 없습니다", "folder not found"],
  "drive-root": ["드라이브 전체는 바꿀 수 없습니다", "drives can't be changed"],
  "system-folder": ["Windows가 쓰는 폴더입니다", "this folder belongs to Windows"],
  "not-ours": ["이 앱으로 바꾼 폴더가 아닙니다", "not changed with this app"],
} as const;

export type Key = keyof typeof texts;

const saved = localStorage.getItem("language");
let index = saved ? Number(saved === "en") : Number(!navigator.language.startsWith("ko"));

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return texts[key][index].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

/** Rust가 준 오류. 아는 이름이면 풀어 쓰고, 아니면 Windows가 준 말을 그대로 보인다. */
export function reason(error: string): string {
  return error in texts ? t(error as Key) : error;
}

export function toggleLanguage() {
  index = 1 - index;
  localStorage.setItem("language", index ? "en" : "ko");
}

export function translatePage() {
  document.documentElement.lang = index ? "en" : "ko";
  for (const e of document.querySelectorAll<HTMLElement>("[data-t]")) e.textContent = t(e.dataset.t as Key);
  for (const e of document.querySelectorAll<HTMLElement>("[data-label]")) {
    e.title = t(e.dataset.label as Key);
    e.setAttribute("aria-label", e.title);
  }
  document.getElementById("language")!.textContent = index ? "한국어" : "English";
}
