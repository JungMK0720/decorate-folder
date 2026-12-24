// 실제 앱을 띄워 처음부터 끝까지 써 본다.
//   node tests/app.mjs <decorate-folder.exe 경로>
// 마지막에 "모두 원래대로"를 누르므로, 꾸민 폴더가 이미 있는 PC에서는 시작하지 않는다.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const { version } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../package.json"), "utf8"));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "decorate-folder-"));
const folders = ["여행 사진", "Projects"].map((name) => path.join(work, name));
for (const folder of folders) fs.mkdirSync(folder);

const profile = path.join(work, "profile");
const app = spawn(process.argv[2], {
  env: { ...process.env, WEBVIEW2_USER_DATA_FOLDER: profile, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=0" },
});
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function connect() {
  for (let i = 0; i < 150; i++) {
    await sleep(300);
    assert(app.exitCode === null, `앱이 바로 꺼졌어요 (코드 ${app.exitCode})`);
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
  await press("적용하기");
  await until(`document.querySelector("h1").textContent === "완성했어요!"`);
  for (const folder of folders) {
    const files = fs.readdirSync(folder).sort();
    assert.equal(files.length, 2, `${folder}: ${files}`);
    assert.match(files[0], /^\.decorate-folder-\w+\.ico$/);
    assert.equal(files[1], "desktop.ini");
  }

  // 목록에 나오고, 모두 원래대로 돌아가는지
  await press("꾸민 폴더 보기");
  await until(`document.querySelectorAll(".item").length === 2`);
  await click(".gear");
  await press("모두 원래대로");
  await press("한 번 더 누르면 돌려요");
  await until(`document.querySelector("#toast.show")?.textContent.includes("2개를 원래대로")`);
  for (const folder of folders) assert.deepEqual(fs.readdirSync(folder), []);
  console.log(`버전 ${version}: 모두 잘 돼요`);
} finally {
  app.kill();
  // 화면 엔진이 완전히 꺼져야 임시 폴더를 지울 수 있다
  for (let i = 0; i < 20 && fs.existsSync(work); i++) {
    await sleep(300);
    try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* 다시 해 본다 */ }
  }
}
process.exit(0);
