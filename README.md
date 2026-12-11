# Hanxiong Zhang – Portfolio

The homepage is the interactive 3D desk. Its project window shows the case studies, which are
a small React app.

| URL | What it serves | Built from |
| --- | --- | --- |
| `/` | 3D desk (homepage) | `experiments/desk-room-validation/`, published to `public/current-desk/` |
| `/?project=3` | desk with a project window open | same |
| `/portfolio/project/:id` | project page, standalone and inside the desk's project window | `src/`, published to `public/portfolio/` |
| `/current-desk`, `/project/:id`, old Co-Act / Volvo / OPPO study URLs | permanent redirects to the pages above | `vercel.json`, `public/_redirects` |

The deployed site is `public/` as checked in. `npm run build` copies it to `build/`, which Vercel
serves with the redirects, rewrites and cache headers in `vercel.json`.

## Changing the desk or the project pages

```
npm ci
npm run dev:desk        # build the desk from source and preview it at http://127.0.0.1:4175/
npm run build:desk      # rebuild after editing (output: experiments/desk-room-validation/dist/)
npm run publish:desk    # copy that build into public/ (desk page, code, project pages)
npm run build           # assemble build/
npm run preview         # serve build/ like production at http://localhost:4173/
```

Commit the changed files in `public/` after `publish:desk`. See
[3D desk source and build workflow](experiments/desk-room-validation/README.md) for what to edit.

`npm run dev` serves the project pages from `src/` with hot reload at
http://localhost:3000/portfolio/project/1, and the published desk at `/`.

The room model `public/current-desk/assets/desk-room.glb` is stored with lossless meshopt
compression (about 2.7× smaller). After exporting a new model, run
`node scripts/compress-desk-model.mjs`. Uncompressed models also load.

Performance measurements and what was changed for them: [PERFORMANCE.md](PERFORMANCE.md).
