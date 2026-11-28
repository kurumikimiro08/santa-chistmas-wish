import { $, $$, wait, reducedMotion } from './util.js';
import { giftbox } from './art.js';

/** เรียกเฉพาะหลัง backend ยืนยันแล้ว */
export async function showGiftReveal({ mode, audio, sparks }) {
  const reveal = $('#reveal');
  if (!reveal.hidden) return;
  const stage = $('.reveal__stage', reveal);
  stage.innerHTML = giftbox();
  $('.reveal__test', reveal).hidden = mode !== 'mock';
  reveal.hidden = false;
  // ฉากนี้เป็นฉากสุดท้าย: ปิดการเข้าถึงเนื้อหาด้านหลัง
  $$('main, #envelope').forEach((el) => { el.inert = true; });
  document.body.classList.add('is-locked');
  reveal.focus({ preventScroll: true });
  audio.play('bell');

  const quick = reducedMotion();
  await wait(quick ? 400 : 3900);
  audio.play('box');
  const burst = (count, speed) => {
    const box = stage.getBoundingClientRect();
    sparks.burst(box.left + box.width / 2, box.top + box.height * .5, { count, speed });
  };
  burst(110, 420);
  await wait(quick ? 0 : 500);
  audio.play('sparkle');
  $('#reveal-status').textContent = mode === 'mock' ? 'โหมดทดสอบ เปิดกล่องของขวัญแล้ว ยังไม่ได้ส่งอีเมลจริง' : 'ส่งแล้ว กล่องของขวัญเปิดออกแล้ว';
  if (quick) return;
  for (let i = 0; i < 4; i++) { await wait(700); burst(34, 300); }
  // ประกายเบา ๆ ต่อเนื่อง
  setInterval(() => {
    if (document.hidden) return;
    const box = stage.getBoundingClientRect();
    sparks.burst(box.left + box.width * (.2 + Math.random() * .6), box.top + box.height * (.15 + Math.random() * .45), { count: 9, speed: 90 });
  }, 1100);
}
