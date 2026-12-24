// 앱에 함께 들어가는 라이브러리와 글꼴의 라이선스를 THIRD-PARTY-LICENSES.txt 하나로 모은다.
//   node scripts/licenses.mjs          파일을 다시 만든다
//   node scripts/licenses.mjs --check  파일이 지금 쓰는 라이브러리와 맞는지만 확인한다
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const output = path.join(root, "THIRD-PARTY-LICENSES.txt");
const read = (file) => fs.readFileSync(path.resolve(root, file), "utf8").replaceAll("\r\n", "\n");

/** 라이선스 글을 빠뜨린 패키지. 같은 저장소의 글이나, 똑같은 라이선스를 쓰는 패키지의 글을 쓴다. */
const missing = {
  "webview2-com": "licenses/webview2-rs.txt",
  "webview2-com-sys": "licenses/webview2-rs.txt",
  "alloc-stdlib": "alloc-no-stdlib",
  selectors: "cssparser",
  "@tauri-apps/plugin-dialog": "tauri-plugin-dialog",
};

/** 패키지 목록에 나오지 않지만 앱에 들어가는 것 */
const others = [
  { name: "Jua", license: "OFL-1.1", url: "https://github.com/google/fonts/tree/main/ofl/jua", texts: [read("src/assets/Jua-LICENSE.txt")] },
  { name: "Microsoft WebView2 SDK", version: "1.0.3800.47", license: "BSD-3-Clause", url: "https://www.nuget.org/packages/Microsoft.Web.WebView2", texts: [read("licenses/webview2-sdk.txt")] },
  { name: "Rust standard library", license: "Apache-2.0 OR MIT", url: "https://github.com/rust-lang/rust", texts: [read("licenses/rust-standard-library.txt")] },
];

const libraries = [];

function textsIn(folder) {
  const names = fs.readdirSync(folder).filter((name) => /^(licen[sc]e|copying|copyright|notice|unlicense)/i.test(name));
  return names.sort().map((name) => path.join(folder, name)).filter((file) => fs.statSync(file).isFile()).map(read);
}

// ── Rust ──
const metadata = JSON.parse(
  execFileSync("cargo", ["metadata", "--format-version", "1", "--locked", "--filter-platform", "x86_64-pc-windows-msvc"], {
    cwd: path.join(root, "src-tauri"),
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "inherit"],
  }),
);
const packages = new Map(metadata.packages.map((p) => [p.id, p]));
const needs = new Map(metadata.resolve.nodes.map((n) => [n.id, n.deps]));
const linked = new Set();
(function visit(id) {
  if (linked.has(id)) return;
  linked.add(id);
  for (const { pkg, dep_kinds } of needs.get(id)) {
    // 빌드할 때만 쓰는 것은 앱에 들어가지 않는다
    const buildOnly = packages.get(pkg).targets.some((t) => t.kind.includes("proc-macro")) || dep_kinds.every((d) => d.kind !== null);
    if (!buildOnly) visit(pkg);
  }
})(metadata.resolve.root);
linked.delete(metadata.resolve.root);
for (const id of linked) {
  const { name, version, license, manifest_path } = packages.get(id);
  libraries.push({ name, version, license, url: `https://crates.io/crates/${name}/${version}`, texts: textsIn(path.dirname(manifest_path)) });
}

// ── 화면(npm) ──
for (const [folder, { version, license, dev }] of Object.entries(JSON.parse(read("package-lock.json")).packages)) {
  if (!folder || dev) continue;
  const name = folder.replace(/^.*node_modules\//, "");
  libraries.push({ name, version, license, url: `https://www.npmjs.com/package/${name}/v/${version}`, texts: textsIn(path.join(root, folder)) });
}

const title = ({ name, version }) => (version ? `${name} ${version}` : name);
const items = [...others, ...libraries.sort((a, b) => (title(a) < title(b) ? -1 : 1))];
for (const item of items) {
  const source = missing[item.name];
  if (source) item.texts.push(...(source.endsWith(".txt") ? [read(source)] : items.find((x) => x.name === source).texts));
  if (!item.texts.length || !item.license) throw new Error(`${item.name}: 라이선스 글을 찾을 수 없어요. missing에 적어 주세요.`);
}

// ── 쓰기: 똑같은 글은 한 번만 싣는다 ──
const byText = new Map();
for (const item of items) {
  for (const text of item.texts) {
    const key = text.replace(/\s+/g, " ").trim();
    if (!byText.has(key)) byText.set(key, { text: text.replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, ""), names: new Set() });
    byText.get(key).names.add(title(item));
  }
}
const line = "=".repeat(80);
const result = [
  "폴더 꾸미기에 함께 들어 있는 글꼴과 오픈소스 라이브러리입니다.",
  "Fonts and open-source libraries included in Decorate Folder.",
  "",
  "각 주소에서 소스 코드를 받을 수 있습니다. 라이선스 전문은 목록 아래에 있습니다.",
  "The source code is available at each address. Full license texts follow the list.",
  "",
  ...items.map((item) => `${title(item)} | ${item.license} | ${item.url}`),
  ...[...byText.values()].flatMap(({ text, names }) => ["", line, [...names].join(", "), line, "", text]),
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (!fs.existsSync(output) || read(output) !== result) {
    console.error("THIRD-PARTY-LICENSES.txt가 지금 쓰는 라이브러리와 달라요. npm run licenses를 실행해 주세요.");
    process.exit(1);
  }
} else {
  fs.writeFileSync(output, result);
}
console.log(`${items.length}개의 라이선스를 확인했어요.`);
