import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, crc32 } from 'node:zlib';
import { handle, readConfig } from '../lib/handler.js';
import { validateRequest, isValidPng, LIMITS } from '../lib/validate.js';
import { buildEmail } from '../lib/mail.js';

const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
export function makePng(width = 1200, height = 1200, rows = height) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc(rows * (1 + width * 4), 0))), chunk('IEND', Buffer.alloc(0))]);
}
const NOW = Date.parse('2026-12-01T10:00:00.000Z');
const url = (png) => `data:image/png;base64,${png.toString('base64')}`;
const valid = (over = {}) => ({ image: url(makePng()), reason: 'อยากได้ตุ๊กตาหมี', sentAt: new Date(NOW).toISOString(), requestId: '3f2b8c1e-9a4d-4e6f-8b2a-1c5d7e9f0a3b', website: '', ...over });
const LIVE = { EMAIL_MODE: 'live', RESEND_API_KEY: 're_test_dummy', RECIPIENT_EMAIL: 'owner@example.com', SENDER_EMAIL: 'santa@verified.test' };
const quiet = { error() {} };
const post = (body, headers = {}) => new Request('https://site.test/api/send', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://site.test', host: 'site.test', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const resend = (status, body, calls = []) => async (u, init) => { calls.push({ u, init }); return new Response(JSON.stringify(body), { status }); };
const run = (request, env = LIVE, fetchImpl = resend(200, { id: 'abc' })) => handle(request, { env, fetchImpl, now: () => NOW, logger: quiet });

test('PNG: ยอมรับเฉพาะภาพ 1200×1200 ที่สมบูรณ์', () => {
  assert.ok(isValidPng(makePng()));
  assert.ok(!isValidPng(makePng(800, 800)));
  assert.ok(!isValidPng(makePng(1200, 1200, 600)), 'ข้อมูลภาพไม่ครบ');
  assert.ok(!isValidPng(makePng().subarray(0, -20)), 'ไฟล์ถูกตัด');
  assert.ok(!isValidPng(Buffer.concat([makePng(), Buffer.from('extra')])), 'มีข้อมูลต่อท้าย');
  const bad = makePng(); bad[40] ^= 1;
  assert.ok(!isValidPng(bad), 'CRC ผิด');
  assert.ok(!isValidPng(Buffer.from('not a png'.repeat(20))));
});

test('ตรวจข้อมูลนำเข้า', () => {
  assert.ok(validateRequest(valid(), NOW).ok);
  const code = (over) => validateRequest(valid(over), NOW).code;
  assert.equal(code({ reason: '   ' }), 'invalid_reason');
  assert.equal(code({ reason: 'ก'.repeat(1001) }), 'invalid_reason');
  assert.equal(code({ requestId: 'abc' }), 'invalid_request');
  assert.equal(code({ website: 'spam' }), 'invalid_request');
  assert.equal(code({ sentAt: 'yesterday' }), 'invalid_request');
  assert.equal(code({ sentAt: new Date(NOW - LIMITS.maxAgeMs - 1000).toISOString() }), 'clock');
  assert.equal(code({ sentAt: new Date(NOW + LIMITS.maxSkewMs + 1000).toISOString() }), 'clock');
  assert.equal(code({ image: 'data:image/jpeg;base64,AAAA' }), 'invalid_image');
  assert.equal(code({ image: 'data:image/png;base64,@@@@' }), 'invalid_image');
  assert.equal(code({ image: `data:image/png;base64,${'A'.repeat(4_100_000)}` }), 'too_large');
  assert.equal(validateRequest(null, NOW).code, 'invalid_request');
});

test('อีเมล: หัวข้อถูกต้อง แนบภาพ escape HTML และให้ผลเหมือนเดิมเมื่อส่งซ้ำ', () => {
  const data = { reason: '<img src=x onerror=1>\nบรรทัดสอง', sentAt: new Date(NOW).toISOString(), imageBase64: 'AAAA' };
  const mail = buildEmail(data, { from: 'a@verified.test', to: 'b@example.com' });
  assert.equal(mail.subject, 'Santa’s Christmas Wish — A Gift Request');
  assert.deepEqual(mail.attachments, [{ filename: 'christmas-wish.png', content: 'AAAA' }]);
  assert.ok(!mail.html.includes('<img'));
  assert.ok(mail.html.includes('&lt;img'));
  assert.ok(mail.text.includes('17:00:00'), 'เวลาไทย');
  assert.deepEqual(buildEmail(data, { from: 'a@verified.test', to: 'b@example.com' }), mail);
});

test('โหมด: ปิดเป็นค่าเริ่มต้น และ mock ใช้บน production ไม่ได้', () => {
  assert.equal(readConfig({}).mode, 'off');
  assert.equal(readConfig({ EMAIL_MODE: 'mock' }).mode, 'mock');
  assert.equal(readConfig({ EMAIL_MODE: 'mock', VERCEL_ENV: 'production' }).mode, 'off');
  assert.equal(readConfig(LIVE).mode, 'live');
  assert.equal(readConfig({ ...LIVE, SENDER_EMAIL: 'santa@your-verified-domain.example' }).mode, 'off');
  assert.equal(readConfig({ ...LIVE, RESEND_API_KEY: '' }).mode, 'off');
});

test('GET บอกสถานะโดยไม่เปิดเผยค่าลับ', async () => {
  const response = await run(new Request('https://site.test/api/send'));
  assert.deepEqual(await response.json(), { ok: true, mode: 'live' });
});

test('POST สำเร็จ: เรียก Resend พร้อมผู้รับจาก env และ Idempotency-Key', async () => {
  const calls = [];
  const response = await run(post({ ...valid(), to: 'attacker@example.com', subject: 'x' }), LIVE, resend(200, { id: 'abc' }, calls));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, mode: 'live' });
  assert.equal(calls.length, 1);
  const sent = JSON.parse(calls[0].init.body);
  assert.deepEqual(sent.to, ['owner@example.com']);
  assert.equal(sent.subject, 'Santa’s Christmas Wish — A Gift Request');
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'wish/3f2b8c1e-9a4d-4e6f-8b2a-1c5d7e9f0a3b');
});

test('ไม่รายงานว่าสำเร็จเมื่อ Resend ไม่ยืนยัน และไม่เปิดเผยรายละเอียดภายใน', async () => {
  const cases = [
    [resend(200, {}), 502, 'upstream'],
    [resend(500, { name: 'internal', message: 'SECRET-DETAIL' }), 502, 'upstream'],
    [resend(403, { name: 'validation_error', message: 'SECRET-DETAIL owner@example.com' }), 503, 'not_configured'],
    [resend(429, { name: 'rate_limit_exceeded' }), 429, 'busy'],
    [resend(409, { name: 'concurrent_idempotent_requests' }), 409, 'in_progress'],
    [resend(409, { name: 'invalid_idempotent_request' }), 409, 'conflict'],
    [async () => { throw new Error('SECRET-DETAIL'); }, 502, 'upstream'],
  ];
  for (const [impl, status, code] of cases) {
    const response = await run(post(valid()), LIVE, impl);
    const text = await response.text();
    assert.equal(response.status, status);
    assert.deepEqual(JSON.parse(text), { ok: false, code });
  }
});

test('โหมด off และ mock ไม่เรียก Resend', async () => {
  const never = async () => assert.fail('ต้องไม่เรียก Resend');
  const off = await run(post(valid()), {}, never);
  assert.equal(off.status, 503);
  assert.equal((await off.json()).code, 'not_configured');
  const mock = await run(post(valid()), { EMAIL_MODE: 'mock' }, never);
  assert.deepEqual(await mock.json(), { ok: true, mode: 'mock' });
});

test('ปฏิเสธคำขอผิดรูปแบบ', async () => {
  const never = async () => assert.fail('ต้องไม่เรียก Resend');
  assert.equal((await run(post(valid(), { origin: 'https://evil.test' }), LIVE, never)).status, 403);
  assert.equal((await run(post(valid(), { origin: '' }), LIVE, never)).status, 403);
  assert.equal((await run(post(valid(), { 'content-type': 'text/plain' }), LIVE, never)).status, 415);
  assert.equal((await run(post('{broken'), LIVE, never)).status, 400);
  assert.equal((await run(post('x'.repeat(LIMITS.bodyBytes + 1)), LIVE, never)).status, 413);
  assert.equal((await run(new Request('https://site.test/api/send', { method: 'DELETE' }), LIVE, never)).status, 405);
});
