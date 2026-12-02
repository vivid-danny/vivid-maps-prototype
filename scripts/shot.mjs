// Screenshot the prototype out of headless Chrome.
//
// The app renders blank without WebGL — MapLibre throws on context creation and
// the whole React tree unmounts — so Chrome must be launched with SwiftShader.
// Start it once, then run this per shot:
//
//   /Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
//     --headless=new --enable-unsafe-swiftshader --use-angle=swiftshader \
//     --use-gl=angle --hide-scrollbars --remote-debugging-port=9222 about:blank
//
//   node scripts/shot.mjs <url> <out.png> [desktop|mobile] [waitText]
//
// WIDTH overrides the desktop viewport width.
//
// Do not pass --disable-gpu.

const [, , url, out, mode = 'desktop', waitText = 'Listings'] = process.argv;
const metrics = mode === 'mobile'
  ? { width: 375, height: 812, deviceScaleFactor: 2, mobile: true }
  : { width: Number(process.env.WIDTH ?? 1440), height: 960, deviceScaleFactor: 2, mobile: false };

const { webSocketDebuggerUrl } = await (await fetch('http://localhost:9222/json/version')).json();
const ws = new WebSocket(webSocketDebuggerUrl);
await new Promise((res) => ws.addEventListener('open', res, { once: true }));

let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});

function send(method, params = {}, sessionId) {
  const id = ++nextId;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });

await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride', metrics, sessionId);
await send('Page.navigate', { url }, sessionId);

const deadline = Date.now() + 25_000;
let seen = '';
while (Date.now() < deadline) {
  const res = await send('Runtime.evaluate', {
    expression: 'document.body.innerText',
    returnByValue: true,
  }, sessionId);
  seen = res.result?.result?.value ?? '';
  if (seen.includes(waitText)) break;
  await new Promise((r) => setTimeout(r, 400));
}
if (!seen.includes(waitText)) {
  console.error(`never saw ${JSON.stringify(waitText)}. body was:\n${seen.slice(0, 600)}`);
  process.exit(1);
}

// One more beat so MapLibre finishes its first paint.
await new Promise((r) => setTimeout(r, 2500));

// Optional: CLICK="<selector>|<selector>" clicks each in order before shooting.
for (const selector of (process.env.CLICK ?? '').split('|').filter(Boolean)) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const raw = ${JSON.stringify(selector)};
      const m = raw.match(/^(.*)#(\\d+)$/);
      let el;
      if (raw.startsWith('text:')) {
        const want = raw.slice(5);
        el = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === want);
      } else {
        el = m ? document.querySelectorAll(m[1])[Number(m[2])] : document.querySelector(raw);
      }
      if (!el) return 'MISSING';
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.click();
      return 'OK';
    })()`,
    returnByValue: true,
  }, sessionId);
  if (res.result?.result?.value !== 'OK') {
    console.error(`click target not found: ${selector}`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 900));
}

if (process.env.SCROLL) {
  await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.querySelector(${JSON.stringify(process.env.SCROLL)});
      if (el) el.scrollTop = el.scrollHeight;
      return 'OK';
    })()`,
    returnByValue: true,
  }, sessionId);
  await new Promise((r) => setTimeout(r, 600));
}

if (process.env.PROBE) {
  const res = await send('Runtime.evaluate', {
    expression: process.env.PROBE,
    returnByValue: true,
  }, sessionId);
  console.log(`probe: ${JSON.stringify(res.result?.result?.value)}`);
}

const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
const { writeFile } = await import('node:fs/promises');
await writeFile(out, Buffer.from(shot.result.data, 'base64'));
await send('Target.closeTarget', { targetId });
console.log(`wrote ${out}`);
process.exit(0);
