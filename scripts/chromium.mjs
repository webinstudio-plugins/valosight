// A minimal Chromium test client, using a private debugging pipe. No install,
// listening browser port, user profile, external services or GPU needed.
import fs from "node:fs";
import process from "node:process";
import { Buffer } from "node:buffer";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { StringDecoder } from "node:string_decoder";

export const root = fileURLToPath(new URL("../",import.meta.url));
const local = path.join(root,".local");
const env = { ...process.env, CUDA_VISIBLE_DEVICES:"" };
const options = { cwd:root, windowsHide:true, env };

function executable() {
  const choices = [
    process.env["CHROME_PATH"],
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    path.join(process.env["LOCALAPPDATA"]||"","Google/Chrome/Application/chrome.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome","/usr/bin/google-chrome-stable",
  ];
  const browser = choices.find(p=>p && fs.existsSync(p));
  if (!browser) throw new Error("Install a Chromium browser or set CHROME_PATH to its executable.");
  return browser;
}

export async function server() {
  const node = spawn(process.execPath,["server.js"],{ ...options, env:{ ...env,PORT:"0" } });
  const [out] = await once(node.stdout,"data",{signal:AbortSignal.timeout(10000)});
  const url = out.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  if (!url) { node.kill(); throw new Error("Could not start local preview."); }
  return {url,close:()=>node.kill()};
}

export async function chromium() {
  const app = executable();
  fs.mkdirSync(local,{recursive:true});
  const user = fs.mkdtempSync(path.join(local,"chromium-"));
  const flags = [
    "--headless=new","--remote-debugging-pipe","--disable-gpu","--disable-gpu-compositing",
    "--disable-accelerated-2d-canvas","--disable-webgl","--disable-software-rasterizer",
    "--disable-accelerated-video-decode","--disable-background-networking","--disable-sync",
    "--disable-component-update","--disable-default-apps","--disable-extensions","--disable-breakpad",
    "--no-first-run","--no-default-browser-check","--disable-features=Translate,MediaRouter,OptimizationHints",
    "--metrics-recording-only","--hide-scrollbars","--disable-lcd-text","--font-render-hinting=none",
    "--lang=en-US",`--user-data-dir=${user}`,"about:blank",
  ];
  const child=spawn(app,flags,{ ...options,stdio:["ignore","ignore","pipe","pipe","pipe"] });
  const pending=new Map(),errors=[],requests=[],logs=[];
  /** @type {Array<{receivedBytes:number}>} */
  const downloads=[];
  let id=0, sessionId, closed=false;
  const decoder = new StringDecoder("utf8");
  const onPacket = packet => {
    const cb=pending.get(packet.id);
    if (cb) {
      pending.delete(packet.id);
      clearTimeout(cb.timer);
      if (packet.error) cb.reject(new Error(`${cb.method} · ${packet.error.message}`));
      else cb.resolve(packet.result);
      return;
    }
    const {method,params:p} = packet;
    if (method==="Runtime.exceptionThrown") errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (method==="Runtime.consoleAPICalled" && ["error","assert"].includes(p.type)) errors.push(p.args.map(a=>a.value || a.description).join(" "));
    if (method==="Log.entryAdded" && p.entry["level"]==="error") errors.push(p.entry.text);
    if (method==="Network.requestWillBeSent") requests.push(p.request.url);
    if (method==="Browser.downloadProgress" && p.state==="completed") downloads.push(p);
  };
  let partial="";
  /** @type {import("node:stream").Writable} */
  const pipeIn=child.stdio[3];
  /** @type {import("node:stream").Readable} */
  const pipeOut=child.stdio[4];
  if (!pipeIn || !pipeOut) throw new Error("Chromium debugging pipes unavailable.");
  pipeOut.on("data",chunk=>{
    const parts=(partial+decoder.write(chunk)).split("\0");
    partial=parts.pop();
    for (const part of parts) if (part) onPacket(JSON.parse(part));
  });
  child.stderr.on("data",chunk=>logs.push(chunk.toString().slice(0,500)));
  function rejectPending(error) {
    for (const cb of pending.values()) { clearTimeout(cb.timer); cb.reject(error); }
    pending.clear();
  }
  child.on("error",rejectPending);
  pipeIn.on("error",rejectPending);
  pipeOut.on("error",rejectPending);
  child.on("exit",()=>{ closed=true; rejectPending(new Error("Chromium exited. "+logs.slice(-2).join(""))); });
  function send(method,params={},session) {
    return new Promise((resolve,reject)=>{
      const n=++id;
      const timer=setTimeout(()=>{ pending.delete(n); reject(new Error("Chrome timed out on "+method)); },15000);
      pending.set(n,{method,timer,resolve,reject});
      pipeIn.write(JSON.stringify({id:n,method,params,sessionId:session===undefined?sessionId:session||undefined})+"\0");
    });
  }
  async function close() {
    if (!closed) {
      const exit=once(child,"exit");
      try { await send("Browser.close",{},null); } catch { child.kill(); }
      if (!closed) await Promise.race([exit,delay(2000,undefined,{ref:false})]);
      if (!closed) child.kill();
    }
    if (path.dirname(path.resolve(user))===path.resolve(local) && path.basename(user).startsWith("chromium-")) {
      fs.rmSync(user,{recursive:true,force:true,maxRetries:10,retryDelay:120});
    }
  }
  async function evaluate(expression) {
    const result=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function wait(expression, timeout=7000) {
    const start=Date.now();
    while (Date.now()-start<timeout) {
      if (await evaluate(expression)) return;
      await delay(40);
    }
    throw new Error(`Condition timed out: ${expression} · ${errors.join(" ")}`);
  }
  const resize = (width,height) => send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
  const settle = () => evaluate("document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))");
  async function goto(url) {
    await send("Page.navigate",{url});
    await wait(`location.href===${JSON.stringify(url)} && document.readyState==="complete" && !!document.querySelector(".toolbar")`);
    await settle();
  }
  async function reload() {
    // The previous document can still satisfy a selector immediately after
    // Page.reload. Wait for a different top-level loader before touching DOM.
    const loader = async () => {
      /** @type {{frameTree:{frame:{loaderId:string}}}} */
      const result = await send("Page.getFrameTree");
      const id = result.frameTree.frame.loaderId;
      if (!id) throw new Error("No top-level document loader was found.");
      return id;
    };
    const previous = await loader();
    await send("Page.reload",{loaderId:previous});
    const started=Date.now();
    while (await loader() === previous) {
      if (Date.now()-started>7000) throw new Error("Chromium did not replace the previous document.");
      await delay(20);
    }
    await wait("document.readyState==='complete' && !!document.querySelector('.toolbar')");
    await settle();
  }
  async function click(selector) {
    const pt=await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;
      const b=el.getBoundingClientRect();if(b.top<0||b.bottom>innerHeight)el.scrollIntoView({block:"center"});
      const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    if (!pt) throw new Error("Selector not found: "+selector);
    await send("Input.dispatchMouseEvent",{type:"mouseMoved",...pt});
    await send("Input.dispatchMouseEvent",{type:"mousePressed",...pt,button:"left",clickCount:1});
    await send("Input.dispatchMouseEvent",{type:"mouseReleased",...pt,button:"left",clickCount:1});
  }
  async function screenshot(file) {
    await settle();
    const png=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(file,Buffer.from(png.data,"base64"));
  }
  async function attach() {
    const version=(await send("Browser.getVersion")).product;
    const {targetId}=await send("Target.createTarget",{url:"about:blank"});
    sessionId=(await send("Target.attachToTarget",{targetId,flatten:true})).sessionId;
    if (!sessionId) throw new Error("Could not attach to the test tab.");
    for (const domain of ["Runtime","Page","Log","Network"]) await send(domain+".enable");
    await resize(1440,900);
    return {send,evaluate,wait,goto,reload,click,resize,screenshot,settle,errors,requests,downloads,close,version,user};
  }
  try { return await attach(); } catch (e) { await close(); throw e; }
}
