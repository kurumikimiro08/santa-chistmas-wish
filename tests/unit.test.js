import test from 'node:test';
import assert from 'node:assert/strict';
import { floodFill } from '../public/js/paint/floodfill.js';
import { createHistory } from '../public/js/paint/history.js';
import { createSaver } from '../public/js/storage.js';
import { pickAttempt, sendWish } from '../public/js/email.js';

const blank = (w, h) => new Uint8ClampedArray(w * h * 4).fill(255);
const set = (d, w, x, y, [r, g, b]) => d.set([r, g, b, 255], (y * w + x) * 4);
const get = (d, w, x, y) => [...d.slice((y * w + x) * 4, (y * w + x) * 4 + 3)];

test('flood fill เติมเฉพาะพื้นที่ปิด', () => {
  const w = 20, d = blank(w, 20);
  for (let i = 5; i <= 14; i++) for (const [x, y] of [[i, 5], [i, 14], [5, i], [14, i]]) set(d, w, x, y, [0, 0, 0]);
  const rect = floodFill(d, w, 20, 10, 10, [200, 0, 0]);
  assert.deepEqual(get(d, w, 6, 6), [200, 0, 0]);
  assert.deepEqual(get(d, w, 13, 13), [200, 0, 0]);
  assert.deepEqual(get(d, w, 5, 10), [0, 0, 0], 'เส้นขอบต้องไม่เปลี่ยน');
  assert.deepEqual(get(d, w, 2, 2), [255, 255, 255], 'สีต้องไม่รั่วออกนอกกรอบ');
  assert.ok(rect.x >= 4 && rect.x + rect.w <= 16);
});

test('flood fill: ขอบภาพ จุดนอกภาพ และสีเดิม', () => {
  const d = blank(10, 10);
  assert.equal(floodFill(d, 10, 10, -1, 0, [0, 0, 0]), null);
  assert.equal(floodFill(d, 10, 10, 10, 0, [0, 0, 0]), null);
  assert.equal(floodFill(d, 10, 10, 0, 0, [255, 255, 255]), null);
  assert.deepEqual(floodFill(d, 10, 10, 9, 9, [1, 2, 3]), { x: 0, y: 0, w: 10, h: 10 });
  assert.ok(Array.from({ length: 100 }, (_, i) => d[i * 4] === 1).every(Boolean));
});

test('flood fill ภาพเต็ม 1200×1200 ไม่ทำให้ stack ล้น', () => {
  const d = blank(1200, 1200);
  const started = performance.now();
  floodFill(d, 1200, 1200, 600, 600, [10, 20, 30]);
  assert.equal(d[d.length - 4], 10);
  assert.ok(performance.now() - started < 3000);
});

test('history จำกัดจำนวนขั้นและหน่วยความจำ และล้าง redo เมื่อวาดใหม่', () => {
  const entry = (id, bytes = 4) => ({ id, before: { data: new Uint8Array(bytes) }, after: { data: new Uint8Array(bytes) } });
  const h = createHistory({ maxSteps: 3, maxBytes: 1000 });
  for (let i = 1; i <= 5; i++) h.push(entry(i));
  assert.equal(h.length, 3);
  assert.equal(h.undo().id, 5);
  assert.equal(h.redo().id, 5);
  h.undo(); h.push(entry(6));
  assert.equal(h.canRedo, false);
  h.push(entry(7, 450)); h.push(entry(8, 450));
  assert.ok(h.bytes <= 1000);
});

test('saver รวมการแก้ถี่ ๆ และแจ้งเมื่อบันทึกไม่สำเร็จ แล้วลองใหม่ได้', async () => {
  let writes = 0, broken = false;
  const states = [];
  const saver = createSaver(async () => { if (broken) throw new Error('quota'); writes++; }, { delay: 10, onState: (s) => states.push(s) });
  for (let i = 0; i < 20; i++) saver.schedule();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(writes, 1);
  broken = true; saver.schedule(); await saver.flush();
  assert.equal(states.at(-1), 'error');
  broken = false; await saver.flush();
  assert.equal(writes, 2);
  await saver.stop(); saver.schedule(); await saver.flush();
  assert.equal(writes, 2);
});

test('ส่งซ้ำเนื้อหาเดิมใช้รหัสเดิม เนื้อหาใหม่ใช้รหัสใหม่', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  const a = pickAttempt(null, 'h1', now);
  assert.equal(pickAttempt(a, 'h1', now + 60_000), a);
  assert.notEqual(pickAttempt(a, 'h2', now + 60_000).requestId, a.requestId);
  assert.notEqual(pickAttempt(a, 'h1', now + 23.5 * 3_600_000).requestId, a.requestId);
});

test('frontend ถือว่าสำเร็จเฉพาะเมื่อ backend ยืนยัน', async () => {
  const reply = (status, body) => async () => new Response(body, { status });
  assert.deepEqual(await sendWish({}, { fetchImpl: reply(200, '{"ok":true,"mode":"live"}') }), { ok: true, mode: 'live' });
  assert.equal((await sendWish({}, { fetchImpl: reply(200, '<html>') })).ok, false);
  assert.equal((await sendWish({}, { fetchImpl: reply(200, '{"ok":true}') })).ok, false);
  assert.equal((await sendWish({}, { fetchImpl: reply(429, 'Too Many Requests') })).code, 'busy');
  assert.equal((await sendWish({}, { fetchImpl: async () => { throw new TypeError('net'); } })).ok, false);
});

test('saver ยังบันทึกเป็นระยะ แม้มีการแก้ต่อเนื่องไม่หยุด', async () => {
  let writes = 0;
  const saver = createSaver(async () => { writes++; }, { delay: 60, maxWait: 120 });
  for (let i = 0; i < 20; i++) { saver.schedule(); await new Promise((r) => setTimeout(r, 20)); }
  assert.ok(writes >= 2);
  await saver.stop();
});
