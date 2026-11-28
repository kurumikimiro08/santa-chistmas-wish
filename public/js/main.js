import { $, $$, guard, reducedMotion } from './util.js';
import { mountArt } from './art.js';
import { createSnow, createSparks } from './particles.js';
import { createAudio } from './audio.js';
import { runLoading } from './loading.js';
import { createLetter, showReading, bindScrollTransition } from './letter.js';
import { createEngine } from './paint/engine.js';
import { bindPaintUI, updateHistoryButtons } from './paint/ui.js';
import { openDraftStore, createSaver } from './storage.js';
import { blobToDataUrl, hashText, pickAttempt, fetchMailMode, sendWish, messageFor } from './email.js';
import { showGiftReveal } from './gift.js';

guard('art', mountArt);
const nothing = () => {};
const snow = guard('snow', () => createSnow()) ?? { start: nothing, setCalm: nothing };
const sparks = guard('sparks', () => createSparks()) ?? { burst: nothing };
const audio = guard('audio', () => createAudio()) ?? { settings: { music: false, volume: 0, sfx: false }, unlock: nothing, play: nothing, set: nothing };

// ---------- เสียง ----------
guard('sound-ui', () => {
  const toggle = $('.sound__toggle'), panel = $('#sound-panel');
  const music = $('#music-on'), volume = $('#music-volume'), sfx = $('#sfx-on');
  const render = () => {
    music.checked = audio.settings.music;
    sfx.checked = audio.settings.sfx;
    volume.value = audio.settings.volume;
    toggle.classList.toggle('is-muted', !audio.settings.music && !audio.settings.sfx);
  };
  const close = () => { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); };
  toggle.addEventListener('click', () => { panel.hidden = !panel.hidden; toggle.setAttribute('aria-expanded', String(!panel.hidden)); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.sound')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { close(); toggle.focus(); } });
  music.addEventListener('change', () => { audio.set({ music: music.checked }); render(); });
  sfx.addEventListener('change', () => { audio.set({ sfx: sfx.checked }); if (sfx.checked) audio.play('bell'); render(); });
  volume.addEventListener('input', () => audio.set({ volume: Number(volume.value) }));
  render();
});
['pointerdown', 'pointerup', 'keydown', 'click'].forEach((type) => document.addEventListener(type, () => audio.unlock(), { capture: true, passive: true }));

// ---------- วาดภาพและบันทึกอัตโนมัติ ----------
const reason = $('#reason');
const saveState = $('#save-state');
let draftStore = null, saver = null, attempt = null, sent = false;
let savedDrawingVersion = 0;

function showSaveState(state) {
  const text = { saving: 'กำลังบันทึก...', saved: 'บันทึกในเครื่องแล้ว', error: 'บันทึกอัตโนมัติไม่สำเร็จ อย่าเพิ่งปิดหรือรีเฟรชหน้านี้', off: 'เครื่องนี้บันทึกอัตโนมัติไม่ได้ อย่าปิดหรือรีเฟรชหน้านี้ก่อนส่ง' }[state];
  const visual = state === 'off' ? 'error' : state;
  if (saveState.textContent !== text) saveState.textContent = text;
  saveState.dataset.state = visual;
}

const engine = guard('paint', () => {
  const instance = createEngine({
    art: $('#art'), stroke: $('#stroke'), cursor: $('#cursor'),
    onChange: () => saver?.schedule(),
    onHistory: updateHistoryButtons,
  });
  bindPaintUI(instance);
  return instance;
});

const writeMeta = () => draftStore.set('meta', { reason: reason.value, status: 'unsent', attempt, updatedAt: Date.now() });

/** ตอนปิดหรือรีเฟรชหน้า ไม่มีเวลารอ toBlob จึงแปลงภาพแบบทันทีแล้วสั่งเขียนเลย */
function saveNow() {
  if (!saver || sent) return;
  const version = engine?.version ?? 0;
  if (version > savedDrawingVersion) {
    const bytes = Uint8Array.from(atob($('#art').toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0));
    const previous = savedDrawingVersion;
    savedDrawingVersion = version;
    draftStore.set('drawing', new Blob([bytes], { type: 'image/png' })).catch(() => { savedDrawingVersion = previous; saver.schedule(); });
  }
  writeMeta().catch(() => saver.schedule());
}

async function writeDraft() {
  // บันทึกภาพเฉพาะเมื่อภาพเปลี่ยน ส่วนข้อความและสถานะบันทึกทุกครั้ง
  const version = engine?.version ?? 0;
  if (version > savedDrawingVersion) {
    const blob = await engine.toBlob();
    // ระหว่างรอ อาจมีการบันทึกฉุกเฉินที่ใหม่กว่าไปแล้ว ห้ามเขียนทับด้วยภาพเก่า
    if (version > savedDrawingVersion) {
      await draftStore.set('drawing', blob);
      savedDrawingVersion = Math.max(savedDrawingVersion, version);
    }
  }
  await writeMeta();
}

const loadImage = async (blob) => {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};

async function restoreDraft() {
  try {
    draftStore = await openDraftStore();
    const [drawing, meta] = await Promise.all([draftStore.get('drawing'), draftStore.get('meta')]);
    if (meta?.status === 'sent') {
      await draftStore.clear(); // ส่งแล้วในครั้งก่อน: เริ่มกระดาษใหม่
    } else {
      // ถ้าผู้ใช้กด "เข้าเลย" และเริ่มทำงานก่อนโหลดเสร็จ จะไม่เขียนทับสิ่งที่เพิ่งทำ
      if (drawing && engine && engine.version === 0 && !engine.busy) engine.load(await loadImage(drawing));
      if (meta?.reason && !reason.value) reason.value = meta.reason;
      attempt = meta?.attempt ?? null;
    }
    saver = createSaver(writeDraft, { onState: showSaveState });
    if (engine?.version || (reason.value && reason.value !== meta?.reason)) saver.schedule();
    else if (drawing || meta?.reason) showSaveState('saved');
    resizeReason();
  } catch (error) {
    // เปิดหรืออ่านไม่ได้: ไม่บันทึกทับของเดิม และแจ้งผู้ใช้
    console.warn('[draft]', error);
    saver = null;
    showSaveState('off');
  }
}

// ---------- ช่องเหตุผล ----------
function resizeReason() {
  $('#count').textContent = reason.value.length;
  if (!reason.offsetParent) return;
  reason.style.height = 'auto';
  reason.style.height = `${reason.scrollHeight + 4}px`;
}
reason.addEventListener('input', () => { resizeReason(); $('#send-error').textContent = ''; saver?.schedule(); });
addEventListener('resize', resizeReason);

const flush = () => { guard('flush', () => { engine?.finish(); saveNow(); saver?.flush(); }); };
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('pagehide', flush);
addEventListener('beforeunload', (event) => {
  // เตือนเฉพาะเมื่อบันทึกไม่ได้และมีงานค้างอยู่
  if (!sent && saveState.dataset.state === 'error' && (engine?.version || reason.value.trim())) event.preventDefault();
});

// ---------- ส่งคำขอ ----------
const dialog = $('#confirm'), sendButton = $('#send'), sendError = $('#send-error');
const confirmButton = $('[data-action="confirm"]', dialog);
let sending = false, preparing = false, outgoing = null;

const setSending = (value) => {
  sending = value;
  if (engine) engine.locked = value;
  sendButton.disabled = value;
  sendButton.textContent = value ? 'กำลังส่ง...' : 'ส่งคำขอถึงซานต้าคุง';
  sendButton.setAttribute('aria-busy', String(value));
  // ระหว่างส่ง ล็อกการแก้ไข เพื่อให้สิ่งที่ส่งตรงกับสิ่งที่เห็น
  reason.readOnly = value;
  $('.window').inert = value;
};

$('#wish-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending || preparing || sent || dialog.open) return;
  sendError.textContent = '';
  if (!engine) { sendError.textContent = 'เปิดกระดาษวาดภาพไม่สำเร็จ ลองโหลดหน้าใหม่หรือใช้เบราว์เซอร์อื่น'; return; }
  if (engine.busy) return;
  if (engine.isBlank()) { sendError.textContent = 'ยังไม่มีภาพวาด วาดของขวัญที่อยากได้ก่อนนะ'; $('#studio-title').focus(); return; }
  const text = reason.value.trim();
  if (!text) { sendError.textContent = 'ยังไม่ได้เขียนเหตุผลว่าทำไมถึงอยากได้ของขวัญชิ้นนี้'; reason.focus(); return; }
  preparing = true;
  try {
    const blob = await engine.toBlob();
    if (blob.size > 3_000_000) { sendError.textContent = messageFor('too_large'); return; }
    outgoing = { image: await blobToDataUrl(blob), reason: text };
    $('#confirm-preview').src = outgoing.image;
    $('#confirm-reason').textContent = text;
    dialog.showModal();
    $('[data-action="cancel"]', dialog).focus();
  } catch (error) {
    console.warn('[send]', error);
    sendError.textContent = messageFor('unavailable');
  } finally {
    preparing = false;
  }
});

$('[data-action="cancel"]', dialog).addEventListener('click', () => dialog.close());

confirmButton.addEventListener('click', async () => {
  if (sending || sent || !outgoing) return;
  setSending(true);
  dialog.close();
  try {
    attempt = pickAttempt(attempt, await hashText(`${outgoing.image}\n${outgoing.reason}`));
    // บันทึกรหัสการส่งก่อนส่งจริง หากรีเฟรชกลางทางจะยังใช้รหัสเดิม
    saver?.schedule();
    await saver?.flush();
    const result = await sendWish({ ...outgoing, requestId: attempt.requestId, sentAt: attempt.sentAt, website: $('#website').value });
    if (!result.ok) {
      // 'conflict' ต้องคงรหัสเดิมไว้ เพราะรหัสนี้เคยถูกใช้แล้ว การออกรหัสใหม่อาจทำให้ได้อีเมลซ้ำ
      if (result.code === 'clock') { attempt = null; saver?.schedule(); }
      sendError.textContent = messageFor(result.code);
      return;
    }
    sent = true;
    outgoing = null;
    await guard('clear', async () => {
      await saver?.stop();
      if (result.mode !== 'live') return;
      await draftStore?.set('meta', { status: 'sent' }); // ถ้าลบไม่สำเร็จ ครั้งหน้าจะเห็นสถานะนี้แล้วลบให้
      await draftStore?.clear();
    })?.catch((error) => console.warn('[clear]', error));
    await showGiftReveal({ mode: result.mode, audio, sparks });
  } catch (error) {
    console.warn('[send]', error);
    if (!sent) sendError.textContent = messageFor('unavailable');
  } finally {
    if (!sent) setSending(false);
  }
});

fetchMailMode().then((mode) => {
  const status = $('#mail-status');
  const text = { off: 'ระบบส่งอีเมลยังไม่เปิดใช้งาน ตอนนี้วาดและบันทึกได้ แต่ยังส่งไม่ได้', mock: 'โหมดทดสอบ: กดส่งได้ แต่จะไม่มีอีเมลถูกส่งจริง' }[mode];
  if (text) { status.textContent = text; status.hidden = false; }
});

// ---------- ฉากและการเปลี่ยนฉาก ----------
const letter = createLetter({
  audio, sparks,
  onOpened() {
    showReading();
    $('#studio').hidden = false;
    document.body.classList.remove('is-locked');
    // เอาฉากต้นไม้ออกจากลำดับการเลื่อน แล้วเริ่มหน้าจดหมายจากบนสุด
    document.body.classList.remove('is-focusing');
    $('#home').hidden = true;
    scrollTo({ top: 0, behavior: 'instant' });
    $('#letter-to').focus({ preventScroll: true });
    bindScrollTransition({ onSection: (name) => { snow.setCalm(name !== 'home'); if (name === 'studio') resizeReason(); } });
    resizeReason();
  },
});

$('[data-action="to-paint"]').addEventListener('click', () => {
  audio.play('bell');
  $('#studio').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  $('#studio-title').focus({ preventScroll: true });
});

// parallax เบา ๆ ตามเมาส์ (เฉพาะอุปกรณ์ที่มีเมาส์)
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const layers = $$('.layer');
  let queued = false;
  addEventListener('pointermove', (event) => {
    if (queued || reducedMotion() || letter.phase !== 'waiting') return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const x = event.clientX / innerWidth - .5, y = event.clientY / innerHeight - .5;
      layers.forEach((layer) => {
        layer.style.setProperty('--px', (-x * layer.dataset.depth).toFixed(1));
        layer.style.setProperty('--py', (-y * layer.dataset.depth * .35).toFixed(1));
      });
    });
  }, { passive: true });
}

history.scrollRestoration = 'manual';
scrollTo(0, 0);
const fonts = document.fonts ? Promise.all(['400 16px Mitr', '400 16px Mali', '600 16px Mali'].map((f) => document.fonts.load(f, 'กขA'))).catch(() => {}) : Promise.resolve();
runLoading({ ready: Promise.all([fonts, restoreDraft()]), startSnow: () => snow.start() }).catch((error) => { console.warn('[loading]', error); $('#loading').hidden = true; }).then(() => letter.show());
window.__appStarted = true; // ตั้งท้ายสุด: ถ้าโค้ดพังกลางทาง boot.js จะแสดงปุ่มโหลดใหม่
