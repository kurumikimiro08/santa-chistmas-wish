// ทดสอบเส้นทางจริงในเบราว์เซอร์ (ต้องมี Playwright และ Chromium)  ใช้: npm run test:e2e
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer } from '../scripts/dev-server.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = new URL('../test-results/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const server = await startServer({ port: 4173, env: { EMAIL_MODE: 'mock' } });
const offServer = await startServer({ port: 4174, env: { EMAIL_MODE: 'off' } });
const browser = await chromium.launch();
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', `${name}: ${e.message.split('\n')[0]}`]); }
};

const VIEWPORTS = {
  'phone-small': { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'phone-large': { viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'phone-landscape': { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'tablet-landscape': { viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

const px = (page, x, y) => page.evaluate(([x, y]) => [...document.querySelector('#art').getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3)], [x, y]);
/** ลากบนกระดาษด้วยพิกัดของภาพ 1200×1200 */
async function drag(page, points) {
  const box = await page.locator('#art').boundingBox();
  const at = ([x, y]) => [box.x + (x / 1200) * box.width, box.y + (y / 1200) * box.height];
  await page.mouse.move(...at(points[0]));
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 8 });
  await page.mouse.up();
}
const centerCanvas = (page) => page.evaluate(() => document.querySelector('.board').scrollIntoView({ block: 'center', behavior: 'instant' }));
const overflow = (page) => page.evaluate(() => {
  const wide = [...document.querySelectorAll('.studio *, .reading *, .sound *')].filter((el) => { if (el.closest('.trap')) return false; const r = el.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); });
  return { scroll: document.documentElement.scrollWidth - innerWidth, elements: wide.slice(0, 4).map((e) => `${e.tagName}.${e.className}`) };
});

async function openLetter(page, name) {
  await page.waitForSelector('#envelope.is-waiting', { timeout: 20000 });
  await page.waitForTimeout(1500);
  if (name) await page.screenshot({ path: `${SHOTS}${name}-2-home.png` });
  await page.click('[data-action="lift"]', { force: true });
  await page.waitForSelector('[data-action="open"]:not([hidden])');
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#envelope.is-open').count(), 0, 'ซองต้องยังไม่เปิด');
  if (name) await page.screenshot({ path: `${SHOTS}${name}-3-lifted.png` });
  await page.click('[data-action="open"]', { force: true });
  await page.waitForTimeout(2700);
  if (name) await page.screenshot({ path: `${SHOTS}${name}-4-opening.png` });
  await page.waitForSelector('#reading:not([hidden])', { timeout: 10000 });
  await page.waitForTimeout(4500);
}

for (const [name, options] of Object.entries(VIEWPORTS)) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });

  await step(`${name}: loading → ซอง → ตรา → จดหมาย`, async () => {
    await page.goto('http://localhost:4173/');
    await page.waitForTimeout(2300);
    await page.screenshot({ path: `${SHOTS}${name}-1-loading.png` });
    await openLetter(page, name);
    assert.match(await page.locator('.letter').innerText(), /ถึงคุณแฟน[\s\S]*ซานต้าคุง/);
    await page.screenshot({ path: `${SHOTS}${name}-5-letter.png` });
    assert.deepEqual(await overflow(page), { scroll: 0, elements: [] });
  });

  await step(`${name}: เลื่อนไปหน้าวาดภาพ ไม่ล้นจอ ปุ่มใหญ่พอ`, async () => {
    await page.evaluate(() => document.querySelector('#studio').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}${name}-6-paint.png` });
    assert.deepEqual(await overflow(page), { scroll: 0, elements: [] });
    const small = await page.evaluate(() => [...document.querySelectorAll('.tool, .swatch')].filter((e) => { const r = e.getBoundingClientRect(); return r.width < 28 || r.height < 28; }).length);
    assert.equal(small, 0);
    assert.equal(await page.evaluate(() => document.querySelector('.window').style.getPropertyValue('--enter')), '');
  });

  await step(`${name}: วาด เทสี ยางลบ undo redo และพิกัดตรง`, async () => {
    await centerCanvas(page);
    await drag(page, [[300, 300], [900, 300], [900, 900], [300, 900], [300, 296]]);
    assert.notDeepEqual(await px(page, 600, 300), [255, 255, 255], 'ดินสอต้องลงตรงพิกัด');
    await page.click('[data-tool="bucket"]');
    await page.click('[aria-label="สีแดง"]');
    await centerCanvas(page);
    const box = await page.locator('#art').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => document.querySelector('#art').getContext('2d').getImageData(600, 600, 1, 1).data[1] < 100);
    assert.deepEqual(await px(page, 600, 600), [201, 54, 79]);
    assert.deepEqual(await px(page, 100, 100), [255, 255, 255], 'สีไม่รั่ว');
    await page.click('#undo');
    assert.deepEqual(await px(page, 600, 600), [255, 255, 255]);
    await page.click('#redo');
    assert.deepEqual(await px(page, 600, 600), [201, 54, 79]);
    await page.click('[data-tool="brush"]');
    await page.click('[aria-label="สีน้ำเงิน"]');
    await centerCanvas(page);
    await drag(page, [[150, 1050], [600, 1120], [1050, 1050]]);
    assert.notDeepEqual(await px(page, 375, 1085), [255, 255, 255], 'พู่กันต้องวาดได้');
    await page.click('[data-tool="eraser"]');
    await centerCanvas(page);
    await drag(page, [[600, 450], [600, 750]]);
    assert.deepEqual(await px(page, 600, 600), [255, 255, 255], 'ยางลบ');
    await page.screenshot({ path: `${SHOTS}${name}-7-drawn.png` });
  });

  await step(`${name}: บันทึกอัตโนมัติ และโหลดกลับหลังรีเฟรช`, async () => {
    await page.fill('#reason', 'อยากได้ของขวัญชิ้นนี้มาก\nเพราะจะได้นึกถึงกันทุกวัน');
    await page.waitForFunction(() => document.querySelector('#save-state').dataset.state === 'saved', null, { timeout: 8000 });
    const before = await page.evaluate(() => document.querySelector('#art').toDataURL());
    await page.reload();
    await openLetter(page);
    assert.equal(await page.inputValue('#reason'), 'อยากได้ของขวัญชิ้นนี้มาก\nเพราะจะได้นึกถึงกันทุกวัน');
    assert.equal(await page.evaluate(() => document.querySelector('#art').toDataURL()), before);
  });

  await step(`${name}: ยืนยัน → ส่ง (mock) → กล่องของขวัญ พร้อมป้ายโหมดทดสอบ`, async () => {
    await page.evaluate(() => document.querySelector('#send').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.screenshot({ path: `${SHOTS}${name}-8-wish.png` });
    let posts = 0;
    page.on('request', (r) => { if (r.method() === 'POST') posts++; });
    await page.click('#send');
    await page.waitForSelector('#confirm[open]');
    await page.screenshot({ path: `${SHOTS}${name}-9-confirm.png` });
    await page.click('[data-action="cancel"]');
    assert.equal(posts, 0);
    await page.click('#send');
    await page.waitForSelector('#confirm[open]');
    // กดยืนยันรัว ๆ ต้องส่งครั้งเดียว
    await page.evaluate(() => { const b = document.querySelector('[data-action="confirm"]'); b.click(); b.click(); b.click(); });
    await page.waitForSelector('#reveal:not([hidden])', { timeout: 15000 });
    assert.equal(posts, 1);
    assert.ok(await page.locator('.reveal__test').isVisible());
    await page.waitForTimeout(1900);
    await page.screenshot({ path: `${SHOTS}${name}-10-box.png` });
    await page.waitForTimeout(5300);
    await page.screenshot({ path: `${SHOTS}${name}-11-open.png` });
    assert.equal(await page.locator('#reveal button, #reveal a').count(), 0);
  });

  await step(`${name}: ไม่มี error หรือ warning ในคอนโซล`, async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------- กรณีผิดพลาด ----------
const fresh = async (options = {}, port = 4173) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  return { context, page, go: () => page.goto(`http://localhost:${port}/`) };
};
const toStudio = async (page) => {
  await openLetter(page);
  await page.evaluate(() => document.querySelector('#studio').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(400);
};
const fillWork = async (page) => {
  await centerCanvas(page);
  await drag(page, [[200, 200], [800, 800]]);
  await page.fill('#reason', 'เหตุผลทดสอบ');
};
const confirmSend = async (page) => { await page.click('#send'); await page.waitForSelector('#confirm[open]'); await page.click('[data-action="confirm"]'); };

await step('โหมด off: แจ้งสถานะ ไม่แสดงกล่องของขวัญ และยังแก้ไขต่อได้', async () => {
  const { context, page, go } = await fresh({}, 4174);
  await go(); await toStudio(page);
  assert.ok(await page.locator('#mail-status').isVisible());
  await fillWork(page); await confirmSend(page);
  await page.waitForFunction(() => document.querySelector('#send-error').textContent.includes('ยังไม่เปิดใช้งาน'));
  assert.ok(await page.locator('#reveal').isHidden());
  assert.ok(await page.locator('#send').isEnabled());
  await context.close();
});

await step('เซิร์ฟเวอร์ผิดพลาดแล้วลองใหม่: ใช้ requestId และ sentAt เดิม แม้รีเฟรช', async () => {
  const { context, page, go } = await fresh();
  const bodies = [];
  await page.route('**/api/send', (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    bodies.push(route.request().postDataJSON());
    return route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"code":"upstream"}' });
  });
  await go(); await toStudio(page); await fillWork(page); await confirmSend(page);
  await page.waitForFunction(() => document.querySelector('#send-error').textContent.length > 0);
  assert.ok(await page.locator('#reveal').isHidden());
  await page.waitForTimeout(1200);
  await page.reload(); await toStudio(page); await confirmSend(page);
  await page.waitForFunction(() => document.querySelector('#send-error').textContent.length > 0);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].requestId, bodies[1].requestId);
  assert.equal(bodies[0].sentAt, bodies[1].sentAt);
  assert.equal(bodies[0].image, bodies[1].image);
  await context.close();
});

await step('ส่งจริงสำเร็จ (จำลองคำตอบ live): ล้างงาน เข้าใหม่ได้กระดาษเปล่า', async () => {
  const { context, page, go } = await fresh();
  await page.route('**/api/send', (route) => route.request().method() === 'POST' ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"mode":"live"}' }) : route.continue());
  await go(); await toStudio(page); await fillWork(page); await confirmSend(page);
  await page.waitForSelector('#reveal:not([hidden])');
  assert.ok(await page.locator('.reveal__test').isHidden());
  await page.waitForTimeout(1500);
  await page.reload(); await toStudio(page);
  assert.equal(await page.inputValue('#reason'), '');
  assert.deepEqual(await px(page, 500, 500), [255, 255, 255]);
  await context.close();
});

await step('ตรวจก่อนส่ง: กระดาษเปล่าหรือไม่มีเหตุผล ไม่เปิดกล่องยืนยัน', async () => {
  const { context, page, go } = await fresh();
  await go(); await toStudio(page);
  await page.click('#send');
  assert.match(await page.textContent('#send-error'), /ยังไม่มีภาพวาด/);
  await centerCanvas(page); await drag(page, [[100, 100], [300, 300]]);
  await page.click('#send');
  await page.waitForFunction(() => document.querySelector('#send-error').textContent.includes('เหตุผล'));
  assert.equal(await page.locator('#confirm[open]').count(), 0);
  await context.close();
});

await step('IndexedDB ใช้ไม่ได้: เว็บยังใช้งานได้และแจ้งผู้ใช้', async () => {
  const { context, page, go } = await fresh();
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await go(); await toStudio(page);
  assert.match(await page.textContent('#save-state'), /บันทึกอัตโนมัติไม่ได้/);
  await fillWork(page);
  assert.notDeepEqual(await px(page, 500, 500), [255, 255, 255]);
  await context.close();
});

await step('localStorage ใช้ไม่ได้และ Web Worker ใช้ไม่ได้: ยังเทสีได้', async () => {
  const { context, page, go } = await fresh();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });
    window.Worker = class { constructor() { throw new Error('no worker'); } };
  });
  await go(); await toStudio(page);
  await page.click('[data-tool="bucket"]'); await centerCanvas(page);
  await page.locator('#art').click({ position: { x: 50, y: 50 } });
  await page.waitForFunction(() => document.querySelector('#art').getContext('2d').getImageData(600, 600, 1, 1).data[0] === 23);
  await context.close();
});

await step('โมดูลหลักโหลดไม่ได้: หน้า Loading มีปุ่มโหลดใหม่', async () => {
  const { context, page, go } = await fresh();
  await page.route('**/js/main.js', (route) => route.abort());
  await go();
  await page.waitForSelector('.loading__fallback:not([hidden])', { timeout: 16000 });
  await context.close();
});

await step('ทรัพยากรค้าง: มีปุ่มเข้าสู่เว็บไซต์เลย', async () => {
  const { context, page, go } = await fresh();
  await page.route('**/*.woff2', () => {});
  await page.goto('http://localhost:4173/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-action="continue"]:visible', { timeout: 20000 }).then((b) => b.click()).catch(async () => {
    // เบราว์เซอร์อาจยกเลิกคำขอฟอนต์เองและเข้าฉากต่อไปได้
    assert.ok(await page.locator('#loading').isHidden());
  });
  await page.waitForSelector('#envelope.is-waiting');
  await context.close();
});

await step('เสียง: เริ่มหลังผู้ใช้แตะ ปิดเพลงแยกจากเสียงประกอบ และจำค่าไว้', async () => {
  const { context, page, go } = await fresh();
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.__audio = { created: 0, oscillators: 0 };
    window.AudioContext = class extends Real { constructor() { super(); window.__audio.created++; } createOscillator() { window.__audio.oscillators++; return super.createOscillator(); } };
  });
  await go(); await page.waitForSelector('#envelope.is-waiting', { timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__audio.created), 0);
  await page.click('.sound__toggle'); await page.waitForTimeout(1000);
  assert.ok(await page.evaluate(() => window.__audio.oscillators > 0));
  await page.uncheck('#music-on');
  const count = await page.evaluate(() => window.__audio.oscillators);
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => window.__audio.oscillators), count, 'ปิดเพลงแล้วต้องไม่สร้างโน้ตใหม่');
  assert.ok(await page.isChecked('#sfx-on'));
  await page.locator('#music-volume').fill('55');
  await page.reload(); await page.waitForSelector('#envelope.is-waiting', { timeout: 20000 });
  await page.click('.sound__toggle');
  assert.equal(await page.isChecked('#music-on'), false);
  assert.equal(await page.inputValue('#music-volume'), '55');
  await context.close();
});

await step('คีย์บอร์ดและ reduced motion: เปิดจดหมายและใช้ปุ่มลัดได้', async () => {
  const { context, page, go } = await fresh({ reducedMotion: 'reduce' });
  await go(); await page.waitForSelector('#envelope.is-waiting', { timeout: 20000 });
  await page.focus('[data-action="lift"]'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-action="open"]:not([hidden])');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#reading:not([hidden])');
  await page.evaluate(() => document.querySelector('#studio').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(300);
  await centerCanvas(page); await drag(page, [[200, 200], [800, 800]]);
  await page.keyboard.press('Control+z');
  assert.deepEqual(await px(page, 500, 500), [255, 255, 255]);
  await page.keyboard.press('Control+y');
  assert.notDeepEqual(await px(page, 500, 500), [255, 255, 255]);
  await page.keyboard.press('e');
  assert.equal(await page.getAttribute('[data-tool="eraser"]', 'aria-pressed'), 'true');
  await context.close();
});

await step('สัมผัส: ลากนิ้วบนกระดาษวาดได้โดยหน้าไม่เลื่อน', async () => {
  const { context, page, go } = await fresh(VIEWPORTS['phone-large']);
  await go(); await toStudio(page); await centerCanvas(page);
  const box = await page.locator('#art').boundingBox();
  const cdp = await context.newCDPSession(page);
  const y0 = await page.evaluate(() => scrollY);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', box.x + box.width * .5, box.y + box.height * .2);
  for (let i = 1; i <= 12; i++) await touch('touchMove', box.x + box.width * .5, box.y + box.height * (.2 + i * .05));
  await touch('touchEnd');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => scrollY), y0);
  assert.notDeepEqual(await px(page, 600, 600), [255, 255, 255]);
  await context.close();
});

await step('รีเฟรชทันทีหลังวาด และวาดต่อเนื่อง: งานไม่หาย', async () => {
  const { context, page, go } = await fresh();
  await go(); await toStudio(page); await centerCanvas(page);
  await drag(page, [[200, 200], [800, 800]]);
  await page.reload(); await toStudio(page);
  assert.notDeepEqual(await px(page, 500, 500), [255, 255, 255]);
  await context.close();
});

await step('ระหว่างส่ง: Ctrl+Z ต้องไม่เปลี่ยนภาพ', async () => {
  const { context, page, go } = await fresh();
  await page.route('**/api/send', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await new Promise((r) => setTimeout(r, 2000));
    return route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"code":"upstream"}' });
  });
  await go(); await toStudio(page); await fillWork(page); await confirmSend(page);
  await page.keyboard.press('Control+z');
  assert.notDeepEqual(await px(page, 500, 500), [255, 255, 255]);
  await context.close();
});

await step('ฐานข้อมูลค้างตอนเขียน: การส่งต้องไม่ติดค้าง', async () => {
  const { context, page, go } = await fresh();
  await go(); await toStudio(page); await fillWork(page);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { IDBDatabase.prototype.transaction = () => ({ objectStore: () => ({ put: () => ({}), get: () => ({}), clear: () => ({}) }) }); });
  await confirmSend(page);
  await page.waitForSelector('#reveal:not([hidden])', { timeout: 25000 });
  await context.close();
});

await browser.close();
server.close(); offServer.close();
for (const [state, name] of results) console.log(state, name);
const failed = results.filter(([s]) => s === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
