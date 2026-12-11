# Hanxiong Zhang – Portfolio

The homepage is the interactive 3D desk. Project case studies are a small React app.

| URL | What it serves | Source |
| --- | --- | --- |
| `/` | 3D desk (homepage) | built files in `public/current-desk/` (served through a rewrite in `vercel.json`) |
| `/?project=3` | desk with a project window open | same |
| `/portfolio/project/:id` | project page (standalone, and inside the desk's project window with `?desk=case`) | `src/` (Vite + React, base `/portfolio/`) |
| `/current-desk`, `/project/:id`, old Co-Act / Volvo / OPPO study URLs | permanent redirects to the pages above | `vercel.json`, `public/_redirects` |

The desk's editable source is not in this repository; its build output lives in
`public/current-desk/` and is copied as-is.

The desk build was patched by hand for performance (see `PERFORMANCE.md`). When the desk is
rebuilt from its own source, carry those changes over there, or they will be lost:

- the room model `assets/desk-room.glb` uses lossless `EXT_meshopt_compression`, so the
  engine sets `MeshoptDecoder` (`chunks/meshopt-decoder.js`) on its GLTF loader;
- per-frame overlay sync reads the stage size once per frame and writes the
  `--*-outline-offset` variables on the outline/hotspot elements instead of the stage;
- room stills, sticker/photo detail maps and CV/card films are released after use, and the
  CV/card film starts loading on hover intent;
- the engine chunk was renamed to a new hash (`engine-2NKEIP0Y.js`) because its content
  changed: hashed chunks are cached as immutable.

## Running

```
npm i
npm run dev       # http://localhost:3000/  (desk at /, project pages at /portfolio/project/:id)
npm run build     # -> build/ (React app in build/portfolio, everything in public/ at the root)
npm run preview   # serves build/ with the same redirects, rewrites and headers as vercel.json
```

## 3D desk source

Run `npm ci` and `npm run dev:desk` to build the desk and preview it at http://127.0.0.1:4175/.
See [3D desk source and build workflow](experiments/desk-room-validation/README.md).
