const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");

const bundle = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import * as THREE from "three";
      import { attachScenery } from "./src/lib/track/scenery";

      const renderer = new THREE.WebGLRenderer({ antialias: false });
      renderer.setSize(960, 540);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const scene = new THREE.Scene();
      attachScenery(scene, { width: 46, height: 42 }, "full", "alkmaar");
      const camera = new THREE.PerspectiveCamera(90, 16 / 9, 0.1, 500);
      camera.position.set(23, 1.5, 35);
      camera.rotation.x = -0.14;
      const gl = renderer.getContext();
      function floor(offset) {
        camera.setViewOffset(960, 540, offset, 0, 960, 540);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(960 * 180 * 4);
        gl.readPixels(0, 0, 960, 180, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels;
      }

      // Pan by whole pixels so matching samples hit exactly the same floor points.
      const first = floor(0);
      const next = floor(8);
      let changed = 0;
      for (let i = 0; i < first.length; i += 4) {
        if (i % (960 * 4) < 8 * 4) continue;
        if (Math.abs(first[i] - next[i - 8 * 4]) > 5) changed++;
      }
      window.result = { changed, peak: first.reduce((max, v, i) => i % 4 === 0 ? Math.max(max, v) : max, 0) };
    `,
  },
  bundle: true,
  write: false,
});

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const { changed, peak } = await page.evaluate(() => window.result);
    assert.ok(peak > 100, "Expected a rendered court");
    // Allow minor sampling differences in the lower-resolution reflection.
    assert.ok(changed < 0.01 * 952 * 180, `${changed} unstable floor pixels`);
  } finally {
    await browser.close();
  }
})();
