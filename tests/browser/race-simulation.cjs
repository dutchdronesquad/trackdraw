// Run with Playwright, Chrome and the repository's Tailwind CLI.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const repo = path.resolve(__dirname, "../..");
const out =
  process.env.RACE_ARTIFACTS ||
  fs.mkdtempSync(path.join(require("node:os").tmpdir(), "race-"));
fs.mkdirSync(out, { recursive: true });
console.log(out);
execFileSync(
  path.join(repo, "node_modules/.bin/tailwindcss"),
  ["-i", "src/app/globals.css", "-o", path.join(out, "style.css")],
  { cwd: repo }
);
const { outputFiles } = require("esbuild").buildSync({
  stdin: {
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl";
import {_roots} from "@react-three/fiber";
import Preview from "./src/components/canvas/editor/TrackPreview3D";
import {useEditor} from "./src/store/editor";
import {usePresentationStore} from "./src/store/presentation";
import {useFpvSettings} from "./src/store/fpv-settings";
import {createPresentationCourse} from "./tests/fixtures/presentation-course";
import * as messages from "./lang/en-US";
useFpvSettings.getState().update({speedMps:15});
const design=createPresentationCourse();
delete design.shapeById.return;
design.shapeOrder=design.shapeOrder.filter(id=>id!=="return");
useEditor.getState().replaceDesign(design);
window.mode=usePresentationStore.getState().setMode;
window.blockRoute=()=>{
 const wall={id:"wall",kind:"barrier",variant:"banner",width:12,height:4,rotation:0,x:23,y:40};
 useEditor.getState().replaceDesign({...design,shapeById:{...design.shapeById,wall},shapeOrder:[...design.shapeOrder,wall.id]});
};
window.addLine=()=>{
 const second={...design.shapeById["race-line"],id:"second",name:"Sprint",closed:false,points:[{x:1,y:1},{x:4,y:1}]};
 useEditor.getState().replaceDesign({...design,shapeById:{...design.shapeById,second},shapeOrder:[...design.shapeOrder,second.id]});
};
const fiber=()=>_roots.get(document.querySelector("canvas")).store.getState();
window.trackside=()=>{
 const {camera,controls}=fiber();
 camera.position.set(17,2,30);
 controls.target.set(25,1.3,36);
 controls.update();
};
window.measure=()=>{
 const {gl,clock,scene,camera}=fiber();
 const getDelta=clock.getDelta.bind(clock);
 const render=gl.render.bind(gl);
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 const frames=new Map();
 let frame=0;
 const snapshot=()=>{
   const all=[camera.fov,...camera.position.toArray(),...camera.quaternion.toArray()];
   for(const color of ["#05eaff","#ff7625","#b864ff","#9dff4a"]){
    const group=scene.getObjectByName("Race drone "+color);
    if(!group?.visible) continue;
    const [body,trail]=group.children;
    all.push(...body.position.toArray(),...body.quaternion.toArray());
    if(trail.visible)all.push(...trail.geometry.attributes.position.array);
   }
   return all.map(n=>Math.round(n*1e4));
 };
 clock.getDelta=()=>1/30;
 gl.render=(s,c)=>{
    if(s===scene && c===camera) {
      const group=scene.getObjectByName("Race drone #05eaff");
      if(group&&frames.size<280) {
       const key=[...group.children[0].position.toArray(),...camera.position.toArray()].map(n=>n.toFixed(5)).join();
       frames.set(key,snapshot());
      }
    }
    render(s,c);
 };
 window.beginExport=()=>{
    gl.render=render;
    clock.getDelta=getDelta;
    window.matches=0;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      if(args[0]===gl.domElement){
        if([6,60,170,310,498].includes(frame)){
          const key=[...scene.getObjectByName("Race drone #05eaff").children[0].position.toArray(),...camera.position.toArray()].map(n=>n.toFixed(5)).join();
          if(JSON.stringify(snapshot())===JSON.stringify(frames.get(key)))window.matches++;
        }
        frame++;
      }
      return draw.apply(this,args);
    };
 };
 window.readyToPause=()=>frames.size>255;
};
window.rendered=()=>fiber().gl.info.render.frame;
window.inspect=()=>{
 const state=_roots.get(document.querySelector("canvas"))?.store.getState();
 if(!state?.controls)return null;
 return {fov:state.camera.fov,camera:state.camera.position.toArray(),target:state.controls.target.toArray(),enabled:state.controls.enabled,geometry:state.gl.info.memory.geometries};
};
createRoot(document.getElementById("host")).render(<IntlProvider locale="en" messages={messages}><Preview/></IntlProvider>);
`,
    resolveDir: repo,
    loader: "tsx",
  },
  alias: { "@tanstack/react-start": "@tanstack/start-fn-stubs" },
  bundle: true,
  write: false,
  outdir: out,
  platform: "browser",
  format: "iife",
  tsconfig: path.join(repo, "tsconfig.json"),
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env.VITE_UI_PREVIEW": '"true"',
  },
});
const built = (extension) =>
  outputFiles.find((file) => file.path.endsWith(extension)).text;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
    args: ["--enable-webgl", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const mobile of [false, true]) {
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 760 }
          : { width: 960, height: 540 },
        hasTouch: mobile,
        isMobile: mobile,
      });
      const errors = [];
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      page.on("console", (m) => {
        if (m.type() === "error" && !m.text().includes("net::ERR_FAILED"))
          errors.push(m.text());
      });
      await page.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (u.host !== "race.test") return route.abort();
        if (u.pathname === "/")
          return route.fulfill({
            contentType: "text/html",
            body: '<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/player.css"><div class="h-screen w-screen" id="host"></div><script src="/preview.js"></script>',
          });
        if (u.pathname === "/preview.js")
          return route.fulfill({
            contentType: "application/javascript",
            body: built(".js"),
          });
        if (u.pathname === "/player.css")
          return route.fulfill({
            contentType: "text/css",
            body: built(".css"),
          });
        if (u.pathname === "/style.css")
          return route.fulfill({ path: path.join(out, "style.css") });
        const asset = path.join(repo, "public", u.pathname);
        return fs.existsSync(asset)
          ? route.fulfill({ path: asset })
          : route.abort();
      });
      await page.goto("https://race.test");
      page.setDefaultTimeout(10000);
      await page.waitForFunction(() => window.inspect()?.enabled);
      // The controls rest while the lap plays, so bring them back first.
      const wake = async () => {
        if (!(await page.locator("[data-fly-player]").count())) return;
        const awake = page.locator("[data-fly-player][data-awake]");
        for (let i = 0; i < 20; i++) {
          if (!mobile) await page.mouse.move(400 + (moves++ % 2) * 40, 200);
          else if (!(await awake.count())) await page.touchscreen.tap(195, 260);
          await page.waitForTimeout(100);
          if (await awake.count()) return;
        }
      };
      let moves = 0;
      const click = async (label) => {
        const button = page
          .getByRole("button", { name: label, exact: true })
          .filter({ visible: true })
          .first();
        for (let tries = 3; tries; tries--) {
          await wake();
          try {
            await button[mobile ? "tap" : "click"]({ timeout: 4000 });
            return;
          } catch (error) {
            if (tries === 1) throw new Error(label, { cause: error });
          }
        }
      };
      const camera = async (label) => {
        await wake();
        const button = page.locator("[data-camera-button]");
        if ((await button.getAttribute("aria-expanded")) !== "true")
          await button[mobile ? "tap" : "click"]();
        await click(label);
      };
      const close = () => click("Exit fly-through");
      const exportLap = async (name) => {
        await click("Settings");
        await page.waitForTimeout(400);
        await click("Export video");
        await click("720p");
        const button = page.getByRole("button", { name: "Export lap" });
        await button.waitFor();
        const [download] = await Promise.all([
          page.waitForEvent("download", { timeout: 300000 }),
          button.click(),
        ]);
        await download.saveAs(path.join(out, name + ".mp4"));
        await click("Close");
      };
      const inspect = () => page.evaluate(() => window.inspect());
      const expectRest = async () => {
        await page.waitForTimeout(300);
        const frame = await page.evaluate(() => window.rendered());
        await page.waitForTimeout(180);
        assert.equal(
          await page.evaluate(() => window.rendered()),
          frame,
          "paused canvas stays idle"
        );
        return frame;
      };
      const shot = (label) =>
        page.screenshot({
          path: path.join(
            out,
            (mobile ? "phone-" : "desktop-") + label + ".png"
          ),
        });
      await page.evaluate(() => window.mode("hall"));
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        window.fades = [];
        const animate = HTMLCanvasElement.prototype.animate;
        HTMLCanvasElement.prototype.animate = function (frames, options) {
          if (this.getAttribute("aria-hidden") === "true")
            window.fades.push(options.duration);
          return animate.call(this, frames, options);
        };
      });
      // Prime the interior and floor reflection, hidden in the initial roof cutaway.
      await click("Cinematic race");
      // Wait until the opening has actually descended below the roof.
      await page.waitForFunction(() => window.inspect().camera[1] < 8);
      await page.waitForTimeout(500);
      await close();
      await page.waitForTimeout(500);
      const before = await inspect();
      console.log("before", before);
      await shot("initial");
      if (!mobile) await page.evaluate(() => window.measure());
      await click("Cinematic race");
      assert.match(
        await page.locator("[data-camera-button]").getAttribute("aria-label"),
        /^Camera: Director/
      );
      if (mobile)
        await page.waitForFunction(
          () =>
            document
              .querySelector("[data-lapline]")
              ?.getAttribute("aria-valuenow") > 0
        );
      else
        await page.waitForFunction(() => window.readyToPause(), null, {
          timeout: 90000,
        });
      await click("Pause");
      await shot("follow");
      const paused = await inspect();
      assert.equal(paused.enabled, false);
      await expectRest();
      assert.deepEqual((await inspect()).camera, paused.camera);
      if (!mobile && !process.env.SKIP_EXPORT) {
        await page.evaluate(() => window.beginExport());
        await exportLap("lap");
        assert.equal(await page.evaluate(() => window.matches), 5);
        console.log(
          "Matched camera, drones and trail vertices at frames 6, 60, 170, 310 and 498"
        );
      }
      const slider = page.getByRole("slider", { name: "Lap progress" });
      const previous = await slider.getAttribute("aria-valuenow");
      const beforeSeek = await page.evaluate(() => window.rendered());
      await slider.press("Home");
      await page.waitForFunction((n) => window.rendered() > n, beforeSeek);
      await page.waitForFunction(
        () =>
          document
            .querySelector("[data-lapline]")
            ?.getAttribute("aria-valuenow") === "0"
      );
      assert.notEqual(previous, "0");
      await click("Playback speed");
      await page.getByRole("menuitemradio", { name: "2×" }).click();
      await page
        .locator('button[aria-label="Playback speed"]', { hasText: "2×" })
        .waitFor();
      await camera("Free orbit");
      await page.waitForFunction(() => window.inspect().enabled);
      // Allow the 750 ms camera handoff to settle before checking idle rendering.
      await page.waitForTimeout(900);
      await shot("orbit");
      if (!mobile) {
        const idle = await expectRest();
        await page.mouse.move(400, 200);
        await page.mouse.wheel(0, 30);
        await page.waitForFunction((n) => window.rendered() > n, idle);
      }
      if (!mobile && process.env.EXTRA_VIEWS) {
        await page.evaluate(() => window.trackside());
        await shot("trackside");
        await exportLap("trackside");
      }
      await camera("Top view");
      await page.waitForTimeout(850);
      await shot("top");
      if (!mobile && process.env.EXTRA_VIEWS) await exportLap("top");
      await click("Settings");
      await page.getByRole("switch", { name: "Light trails" }).click();
      await click("One");
      await click("Restart");
      await close();
      await page.waitForTimeout(500);
      const after = await inspect();
      console.log("after", after);
      const fades = await page.evaluate(() => window.fades);
      assert.ok(
        fades.filter((ms) => ms === 340).length >= 4,
        "enter/exit transitions"
      );
      assert.ok(fades.includes(220), "race setting transition");
      await page.waitForFunction(
        () => !document.querySelector("canvas[aria-hidden=true]")
      );
      assert.equal(after.enabled, true);
      assert.equal(after.fov, before.fov);
      assert.equal(after.geometry, before.geometry);
      for (const key of ["camera", "target"])
        assert.ok(
          after[key].every((v, i) => Math.abs(v - before[key][i]) < 0.001)
        );
      for (const mode of ["outdoor", "hall", "design"]) {
        await page.evaluate((m) => window.mode(m), mode);
        await click("Cinematic race");
        await page.waitForTimeout(1000);
        await shot(mode);
        await close();
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.evaluate(() => {
        window.fades = [];
      });
      await click("FPV");
      await page.locator("[data-fly-player]").waitFor();
      await click("Pause");
      const idleFpv = await expectRest();
      await slider.press("Home");
      await page.waitForFunction((n) => window.rendered() > n, idleFpv);
      await click("Play");
      await click("Cinematic race");
      await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
      await close();
      await page.waitForFunction(() => window.inspect().enabled);
      assert.deepEqual(await page.evaluate(() => window.fades), []);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.evaluate(() => window.addLine());
      await click("Cinematic race");
      if (mobile) await click("Settings");
      await click("Race Line");
      await page.getByRole("menuitemradio", { name: /Sprint/ }).click();
      await page.getByRole("button", { name: "Play", exact: true }).waitFor();
      await close();
      await page.evaluate(() => window.blockRoute());
      await click("Cinematic race");
      await page
        .getByRole("alert")
        .filter({ hasText: "too close to an obstacle" })
        .waitFor();
      await wake();
      await click("Settings");
      await page.waitForTimeout(400);
      await click("Export video");
      assert.ok(
        await page.getByRole("button", { name: "Export lap" }).isDisabled()
      );
      await shot("blocked");
      await close();
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
