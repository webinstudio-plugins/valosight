// Recreate the four README images through the same public controls as a coach.
// The browser starts with an empty profile. No imported feed enters a capture.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium, root, server } from "./chromium.mjs";

const assets = path.join(root,"assets");
fs.mkdirSync(assets,{ recursive:true });
const preview = await server();
let browser;
try {
  browser = await chromium();
  const { goto, click, evaluate, wait, send, screenshot, resize } = browser;
  async function input(selector,value,event="change") {
    await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});
      el.value=${JSON.stringify(value)};
      el.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}))})()`);
  }
  async function capture(filename,width=1440,height=900) {
    await send("Input.dispatchMouseEvent",{type:"mouseMoved",x:5,y:5});
    await evaluate("window.scrollTo(0,0)");
    await wait("!document.querySelector('#notice.show')");
    assert.equal(await evaluate("document.querySelector('.source').textContent.trim()"),"Synthetic VCT Calibration Pack");
    assert.equal(await evaluate("document.documentElement.scrollWidth"),width);
    const file=path.join(assets,filename);
    await screenshot(file);
    const png=fs.readFileSync(file);
    assert.equal(png.readUInt32BE(16),width);
    assert.equal(png.readUInt32BE(20),height);
    console.log(`${filename}  ${width}×${height}  ${png.length} bytes`);
  }

  await goto(preview.url+"/");
  await wait("document.querySelector('.inspector').textContent.includes('44/62')");
  await capture("01_utility_heatmap.png");
  await click("nav [data-view=sniper]");
  await wait("document.querySelectorAll('.sightline').length===4");
  await capture("02_operator_profiler.png");

  await click("nav [data-view=utility]");
  await input("#round-picker","8");
  await click(".layers [data-layer=lines]");
  await click(".layers [data-layer=counters]");
  await click('[data-speed="2"]');
  await input("#scrub","34","input");
  await click('[data-action="play"]');
  await wait("document.querySelector('#replay-status').textContent.includes('Playing') && document.querySelectorAll('.counter').length===3");
  await capture("03_animated_replay_antistrat.png");
  await click('[data-action="play"]');

  await click('.head-actions [data-view=brief]');
  await input('[data-select="team"]',"100t-grid-sample");
  await wait("document.querySelector('#sheet').textContent.includes('100 Thieves')");
  await capture("04_grid_import_match_brief.png");

  // Keep both existing v1 asset links useful without showing stale provenance.
  fs.copyFileSync(path.join(assets,"04_grid_import_match_brief.png"),path.join(assets,"03_grid_match_brief.png"));
  await input('[data-select="team"]',"sentinels-vct");
  await resize(390,844);
  await click("nav [data-view=utility]");
  await capture("04_mobile_utility.png",390,844);
  assert.deepEqual(browser.errors,[]);
} finally {
  await browser?.close();
  preview.close();
}
