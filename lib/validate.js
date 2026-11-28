import { crc32, inflateSync } from 'node:zlib';

export const LIMITS = Object.freeze({
  bodyBytes: 4_300_000,
  pngBytes: 3_000_000,
  reasonChars: 1000,
  side: 1200,
  maxAgeMs: 24 * 60 * 60 * 1000,
  maxSkewMs: 10 * 60 * 1000,
});

const PNG_PREFIX = 'data:image/png;base64,';
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** ตรวจโครงสร้าง PNG ทั้งไฟล์: ลำดับ chunk, CRC, ขนาดภาพ และข้อมูลภาพที่คลายได้ครบ */
export function isValidPng(buf) {
  if (buf.length < 57 || !buf.subarray(0, 8).equals(SIGNATURE)) return false;
  let offset = 8;
  let header = null;
  const data = [];
  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > buf.length) return false;
    const type = buf.toString('latin1', offset + 4, offset + 8);
    if (crc32(buf.subarray(offset + 4, end - 4)) !== buf.readUInt32BE(end - 4)) return false;
    const body = buf.subarray(offset + 8, end - 4);
    if (!header) {
      if (type !== 'IHDR' || length !== 13) return false;
      header = {
        width: body.readUInt32BE(0), height: body.readUInt32BE(4),
        depth: body[8], color: body[9], interlace: body[12],
      };
      const { width, height, depth, color, interlace } = header;
      if (width !== LIMITS.side || height !== LIMITS.side) return false;
      if (depth !== 8 || (color !== 2 && color !== 6) || interlace !== 0) return false;
    } else if (type === 'IHDR') {
      return false;
    } else if (type === 'IDAT') {
      data.push(body);
    } else if (type === 'IEND') {
      if (end !== buf.length || data.length === 0) return false;
      const channels = header.color === 6 ? 4 : 3;
      const expected = header.height * (1 + header.width * channels);
      try {
        return inflateSync(Buffer.concat(data), { maxOutputLength: expected }).length === expected;
      } catch {
        return false;
      }
    }
    offset = end;
  }
  return false;
}

const fail = (code, status = 400) => ({ ok: false, code, status });

export function validateRequest(input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('invalid_request');
  const { image, reason, sentAt, requestId, website } = input;
  if (website) return fail('invalid_request');
  if (typeof requestId !== 'string' || !UUID.test(requestId)) return fail('invalid_request');

  if (typeof reason !== 'string') return fail('invalid_reason');
  // ตัดอักขระควบคุม (คงการขึ้นบรรทัดใหม่และแท็บ)
  const cleanReason = reason.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (!cleanReason || cleanReason.length > LIMITS.reasonChars) return fail('invalid_reason');

  if (typeof sentAt !== 'string') return fail('invalid_request');
  const time = Date.parse(sentAt);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== sentAt) return fail('invalid_request');
  if (time > now + LIMITS.maxSkewMs || time < now - LIMITS.maxAgeMs) return fail('clock');

  if (typeof image !== 'string' || !image.startsWith(PNG_PREFIX)) return fail('invalid_image');
  const base64 = image.slice(PNG_PREFIX.length);
  if (base64.length > Math.ceil(LIMITS.pngBytes / 3) * 4) return fail('too_large', 413);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return fail('invalid_image');
  const png = Buffer.from(base64, 'base64');
  if (png.length > LIMITS.pngBytes) return fail('too_large', 413);
  if (!isValidPng(png)) return fail('invalid_image');

  return { ok: true, data: { reason: cleanReason, sentAt, requestId: requestId.toLowerCase(), imageBase64: png.toString('base64') } };
}
