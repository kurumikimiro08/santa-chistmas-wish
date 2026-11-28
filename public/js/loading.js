import { $, $$, wait, reducedMotion } from './util.js';

/** แสดงฉากโหลด: ดาว > หิมะ > ไฟทีละดวง > แสงสว่าง แล้วรอทรัพยากรให้พร้อม พร้อมทางออกเมื่อโหลดนาน */
export async function runLoading({ ready, startSnow, timeoutMs = 10000 }) {
  const screen = $('#loading');
  const fallback = $('.loading__fallback', screen);
  const tree = $('.loading__tree', screen);
  const quick = reducedMotion();
  // boot.js อาจแสดงทางออกไว้ก่อนถ้าโมดูลมาช้า รีเซ็ตให้กลับเป็นปกติ
  fallback.hidden = true;
  $('[data-action="continue"]', fallback).hidden = false;

  const show = (async () => {
    await wait(quick ? 100 : 900);
    startSnow();
    await wait(quick ? 0 : 600);
    const bulbs = $$('.bulb', tree);
    for (let i = 0; i < bulbs.length; i++) {
      bulbs[i].classList.add('is-lit');
      tree.style.setProperty('--lit', ((i + 1) / bulbs.length).toFixed(2));
      if (!quick) await wait(95);
    }
    await wait(quick ? 300 : 900);
  })();

  const escape = new Promise((resolve) => {
    $('[data-action="retry"]', fallback).addEventListener('click', () => location.reload());
    $('[data-action="continue"]', fallback).addEventListener('click', resolve);
  });
  const slow = setTimeout(() => { fallback.hidden = false; }, timeoutMs);
  const loaded = Promise.resolve(ready).catch((error) => {
    console.warn('[loading]', error);
    $('.loading__problem', fallback).textContent = 'โหลดบางส่วนไม่สำเร็จ';
    fallback.hidden = false;
    return new Promise(() => {}); // รอให้ผู้ใช้เลือก
  });

  await Promise.race([Promise.all([show, loaded]), escape]);
  clearTimeout(slow);
  screen.classList.add('is-done');
  setTimeout(() => { screen.hidden = true; }, quick ? 50 : 1200);
}
