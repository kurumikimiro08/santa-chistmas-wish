const MESSAGES = {
  offline: 'ไม่มีการเชื่อมต่ออินเทอร์เน็ต ตรวจสัญญาณแล้วกดส่งอีกครั้ง',
  timeout: 'รอการตอบกลับนานเกินไป ยังยืนยันไม่ได้ว่าส่งแล้ว กดส่งอีกครั้งได้ ถ้าไม่ได้แก้ภาพหรือข้อความ ระบบจะไม่ส่งซ้ำภายใน 23 ชั่วโมง',
  not_configured: 'ระบบส่งอีเมลยังไม่เปิดใช้งาน จึงยังไม่ได้ส่ง ภาพและข้อความของคุณยังอยู่ครบ',
  too_large: 'ภาพมีรายละเอียดมากจนไฟล์ใหญ่เกินกำหนด ลองลดส่วนที่ใช้พู่กันหลายสีแล้วส่งใหม่',
  invalid_image: 'ส่งภาพนี้ไม่ได้ ลองวาดเพิ่มอีกนิดแล้วส่งใหม่',
  invalid_reason: 'กรุณาเขียนเหตุผลไม่เกิน 1000 ตัวอักษร',
  clock: 'วันที่หรือเวลาของเครื่องไม่ตรง ตั้งเวลาให้ถูกต้องแล้วกดส่งอีกครั้ง',
  busy: 'มีการส่งถี่เกินไป รอประมาณ 10 นาทีแล้วลองใหม่',
  in_progress: 'คำขอนี้กำลังส่งอยู่ รอสักครู่แล้วกดส่งอีกครั้ง',
  conflict: 'คำขอนี้เคยส่งเข้าระบบแล้ว จึงไม่ส่งซ้ำ และยังยืนยันผลจากหน้านี้ไม่ได้ ถ้าต้องการส่งฉบับใหม่ ให้แก้ภาพหรือข้อความก่อน',
  unavailable: 'ยังส่งไม่สำเร็จ ภาพและข้อความยังอยู่ครบ ลองส่งใหม่อีกครั้ง',
};
export const messageFor = (code) => MESSAGES[code] || MESSAGES.unavailable;

export const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function hashText(text) {
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  // สำรองสำหรับการเปิดผ่าน http ในเครือข่ายทดสอบ
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}-${(h >>> 0).toString(16)}`;
}

/** ใช้ requestId และ sentAt เดิมเมื่อส่งเนื้อหาเดิมซ้ำ เพื่อให้ Resend ไม่ส่งอีเมลสองฉบับ */
export function pickAttempt(previous, hash, now = Date.now()) {
  const age = previous ? now - Date.parse(previous.sentAt) : NaN;
  if (previous?.hash === hash && age >= 0 && age < 23 * 60 * 60 * 1000) return previous;
  return { hash, requestId: uuid(), sentAt: new Date(now).toISOString() };
}

export async function fetchMailMode() {
  try {
    const response = await fetch('/api/send', { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    const body = await response.json();
    return response.ok && typeof body.mode === 'string' ? body.mode : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** สำเร็จเฉพาะเมื่อ backend ยืนยัน ok:true เท่านั้น */
export async function sendWish(payload, { timeoutMs = 30000, fetchImpl = fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
    const body = await response.json().catch(() => null);
    if (response.ok && body?.ok === true && (body.mode === 'live' || body.mode === 'mock')) return { ok: true, mode: body.mode };
    const code = body?.code || (response.status === 429 ? 'busy' : response.status === 413 ? 'too_large' : 'unavailable');
    return { ok: false, code };
  } catch {
    const code = controller.signal.aborted ? 'timeout' : globalThis.navigator?.onLine === false ? 'offline' : 'timeout';
    return { ok: false, code };
  } finally {
    clearTimeout(timer);
  }
}
