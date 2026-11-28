const SUBJECT = 'Santa’s Christmas Wish — A Gift Request';
const RESEND_URL = 'https://api.resend.com/emails';

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function formatThaiTime(iso) {
  return new Intl.DateTimeFormat('th-TH', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(iso));
}

/** เนื้อหาต้องได้ผลเหมือนเดิมทุกครั้งจากข้อมูลเดิม เพื่อให้ Idempotency Key ใช้งานได้ */
export function buildEmail({ reason, sentAt, imageBase64 }, { from, to }) {
  const when = `${formatThaiTime(sentAt)} (เวลาประเทศไทย)`;
  const intro = 'ผลงานจากเว็บไซต์ Santa’s Christmas Wish: ภาพวาดของขวัญที่อยากได้และเหตุผลจากผู้เขียน';
  return {
    from,
    to: [to],
    subject: SUBJECT,
    text: `${intro}\n\nทำไมถึงอยากได้ของขวัญชิ้นนี้?\n${reason}\n\nส่งเมื่อ: ${when}\n(ภาพวาดแนบมากับอีเมลนี้)`,
    html: `<div style="font-family:Tahoma,sans-serif;color:#17254d;line-height:1.7">
<h2 style="color:#a8243d">🎄 Santa’s Christmas Wish</h2>
<p>${intro}</p>
<h3>ทำไมถึงอยากได้ของขวัญชิ้นนี้?</h3>
<p style="white-space:pre-wrap;background:#fff7e6;padding:14px;border-radius:10px">${escapeHtml(reason)}</p>
<p>ส่งเมื่อ: ${when}</p>
<p>ภาพวาดแนบมากับอีเมลนี้</p>
</div>`,
    attachments: [{ filename: 'christmas-wish.png', content: imageBase64 }],
  };
}

/** คืน { ok:true, id } เฉพาะเมื่อ Resend ตอบรับพร้อมรหัสอีเมล */
export async function sendViaResend(payload, { apiKey, idempotencyKey, fetchImpl = fetch, timeoutMs = 20_000 }) {
  let response;
  try {
    response = await fetchImpl(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    return { ok: false, code: 'upstream', status: 502, log: `network:${error?.name}` };
  }
  const body = await response.json().catch(() => null);
  if (response.ok && typeof body?.id === 'string') return { ok: true, id: body.id };

  const log = `resend:${response.status}:${body?.name ?? 'unknown'}`;
  if (response.status === 409) {
    const code = body?.name === 'concurrent_idempotent_requests' ? 'in_progress' : 'conflict';
    return { ok: false, code, status: 409, log };
  }
  if (response.status === 429) return { ok: false, code: 'busy', status: 429, log };
  if (response.status === 401 || response.status === 403) return { ok: false, code: 'not_configured', status: 503, log };
  return { ok: false, code: 'upstream', status: 502, log };
}
