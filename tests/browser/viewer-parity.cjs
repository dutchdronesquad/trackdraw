// Render the same course and camera in Studio and the installed static viewer.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const sharp = require("sharp");
const assert = require("node:assert/strict");
const repo = path.resolve(__dirname, "../..");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "viewer-parity-"));
console.log(out);
const script = require("esbuild").buildSync({
  stdin: {
    resolveDir: repo,
    loader: "tsx",
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl";
import {_roots,addEffect} from "@react-three/fiber";
import Editor from "./src/components/canvas/editor/TrackPreview3D";
import {toViewerDesignSnapshot} from "./src/lib/track/viewer-snapshot";
import {createDefaultDesign} from "./src/lib/track/design";
import {alkmaarStarter} from "./src/lib/track/alkmaar";
import {useEditor} from "./src/store/editor";
import {usePresentationStore} from "./src/store/presentation";
import * as messages from "./lang/en-US";
const root=createRoot(document.querySelector("#studio"));
window.start=(venue)=>{
const blank=createDefaultDesign();
const shapes=[
{id:"pads",kind:"startfinish",width:2,x:3,y:7,rotation:0},
{id:"gate",kind:"gate",width:2,height:2,x:6,y:5,rotation:90},
{id:"bench",kind:"gymbench",x:7,y:6,length:3,height:0.32,depth:0.26,rotation:30},
{id:"box",kind:"vaultingbox",x:12,y:7,length:1.47,height:1.1,depth:0.74,rotation:70},
{id:"lap",startFinishId:"gate",kind:"polyline",closed:true,rotation:0,x:0,y:0,points:[{x:6,y:5,z:1},{x:13,y:4,z:1,turnRadius:1},{x:14,y:9,z:2},{x:5,y:9,z:1}],leadIn:{padsId:"pads",points:[{x:3,y:7,z:0},{x:6,y:5,z:1}]}}
];
const design=venue?alkmaarStarter(blank):{...blank,field:{...blank.field,width:20,height:14,ceilingHeight:8},shapeOrder:shapes.map(s=>s.id),shapeById:Object.fromEntries(shapes.map(s=>[s.id,s]))};
useEditor.getState().replaceDesign(design);
usePresentationStore.getState().setMode("hall");
root.render(<IntlProvider locale="en" messages={messages}><Editor/></IntlProvider>);
const position=venue?[23,66,79]:[10,7,17],target=venue?[23,0,21]:[10,0,7];
addEffect(()=>{
const state=_roots.get(document.querySelector("#studio canvas"))?.store.getState();
if(!state?.controls)return;
state.controls.target.set(...target);
state.camera.position.set(...position);
state.camera.fov=46;
state.camera.updateProjectionMatrix();
state.camera.lookAt(...target);
window.ready=true;
});
const snapshot=toViewerDesignSnapshot(useEditor.getState().track.design);
if(!venue && !snapshot.design.shapes.some(s=>s.leadIn?.length))throw new Error("Missing start approach");
const options={design:snapshot.design,initialView:"3d",showViewControls:false,show3DAxes:false,camera3D:{position,target},scene3D:venue?undefined:"hall"};
window.show2D=()=>window.viewer.update({...options,view:"2d"});
window.viewer=TrackDrawViewer.createTrackDrawViewer(document.querySelector("#viewer"),options);
};
`,
  },
  alias: { "@tanstack/react-start": "@tanstack/start-fn-stubs" },
  bundle: true,
  write: false,
  platform: "browser",
  tsconfig: path.join(repo, "tsconfig.json"),
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env.VITE_UI_PREVIEW": '"true"',
  },
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: [
      "--enable-webgl",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    for (const venue of [false, true]) {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 440 },
      });
      const errors = [];
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      await page.route("**/*", (route) =>
        route.request().url() === "https://parity.test/"
          ? route.fulfill({
              contentType: "text/html",
              body: '<style>body{display:flex;margin:0}#studio,#viewer{width:640px;height:440px;position:relative}#studio>div{width:100%;height:100%}</style><div id="studio"></div><div id="viewer"></div>',
            })
          : route.abort()
      );
      await page.goto("https://parity.test/");
      const dist = path.join(
        repo,
        "node_modules/@trackdraw/viewer/dist/static"
      );
      await page.addStyleTag({ path: path.join(dist, "trackdraw-viewer.css") });
      await page.addScriptTag({
        path: path.join(dist, "trackdraw-viewer.global.js"),
      });
      await page.addScriptTag({ content: script });
      await page.evaluate((v) => window.start(v), venue);
      await page.waitForFunction(
        () =>
          window.ready && document.querySelector("#viewer canvas[data-engine]")
      );
      await page.evaluate(async () => {
        for (let i = 0; i < 16; i++) await new Promise(requestAnimationFrame);
      });
      const image = await page.screenshot({
        path: path.join(out, venue ? "alkmaar.png" : "hall.png"),
      });
      const pixels = await sharp(image).removeAlpha().raw().toBuffer();
      let diff = 0;
      for (let y = 0; y < 440; y++)
        for (let x = 0; x < 640 * 3; x++) {
          const i = y * 1280 * 3 + x;
          diff += Math.abs(pixels[i] - pixels[i + 640 * 3]);
        }
      const mean = diff / (640 * 440 * 3);
      console.log(venue ? "Alkmaar" : "Hall", mean);
      assert.ok(mean < 2, "Check the side-by-side rendering");
      if (!venue) {
        await page.evaluate(() => window.show2D());
        await page.waitForSelector("#viewer .konvajs-content canvas", {
          state: "visible",
        });
        await page
          .locator("#viewer")
          .screenshot({ path: path.join(out, "hall-2d.png") });
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
