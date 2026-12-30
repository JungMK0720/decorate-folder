// 실제 앱을 띄워 처음부터 끝까지 써 본다.
//   node tests/app.mjs <decorate-folder.exe 경로 또는 스토어용으로 설치한 앱의 PackageFamilyName>
// 마지막에 "모두 원래대로"를 누르므로, 꾸민 폴더가 이미 있는 PC에서는 시작하지 않는다.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const repo = path.join(import.meta.dirname, "..");
const { version } = JSON.parse(fs.readFileSync(path.join(repo, "package.json"), "utf8"));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "decorate-folder-"));
const folders = ["여행 사진", "Projects"].map((name) => path.join(work, name));
for (const folder of folders) fs.mkdirSync(folder);
const album = path.join(work, "그림 모음");
fs.mkdirSync(album);
fs.copyFileSync(path.join(repo, "docs/screen.png"), path.join(album, "화면.png"));
fs.copyFileSync(path.join(repo, "src-tauri/icons/128x128.png"), path.join(album, "발바닥.png"));
fs.writeFileSync(path.join(album, "깨진 그림.jpg"), "그림이 아님");

// 스토어용 앱은 시작 메뉴처럼 켜야 스토어 앱으로 돈다. 그러면 환경 변수를 줄 수 없으므로 통로는 미리 정책으로 열어 둔다.
const [target] = process.argv.slice(2);
const family = target.endsWith(".exe") ? null : target;
const { identifier } = JSON.parse(fs.readFileSync(path.join(repo, "src-tauri/tauri.conf.json"), "utf8"));
const profile = family ? path.join(process.env.LOCALAPPDATA, "Packages", family, "LocalCache/Local", identifier) : path.join(work, "profile");
const env = { ...process.env, WEBVIEW2_USER_DATA_FOLDER: profile, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=0" };
const app = family ? spawn("explorer.exe", [`shell:AppsFolder\\${family}!App`]) : spawn(target, { env });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function connect() {
  for (let i = 0; i < 150; i++) {
    await sleep(300);
    assert(family || app.exitCode === null, `앱이 바로 꺼졌어요 (코드 ${app.exitCode})`);
    try {
      // 번호를 0으로 주면 화면 엔진이 빈 포트를 골라 이 파일에 적는다
      const port = fs.readFileSync(path.join(profile, "EBWebView/DevToolsActivePort"), "utf8").split("\n")[0];
      const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = pages.find((x) => x.type === "page");
      if (!page) continue;
      const socket = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((done, fail) => Object.assign(socket, { onopen: done, onerror: fail }));
      return socket;
    } catch { /* 아직 켜지는 중 */ }
  }
  throw new Error("앱 화면이 뜨지 않았어요");
}

try {
  const socket = await connect();
  let last = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result } = JSON.parse(data);
    waiting.get(id)?.(result);
  };
  /** 앱 화면 안에서 코드를 실행한다. */
  const page = async (expression) => {
    const { result, exceptionDetails } = await new Promise((done) => {
      waiting.set(++last, done);
      socket.send(JSON.stringify({ id: last, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    assert(!exceptionDetails, `${expression}\n${exceptionDetails?.exception?.description}`);
    return result.value;
  };
  const until = async (expression) => {
    for (let i = 0; i < 150; i++) {
      if (await page(`!!(${expression})`)) return;
      await sleep(100);
    }
    assert.fail(`기다려도 되지 않았어요: ${expression}\n화면: ${await page("document.body.innerText")}`);
  };
  const click = async (selector) => {
    await until(`document.querySelector(${JSON.stringify(selector)})`);
    await page(`document.querySelector(${JSON.stringify(selector)}).click()`);
  };
  const press = async (text) => {
    const button = `[...document.querySelectorAll("button:enabled")].find((x) => x.textContent === ${JSON.stringify(text)})`;
    await until(button);
    await page(`${button}.click()`);
  };
  const invoke = (command, values) => page(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, ${JSON.stringify(values)})`);
  const drop = (paths) => invoke("plugin:event|emit_to", {
    target: { kind: "Webview", label: "main" }, event: "tauri://drag-drop", payload: { paths, position: { x: 1, y: 1 } },
  });

  // 처음 켜기: 강아지 고르기 → 연습 건너뛰기
  await click(".pick + .btn");
  assert.deepEqual(await invoke("styled_folders", {}), [], "이미 꾸민 폴더가 있어서 멈춰요");
  await click("header .link");

  // 설정과 라이선스
  await click(".gear");
  await press("한국어");
  await until(`document.querySelector(".about").textContent.includes("버전 ${version} ")`);
  const support = `[...document.querySelectorAll(".support button")].map((x) => x.textContent).join()`;
  assert.equal(await page(support), "⭐ 별 달기,☕ 커피 한 잔");
  await press("보기");
  await until(`document.querySelector("pre").textContent.includes("GNU GENERAL PUBLIC LICENSE")`);
  await press("글꼴과 라이브러리");
  await until(`["SIL OPEN FONT LICENSE", "Microsoft Corporation", "Mozilla Public License"].every((x) => document.querySelector("pre").textContent.includes(x))`);
  await press("돌아가기");
  await press("돌아가기");

  // 폴더 두 개 꾸미기
  await drop(["C:\\Windows"]);
  await until(`document.querySelector("#toast.show")?.textContent.includes("Windows가 쓰는 폴더")`);
  await drop(folders);
  await click(".edit .cell");
  // 마우스 휠과 + - 키로 그림 크기를 바꾸고, 한계에서 멈춘다
  const wheel = (deltaY) => page(`document.querySelector(".preview").dispatchEvent(new WheelEvent("wheel", { deltaY: ${deltaY}, cancelable: true }))`);
  const key = (key) => page(`document.querySelector(".preview").dispatchEvent(new KeyboardEvent("keydown", { key: "${key}", cancelable: true }))`);
  const size = `document.querySelector("input[type=range]").value`;
  await press("자세히 조절");
  assert.equal(await page(size), "100");
  assert.equal(await wheel(-100), false, "휠로 화면이 움직였어요");
  assert.equal(await page(size), "111");
  await wheel(-9999);
  assert.equal(await page(size), "160");
  await wheel(9999);
  assert.equal(await page(size), "30");
  await key("+");
  await key("=");
  assert.equal(await page(size), "33");
  await key("-");
  await press("조절 끝내기");
  await press("적용하기");
  await until(`document.querySelector("h1").textContent === "완성했어요!"`);
  assert.equal(await page(support), "⭐ 별 달기,☕ 커피 한 잔");
  for (const folder of folders) {
    const files = fs.readdirSync(folder).sort();
    assert.equal(files.length, 2, `${folder}: ${files}`);
    assert.match(files[0], /^\.decorate-folder-\w+\.ico$/);
    assert.equal(files[1], "desktop.ini");
  }

  // 꾸민 폴더를 다시 놓으면 지난번 디자인에서 이어 간다. 폴더에 적힌 것이 이상하면 처음부터 고른다
  const ini = path.join(folders[0], "desktop.ini");
  const written = fs.readFileSync(ini);
  await press("다른 폴더 꾸미기");
  await drop([folders[0]]);
  await until(`document.querySelector(".edit .cell.on") && document.querySelector(".go:enabled")`);
  await press("자세히 조절");
  assert.equal(await page(size), "32");
  await press("돌아가기");
  execFileSync("attrib", ["-h", "-s", ini]);
  fs.writeFileSync(ini, written.toString("latin1").replace('"scale":', '"scale":9'), "latin1");
  await drop([folders[0]]);
  await until(`document.querySelector(".edit .cell") && document.querySelector(".go:disabled")`);
  fs.writeFileSync(ini, written);
  execFileSync("attrib", ["+h", "+s", ini]);
  await press("돌아가기");

  // 탐색기에서 폴더를 열면 새로 켜지지 않고 이 창으로 모두 모인다. 스토어용 앱에는 넘겨줄 방법이 없다
  if (!family) {
    for (const folder of folders) assert.equal(spawnSync(target, [folder], { env, timeout: 20000 }).status, 0, "앱이 또 켜졌어요");
    await until(`document.querySelector(".see h1")?.textContent === "여행 사진 외 1개"`);
    await press("돌아가기");
  }

  // 그림을 폴더째로 ICO 파일로 바꾸기
  await press("ICO 파일 만들기");
  await drop([album]);
  await until(`document.querySelector("h1").textContent === "ICO 파일 2개를 만들었어요"`);
  assert(await page(`document.querySelector("main").textContent.includes("1개는 바꾸지 못했어요: 깨진 그림.jpg")`));
  const albumFiles = ["ICO", "깨진 그림.jpg", "발바닥.png", "화면.png"];
  assert.deepEqual(fs.readdirSync(album).sort(), albumFiles);
  assert.deepEqual(fs.readdirSync(path.join(album, "ICO")).sort(), ["발바닥.ico", "화면.ico"]);

  // 만든 ICO를 그대로 폴더 아이콘으로 쓰기
  await press("돌아가기");
  await drop([album, path.join(album, "ICO/화면.ico")]);
  await until(`document.querySelector(".cell.on")?.textContent === "사진 그대로"`);
  await press("적용하기");
  await until(`document.querySelector("h1").textContent === "완성했어요!"`);
  assert.equal(fs.readdirSync(album).length, albumFiles.length + 2);
  assert(await page(`!document.querySelector(".ask")`), "이미 ICO인데 저장할지 물었어요");

  // 사진으로 꾸미면 만든 ICO를 따로 저장할지 묻고, 남기지 않아도 폴더 아이콘은 그대로다
  await press("다른 폴더 꾸미기");
  await drop([folders[0], path.join(album, "화면.png")]);
  await until(`document.querySelector(".ways")`);
  await press("적용하기");
  await until(`document.querySelector(".ask")`);
  const hidden = path.join(folders[0], fs.readdirSync(folders[0]).find((name) => name.endsWith(".ico")));
  const copy = path.join(work, "따로.ico");
  await invoke("save_ico", { folder: folders[0], to: copy });
  assert(fs.readFileSync(copy).equals(fs.readFileSync(hidden)));
  await press("남기지 않기");
  await until(`!document.querySelector(".ask")`);
  assert(fs.existsSync(hidden));

  // 파일을 고르는 창은 누를 수 없으니, 정해 둔 답을 돌려주게 한다
  const answer = (file) => page(`{
    window.realFetch ??= window.fetch;
    window.fetch = (url, ...rest) => decodeURIComponent(url).includes("plugin:dialog")
      ? Promise.resolve(new Response(${JSON.stringify(JSON.stringify(file))}, { headers: { "Tauri-Response": "ok", "Content-Type": "application/json" } }))
      : window.realFetch(url, ...rest);
  }`);

  // 복사한 그림을 붙여넣으면 배경 지우기까지 되고, 글자를 쓰던 중이면 글자가 먼저다
  const paste = (selector, text) => page(`(async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 900, height: 900 });
    const c = canvas.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, 900, 900);
    c.fillStyle = "#06c"; c.fillRect(300, 300, 300, 300);
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([await new Promise((done) => canvas.toBlob(done))], "image.png", { type: "image/png" }));
    if (${JSON.stringify(text)}) clipboardData.setData("text/plain", ${JSON.stringify(text)});
    const event = new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true });
    document.querySelector(${JSON.stringify(selector)}).dispatchEvent(event);
    return event.defaultPrevented;
  })()`);
  await press("다른 폴더 꾸미기");
  await drop([folders[1]]);
  await press("이모지");
  assert.equal(await paste("input[type=text]", "글자"), false);
  assert.equal(await paste("body", ""), true);
  await until(`document.querySelector(".ways")`);
  assert(await page(`document.querySelector(".switch").checked`), "붙여넣은 그림의 배경을 지우지 않았어요");
  assert.equal(await page(`document.querySelector(".preview").getAttribute("aria-description")`), "그림을 끌거나 화살표 키로 옮겨요. 마우스 휠이나 + - 키로 크기를 바꿔요.");

  // 내 디자인을 내보내고, 지운 뒤 다시 가져오기. 이상한 파일은 거절한다
  await press("자세히 조절");
  await press("내 디자인 저장");
  await until(`document.querySelector("#toast.show")?.textContent.includes("저장했어요")`);
  await press("조절 끝내기");
  await press("내 디자인");
  const file = path.join(work, "디자인.json");
  await answer(file);
  await press("내보내기");
  await until(`document.querySelector("#toast.show")?.textContent.includes("1개를 파일로")`);
  await press("가져오기");
  await until(`document.querySelector("#toast.show")?.textContent.includes("새로 가져올 디자인이 없어요")`);
  // 한 번 눌러서는 지워지지 않고, 4초가 지나면 처음으로 돌아간다
  const remove = `document.querySelector(".mine .remove")`;
  await press("×");
  assert.equal(await page(`${remove}.ariaLabel`), "한 번 더 누르면 이 디자인을 지워요.");
  await until(`${remove}.textContent === "×" && ${remove}.ariaLabel === "지우기"`);
  await press("×");
  await press("지우기");
  await until(`!document.querySelector(".mine")`);
  await press("가져오기");
  await until(`document.querySelectorAll(".mine").length === 1`);
  const exported = JSON.parse(fs.readFileSync(file, "utf8"));
  const [design] = exported.designs;
  const photo = design.picture;
  const bad = [
    { ...design, color: "red" }, { ...design, x: 9999 }, { ...design, scale: "1" }, { ...design, picture: { kind: "dog", name: "../x" } },
    { ...design, picture: { ...photo, original: "https://example.com/a.png" } }, { ...design, picture: { ...photo, original: "data:image/png;base64,AAAA" } }, null,
  ];
  for (const one of bad) {
    fs.writeFileSync(file, JSON.stringify({ ...exported, designs: [{ ...design, x: 5 }, one] }));
    await page(`document.querySelector("#toast").textContent = ""`);
    await press("가져오기");
    await until(`document.querySelector("#toast").textContent.includes("디자인 파일이 아니거나")`);
    assert.equal(await page(`JSON.parse(localStorage.designs).length`), 1, JSON.stringify(one));
  }
  await press("적용하기");
  await until(`document.querySelector(".ask")`);
  await answer(null);

  // 일본어로 바꿨다가 돌아오기
  await click(".gear");
  await press("日本語");
  await until(`document.querySelector("h1").textContent === "設定" && document.documentElement.lang === "ja"`);
  await press("한국어");
  await press("돌아가기");

  // 목록에 나오고, 모두 원래대로 돌아가는지
  await press("꾸민 폴더 보기");
  await until(`document.querySelectorAll(".item").length === 3`);
  const find = async (word) => {
    await page(`{ const input = document.querySelector(".folders input"); input.value = ${JSON.stringify(word)}; input.dispatchEvent(new InputEvent("input")); }`);
    return page(`[...document.querySelectorAll(".item:not([hidden]) b")].map((x) => x.textContent).sort().join()`);
  };
  assert.equal(await find(" projECTS "), "Projects");
  assert.equal(await find("없는 폴더"), "");
  assert.equal(await page(`document.querySelector(".folders > p").textContent`), "찾는 폴더가 없어요.");
  assert.equal(await find(""), "Projects,그림 모음,여행 사진");
  assert.equal(await page(`document.querySelector(".folders > p").textContent`), "");
  await click(".gear");
  await press("모두 원래대로");
  await press("한 번 더 누르면 돌려요");
  await until(`document.querySelector("#toast.show")?.textContent.includes("3개를 원래대로")`);
  for (const folder of folders) assert.deepEqual(fs.readdirSync(folder), []);
  // 탐색기 우클릭 메뉴에 넣고 빼기. 스토어용 앱에는 이 설정이 없다
  const menu = `[...document.querySelectorAll(".row")].find((x) => x.textContent.startsWith("폴더 우클릭 메뉴에 넣기"))?.querySelector("input")`;
  // reg.exe는 한글 경로를 깨뜨려서 PowerShell로 읽는다
  const registry = (key) => spawnSync("powershell", ["-NoProfile", "-Command",
    `[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-Item -LiteralPath 'HKCU:\\Software\\Classes\\Directory\\shell\\${key}' -ErrorAction Ignore).GetValue('')`], { encoding: "utf8" }).stdout.trim();
  if (family) assert(await page(`!${menu}`));
  else {
    // 시험용으로 만든 앱은 이름표(identifier)가 다르다
    const id = await invoke("plugin:app|identifier", {});
    const wait = async (ok) => { for (let i = 0; i < 20 && !ok(); i++) await sleep(200); assert(ok()); };
    await page(`${menu}.click()`);
    await wait(() => registry(id) === "폴더 꾸미기");
    const [, exe] = registry(`${id}\\command`).match(/^"(.+)" "%1"$/);
    assert.equal(fs.realpathSync.native(exe), fs.realpathSync.native(target));
    await page(`${menu}.click()`);
    await wait(() => !registry(id));
  }
  assert.deepEqual(fs.readdirSync(album).sort(), albumFiles);
  console.log(`버전 ${version}: 모두 잘 돼요`);
} finally {
  if (family) execFileSync("taskkill", ["/f", "/im", "decorate-folder.exe"]);
  else app.kill();
  // 화면 엔진이 완전히 꺼져야 임시 폴더를 지울 수 있다
  for (let i = 0; i < 20 && fs.existsSync(work); i++) {
    await sleep(300);
    try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* 다시 해 본다 */ }
  }
}
process.exit(0);
