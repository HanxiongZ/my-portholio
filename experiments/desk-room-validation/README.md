# 3D desk portfolio

From the repository root, with Node.js 20.19+ or 22.12+:

```sh
npm ci
npm run dev:desk
```

Open [http://127.0.0.1:4175/](http://127.0.0.1:4175/). This preview serves the current desk at both `/` and `/current-desk/`. The project dialog loads the case pages under `/portfolio/project/`. Use `?debug=1` on the desk to test the four lighting presets. Set `PORT` to use a different local port.

Run `npm run build:desk` to rebuild after editing. Its output is in `experiments/desk-room-validation/dist/`. Refresh the preview after a rebuild. Run `npm run preview:desk` to start the preview from an existing build.

## What to edit

- `app.js`, `index.html`, and `style.css` contain the shared room markup, interaction entry points, and base layout.
- `room-engine.js`, `scene-layout.js`, and `sticker-projection.js` handle the WebGL room and its camera and texture layers.
- `cv-focus/computer-screen.js`, `cv-focus/selected-works.js`, and `cv-focus/selected-works-typography.css` contain the current monitor gallery. The other `cv-focus/` modules handle physical-object interactions and the project dialog.
- `cv-focus/gallery-assets/` contains the authored monitor artwork. `public/current-desk/assets/` and `public/current-desk/gallery-assets/` supply the published renders, camera manifests, 60 fps clips, and prepared thumbnails. The browser build copies them into its preview output.
- `src/` contains the project pages. `build-embedded-portfolio.mjs` builds them for the dialog using the prepared project thumbnails in `portfolio-thumbnails/`.

The GitHub checkout builds the browser experience using the checked-in renders. Blender project files, original render frames, and the separate authoring pipeline are local inputs for regenerating media. The documented npm commands use the prepared media and need only the Node dependencies.

The existing `npm run build` still builds the deployed site from `src/` and `public/`. Use `npm run build:desk` for current editable desk source changes.
