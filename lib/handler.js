import { LIMITS, validateRequest } from './validate.js';
import { buildEmail, sendViaResend } from './mail.js';

/** อ่านโหมดจาก environment: ส่งจริงเมื่อ EMAIL_MODE=live และค่าครบเท่านั้น */
export function readConfig(env) {
  const mode = (env.EMAIL_MODE || 'off').trim().toLowerCase();
  if (mode === 'mock' && env.VERCEL_ENV !== 'production') return { mode: 'mock' };
  if (mode !== 'live') return { mode: 'off' };
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = env.RECIPIENT_EMAIL?.trim();
  const from = env.SENDER_EMAIL?.trim();
  if (!apiKey || !to || !from || /\.example>?$/i.test(from)) return { mode: 'off' };
  return { mode: 'live', apiKey, to, from };
}

const json = (status, body, extra) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
const error = (status, code, extra) => json(status, { ok: false, code }, extra);

function isSameOrigin(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host;
  try {
    return Boolean(origin) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** อ่าน body พร้อมหยุดทันทีเมื่อเกินขนาด ไม่เชื่อค่า Content-Length อย่างเดียว */
async function readLimited(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) return null;
  if (!request.body) return '';
  const chunks = [];
  let total = 0;
  for await (const chunk of request.body) {
    total += chunk.byteLength;
    if (total > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function handle(request, { env = process.env, fetchImpl = fetch, now = Date.now, logger = console } = {}) {
  try {
    const config = readConfig(env);
    if (request.method === 'GET') return json(200, { ok: true, mode: config.mode });
    if (request.method !== 'POST') return error(405, 'method_not_allowed', { Allow: 'GET, POST' });
    if (!isSameOrigin(request)) return error(403, 'forbidden');
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return error(415, 'invalid_request');

    const raw = await readLimited(request, LIMITS.bodyBytes);
    if (raw === null) return error(413, 'too_large');
    let input;
    try { input = JSON.parse(raw); } catch { return error(400, 'invalid_request'); }

    const checked = validateRequest(input, now());
    if (!checked.ok) return error(checked.status, checked.code);
    if (config.mode === 'off') return error(503, 'not_configured');
    if (config.mode === 'mock') return json(200, { ok: true, mode: 'mock' });

    const result = await sendViaResend(buildEmail(checked.data, config), {
      apiKey: config.apiKey,
      idempotencyKey: `wish/${checked.data.requestId}`,
      fetchImpl,
    });
    if (!result.ok) {
      logger.error('send failed', result.log); // ไม่บันทึกข้อความ ภาพ อีเมล หรือคีย์
      return error(result.status, result.code);
    }
    return json(200, { ok: true, mode: 'live' });
  } catch (err) {
    logger.error('unexpected error', err?.name);
    return error(500, 'server_error');
  }
}
