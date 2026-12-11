// The deployed site is public/ as checked in: the desk at /current-desk (served at "/"),
// the project pages at /portfolio, plus images, fonts and documents. Copy it to build/.
// To change the desk or the project pages: npm run build:desk && npm run publish:desk.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(repo, "build");
for (const file of ["public/current-desk/index.html", "public/portfolio/index.html"])
  if (!fs.existsSync(path.join(repo, file))) throw new Error(`${file} is missing: run npm run build:desk && npm run publish:desk`);
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(repo, "public"), out, { recursive: true, filter: (src) => path.basename(src) !== ".DS_Store" });
console.log("Site assembled in build/.");
