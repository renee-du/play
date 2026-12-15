# tv

The source of `../tv/`: "let's du this" on a little black portable television. The set is a
photograph (`public/tv/set.webp`, made from `tools/ref/tv.webp` by `tools/strip.py` and
`tools/assets.py`); the picture is the channel dial (`src/scripts/du/dial.ts`) laid into its glass
(`src/scripts/tv/tv.ts`, `src/pages/index.astro`).

    npm install
    npm run dev      # http://localhost:4321
    npm run build    # builds and packs into ../tv (relative paths, for GitHub Pages)

To remake the photo assets: `cd tools && python3 strip.py && python3 assets.py` (needs numpy,
opencv-python-headless, scipy, pillow).
