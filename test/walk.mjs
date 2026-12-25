// walks through the demo with its real buttons and takes pictures. npm test
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
const kind = process.argv[2],
  phone = kind === 'phone',
  [w, h] = phone ? [390, 844] : [1470, 755],
  port = phone ? 9471 : 9470;
const out = path.join(os.tmpdir(), 'mib-walk');
fs.mkdirSync(out, { recursive: true });
let faults = 0;
const told = new Set();
const fail = text => {
  if (told.has(text)) return;
  told.add(text);
  faults++;
  console.log('BAD', kind, text);
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const c = spawn(
  process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--hide-scrollbars',
    '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'mib-')),
    '--remote-debugging-port=' + port,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
try {
  let t;
  for (let i = 0; i < 60 && !t; i++) {
    await wait(150);
    try {
      t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page');
    } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const wt = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    wt[d.id]?.(d);
    if (d.method === 'Runtime.exceptionThrown')
      fail(
        'error ' +
          JSON.stringify(d.params.exceptionDetails).slice(0, 500) +
          d.params.exceptionDetails.exception?.description?.slice(0, 300),
      );
  };
  const send = (method, params = {}) =>
    new Promise(r => {
      wt[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.result?.value;
  const shot = async n =>
    fs.writeFileSync(
      `${out}/${kind}-${n}.png`,
      Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'),
    );
  const press = async q => {
    const p = await ev(
      `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(q)})][0];if(!e)return null;e.scrollIntoView?.({block:'nearest'});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return [x,y,e.contains(document.elementFromPoint(x,y))]})()`,
    );
    if (!p || !p[2]) fail('cannot press ' + q);
    if (!p) return;
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', {
        type,
        x: p[0],
        y: p[1],
        button: type === 'mouseMoved' ? 'none' : 'left',
        clickCount: 1,
      });
    await wait(500);
  };
  const type = text => send('Input.insertText', { text });
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: w,
    height: h,
    deviceScaleFactor: 1,
    mobile: phone,
  });
  await send('Page.navigate', { url: new URL('../index.html', import.meta.url).href });
  await wait(2200);
  await shot('1-sea');
  await press('#write');
  await type('Bunu kimseye anlatmadım.\nİşten ayrıldım, her sabah kütüphaneye gidiyorum.');
  await wait(150);
  await shot('2-write');
  await press('#paper .main');
  await wait(600);
  await shot('3-splash');
  await wait(5200);
  await shot('4-sinking');
  await wait(4300);
  await shot('5-deep');
  if (!(await ev(`document.querySelector('#news').classList.contains('on')`)))
    fail('nobody said that the letter is gone');
  await wait(4000);
  await press('#write');
  if (await ev(`document.querySelector('textarea').value`)) fail('the thrown letter came back');
  await type('artık yaşamak istemiyorum');
  await press('#paper .main');
  await shot('6-help');
  await press('#paper .main');
  if (!(await ev(`document.querySelector('textarea')?.value`))) fail('the letter was lost on the help page');
  await press('.close');
  await press('#how');
  await shot('7-how');
  await press('.close');
  await press('#language');
  await wait(300);
  if (await ev(`document.querySelector('#language').getBoundingClientRect().right > innerWidth - 8`))
    fail('the menu runs out of the screen');
  if (!(await ev(`/bottles: \\d+/.test(document.querySelector('#count').textContent)`))) fail('no number of bottles');
  await shot('8-english');
  console.log(kind, faults ? faults + ' faults' : 'all good', out);
} finally {
  c.kill();
}
process.exit(faults ? 1 : 0);
