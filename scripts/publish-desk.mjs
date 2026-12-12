// Copy the desk build (npm run build:desk) into public/, which is what the site serves:
//   experiments/desk-room-validation/dist/current-desk  -> public/current-desk (code, styles, page)
//   experiments/desk-room-validation/dist/style.css     -> public/current-desk/base.css
//   experiments/desk-room-validation/dist/portfolio     -> public/portfolio (project pages for the desk)
//   experiments/desk-room-validation/dist/cv-focus/portfolio-bridge.js -> public/cv-focus/
// The rendered media in public/current-desk/assets and gallery-assets are inputs of the desk
// build and are left as they are.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(repo, "experiments/desk-room-validation/dist");
const desk = path.join(repo, "public/current-desk");
const need = (file) => { if (!fs.existsSync(file)) throw new Error(`${path.relative(repo, file)} is missing: run npm run build:desk first`); return file; };

// Desk code and page.
const built = need(path.join(dist, "current-desk"));
// esbuild leaves chunks of earlier builds in dist: copy only the ones app.js reaches.
const reached = new Set();
const imports = (file) => [...fs.readFileSync(file, "utf8").matchAll(/["']\.\/(?:chunks\/)?([\w-]+-[A-Z0-9]{8}\.js)["']/g)].map((m) => m[1]);
const queue = imports(need(path.join(built, "app.js")));
while (queue.length) {
  const name = queue.shift();
  if (reached.has(name)) continue;
  reached.add(name);
  queue.push(...imports(need(path.join(built, "chunks", name))));
}
fs.rmSync(path.join(desk, "chunks"), { recursive: true, force: true });
fs.mkdirSync(path.join(desk, "chunks"));
for (const name of reached) fs.copyFileSync(path.join(built, "chunks", name), path.join(desk, "chunks", name));
for (const file of ["app.js", "style.css", "build-info.json"]) fs.copyFileSync(need(path.join(built, file)), path.join(desk, file));
fs.copyFileSync(need(path.join(dist, "style.css")), path.join(desk, "base.css"));

// The page is the site's homepage ("/"): give it the site's metadata, start every request on
// the critical path from the HTML, and load analytics once the desk is interactive.
const chunks = fs.readdirSync(path.join(desk, "chunks")).filter((name) => name.endsWith(".js")).sort();
let html = fs.readFileSync(path.join(built, "index.html"), "utf8");
const app = html.match(/src="(\/current-desk\/app\.js\?v=[0-9a-f]+)"/)?.[1];
if (!app) throw new Error("index.html: app.js script not found");
const replace = (from, to) => {
  if (!html.includes(from)) throw new Error(`index.html no longer contains: ${from}`);
  html = html.replace(from, () => to);
};
replace('  <meta name="robots" content="noindex,nofollow">\n', "");
replace("<title>Hanxiong — Current desk</title>", "<title>Hanxiong Zhang – Portfolio</title>");
replace(
  'content="A small interactive room for Hanxiong Zhang’s interaction design portfolio. Desktop study.">',
  'content="Hanxiong Zhang — interaction designer specializing in physical UX, haptics, and human-technology interaction. An interactive desk portfolio.">\n  <link rel="icon" type="image/svg+xml" href="/logo.svg">',
);
replace(
  '<!-- local-time preload -->',
  [
    '<!-- local-time preload -->',
    `  <link rel="modulepreload" href="${app}">`,
    ...chunks.map((name) => `  <link rel="modulepreload" href="/current-desk/chunks/${name}">`),
    ...["scene.json", "desk-room.glb", "camera-path.json", "card-camera-path.json"].map(
      (name) => `  <link rel="preload" as="fetch" href="./assets/${name}" crossorigin>`,
    ),
  ].join("\n"),
);
replace('<link rel="stylesheet" href="/style.css">', '<link rel="stylesheet" href="/current-desk/base.css">');
replace(
  `  <script type="module" src="${app}"></script>`,
  `  <script type="module" src="${app}"></script>\n` +
    '  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","G-ZDYLBLE4LF");' +
    '(()=>{let done=0;const go=()=>{if(done)return;done=1;const s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=G-ZDYLBLE4LF";document.head.append(s)};' +
    'addEventListener("desk:ready",()=>(self.requestIdleCallback||setTimeout)(go,{timeout:5000}),{once:true});addEventListener("load",()=>setTimeout(go,10000),{once:true})})();</script>',
);
const marker = "<!-- local-time preload -->";
const preload = (key) => `<link rel="preload" as="image" href="./assets/final/winter-${key}-selected-vista.png" fetchpriority="high">`;
for (const period of ["morning", "noon", "evening", "night"]) {
  const key = period === "night" ? "night-on" : period;
  const page = html.replace(marker, preload(key) + '\n  <meta name="robots" content="noindex">')
    .replace("<body ", `<body data-start-period="${period}" `)
    .replace('<img id="noon-image"', `<img id="noon-image" src="./assets/final/winter-${key}-selected-vista.png" data-lighting="${key}"`);
  fs.writeFileSync(path.join(desk, period + ".html"), page);
}
const { getLocalPeriod, lightingKey } = await import("../experiments/desk-room-validation/lighting-presets.js");
const earlyImage = `<script>(()=>{const key=(${lightingKey})((${getLocalPeriod})(),true);const link=document.createElement("link");link.rel="preload";link.as="image";link.fetchPriority="high";link.href="./assets/final/winter-"+key+"-selected-vista.png";document.head.append(link)})();</script>`;
fs.writeFileSync(path.join(desk, "index.html"), html.replace(marker, earlyImage));

// Project pages as the desk's project window loads them, and their bridge script.
fs.rmSync(path.join(repo, "public/portfolio"), { recursive: true, force: true });
fs.cpSync(need(path.join(dist, "portfolio")), path.join(repo, "public/portfolio"), { recursive: true });
fs.mkdirSync(path.join(repo, "public/cv-focus"), { recursive: true });
fs.copyFileSync(need(path.join(dist, "cv-focus/portfolio-bridge.js")), path.join(repo, "public/cv-focus/portfolio-bridge.js"));

console.log(`Published the desk (${chunks.join(", ")}) and the project pages to public/.`);
