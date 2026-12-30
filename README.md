# Abner Souza

[Português](https://abner-souza.web.app/) · [English](https://abner-souza.web.app/en/)

Firebase Hosting serves the static files in `site/`.
The profile, projects, work history, references, contact link and CV are available with JavaScript disabled.
The previous React implementation in `src/` and `public/` is retained for reference.
Its npm scripts do not produce the deployed pages.

## Editing the portfolio

1. Update both locales in `site/resumeData.json`.
   Edit the shared markup in `scripts/page.html` and product links or structured data in `scripts/sync-content.mjs`.
2. Run `node scripts/sync-content.mjs` with Node.js 18 or later.
   Commit the HTML, Markdown, sitemap, robots and both LLM files together with their sources.
   Run `node scripts/sync-content.mjs --check` to detect stale output.
3. Edit `site/portfolio.css`, `site/portfolio.js`, `site/island.js` and `site/explorer.js` directly.
   Keep the 640 px, 960 px and original-width WebP previews in sync with the fallback JPEGs.
   Refresh the two 1200 × 630 social cards when changing the hero or branding.

The content script uses only Node built-ins.
To preview the site locally, serve `site/` at the web root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open [Português](http://127.0.0.1:8000/) and [English](http://127.0.0.1:8000/en/).
Use the Firebase Hosting emulator to review redirects, headers and the custom 404 page.

## Island terrain

The opening illustration uses the original Mapzen/SRTM samples in `ilha.bin`.
Drag the landscape, select the 3D island button or open [the map](https://abner-souza.web.app/#map).
The explorer requests the full-island elevation raster only when opened.
The height texture uses one sample per arc second, exaggerated vertically by 5 for visibility.
Land starts at value 1, with 2.25 m per step.
Zero is water.
The shore is approximate, and these are surface elevations including vegetation.
WebGL 2 draws a lighter mesh during interaction and restores detail on release.
Without WebGL the map uses a shaded 2D raster.

To recreate the data asset, download [Copernicus GLO-30 S28 W049](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S28_00_W049_00_DEM/Copernicus_DSM_COG_10_S28_00_W049_00_DEM.tif).
In a Python environment with numpy, imagecodecs and tifffile, run `python3 scripts/terrain.py path/to/tile.tif`.
Keep the [data attribution and licence](site/assets/terrain.txt) with the asset.

## Interaction and release checks

- Drag horizontally through 360°, drag vertically to tilt and try the arrow keys.
  Zoom with the wheel, pinch or + and - keys.
  Pan using two fingers, Shift + drag or Pan.
  Check the three regional views and Home to reset.
  Check that vertical scrolling, reset, Escape and line view work on a narrow screen.
- Follow a technical example to its work entry, switch languages and confirm the fragment stays intact.
  Check keyboard focus and reduced motion.
- The contact form opens a local email draft.
  No message is submitted to Firebase.
- Check `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llm.txt`, `/index.md` and `/en/index.md`.
  The old photo URL still redirects and the legacy service worker retires old caches.

For an approved release, verify the Firebase project and run `firebase deploy --only hosting --project abner-souza`.
Confirm both canonical pages, the CV and a missing URL on the live site.
The previous release can be restored from the Firebase Hosting dashboard.

## License

[MIT](LICENSE).
See [the font license](site/assets/OFL.txt) for Instrument Sans.
