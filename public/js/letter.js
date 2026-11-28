import { $, $$, wait, reducedMotion } from './util.js';

/**
 * ลำดับ: รอ → หยิบซอง (ลอยมากลางจอ ยังไม่เปิด) → แกะตรา → เปิดซอง กระดาษออกมา → อ่านจดหมาย
 */
export function createLetter({ audio, sparks, onOpened }) {
  const envelope = $('#envelope'), slot = $('.home__slot'), home = $('#home');
  const liftButton = $('[data-action="lift"]', envelope), sealButton = $('[data-action="open"]', envelope);
  const hint = $('.home__hint');
  let phase = 'waiting';

  /** วางซองให้ตรงกับตำแหน่งใต้ต้นไม้ */
  const dock = () => {
    if (phase !== 'waiting') return;
    const rect = slot.getBoundingClientRect();
    Object.assign(envelope.style, { left: `${rect.left + scrollX}px`, top: `${rect.top + scrollY}px`, width: `${rect.width}px` });
  };
  const centered = () => {
    const width = Math.min(innerWidth * .84, 460, innerHeight * .66);
    return { width, left: (innerWidth - width) / 2, top: innerHeight * .56 - width / 3 };
  };
  const recenter = () => {
    if (phase !== 'lifted') return;
    const to = centered();
    Object.assign(envelope.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, transform: 'none' });
  };
  addEventListener('resize', () => (phase === 'waiting' ? dock() : recenter()));

  async function lift() {
    if (phase !== 'waiting') return;
    phase = 'lifting';
    const from = envelope.getBoundingClientRect(), to = centered();
    audio.play('paper');
    audio.play('bell');
    document.body.classList.add('is-focusing');
    envelope.classList.remove('is-waiting');
    envelope.classList.add('is-floating');
    Object.assign(envelope.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px` });
    const height = to.width / 1.5;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + height / 2);
    const scale = from.width / to.width;
    sparks.burst(from.left + from.width / 2, from.top + from.height / 2, { count: 18, speed: 130 });
    if (!reducedMotion() && envelope.animate) {
      await envelope.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)` },
        { transform: `translate(${dx * .72}px, ${dy * .5 - 70}px) scale(${scale + (1 - scale) * .35}) rotate(-5deg)`, offset: .38 },
        { transform: 'translate(0, -10px) scale(1.04) rotate(1.500deg)', offset: .84 },
        { transform: 'none' },
      ], { duration: 1700, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.catch(() => {});
    }
    phase = 'lifted';
    recenter();
    envelope.classList.add('is-lifted');
    sparks.burst(innerWidth / 2, to.top + height / 2, { count: 26, speed: 240 });
    liftButton.hidden = true;
    sealButton.hidden = false;
    sealButton.focus({ preventScroll: true });
    hint.textContent = 'แตะตราครั่งเพื่อเปิดซอง';
    hint.style.cssText = 'position:fixed;z-index:31';
    document.body.append(hint);
  }

  async function open() {
    if (phase !== 'lifted') return;
    phase = 'opening';
    const quick = reducedMotion();
    const pause = (ms) => wait(quick ? 60 : ms);
    sealButton.disabled = true;
    hint.hidden = true;
    envelope.classList.remove('is-lifted');
    envelope.classList.add('is-pressing');
    audio.play('seal');
    await pause(420);
    const seal = $('.envelope__seal', envelope).getBoundingClientRect();
    envelope.classList.add('is-cracked');
    sparks.burst(seal.left + seal.width / 2, seal.top + seal.height / 2, { count: 80, speed: 340 });
    audio.play('sparkle');
    await pause(650);
    audio.play('envelope');
    envelope.classList.add('is-open');
    await pause(500); // ฝาตั้งฉากแล้ว จึงย้ายไปอยู่หลังกระดาษ
    envelope.classList.add('is-flap-back');
    await pause(500);
    audio.play('paper');
    envelope.classList.add('is-paper-out');
    await pause(1500);

    // กล้องเข้าหากระดาษ: ขยายกระดาษจนเต็มสายตา แล้วสลับเป็นหน้าจดหมายจริง
    if (!quick && envelope.animate) {
      const paper = $('.envelope__paper', envelope).getBoundingClientRect();
      const zoom = Math.min((innerWidth * .94) / paper.width, 2.1);
      envelope.animate([{ transform: 'none' }, { transform: `translateY(${(innerHeight * .46 - (paper.top + paper.height / 2)) * zoom}px) scale(${zoom})` }], { duration: 1200, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
      await wait(650);
    }
    envelope.classList.add('is-leaving');
    home.classList.add('is-leaving');
    await pause(500);
    phase = 'opened';
    onOpened();
    setTimeout(() => { envelope.hidden = true; hint.remove(); }, quick ? 100 : 700);
  }

  liftButton.addEventListener('click', lift);
  sealButton.addEventListener('click', open);

  return {
    show() {
      envelope.hidden = false;
      envelope.classList.add('is-waiting');
      dock();
      new ResizeObserver(dock).observe(home);
    },
    get phase() { return phase; },
  };
}

/** แสดงหน้าจดหมายและเปิดให้เลื่อนไปหน้าวาดภาพ */
export function showReading() {
  const reading = $('#reading');
  $$('.letter__to, .letter__body p', reading).forEach((el, i) => el.style.setProperty('--i', i));
  reading.classList.add('is-entering');
  reading.hidden = false;
}

/** การเปลี่ยนฉากตามการเลื่อน: จดหมายค่อย ๆ ถอยออก หน้าต่างวาดภาพค่อย ๆ เข้ามา */
export function bindScrollTransition({ onSection }) {
  const letter = $('.letter'), reading = $('#reading'), studio = $('#studio'), frame = $('.window');
  let queued = false, entered = false, current = '';
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const update = () => {
    queued = false;
    const vh = innerHeight;
    const top = studio.getBoundingClientRect().top;
    // 0 เมื่อหน้าวาดภาพยังอยู่ใต้จอ → 1 เมื่อเลื่อนเข้ามาเกินครึ่ง
    const progress = clamp01((vh - top) / (vh * .75));
    letter.style.setProperty('--leave', clamp01((progress - .25) / .75).toFixed(3));
    if (!entered) {
      frame.style.setProperty('--enter', progress.toFixed(3));
      // เมื่อเข้าเต็มแล้วให้นิ่ง เพื่อไม่ให้กระดาษขยับระหว่างวาด
      if (progress >= 1) { entered = true; frame.style.removeProperty('--enter'); }
    }
    const next = top < vh * .5 ? 'studio' : reading.getBoundingClientRect().top < vh * .5 ? 'reading' : 'home';
    if (next !== current) { current = next; onSection(next); }
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  update();
}
