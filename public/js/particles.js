import { $, reducedMotion } from './util.js';

function fit(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, width, height };
}

export function createSnow(canvas = $('.snow')) {
  let view = fit(canvas), flakes = [], frame = 0, last = 0, running = false, slowFrames = 0, calm = false;
  const weak = (navigator.hardwareConcurrency || 4) <= 4;
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 16;
  const s = sprite.getContext('2d');
  const gradient = s.createRadialGradient(8, 8, 0, 8, 8, 8);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(.45, 'rgba(236,244,255,.85)');
  gradient.addColorStop(1, 'rgba(236,244,255,0)');
  s.fillStyle = gradient;
  s.fillRect(0, 0, 16, 16);

  const make = (anywhere) => {
    const depth = Math.random();
    return { x: Math.random() * view.width, y: anywhere ? Math.random() * view.height : -12, size: 2.5 + depth * 6, speed: 14 + depth * 30, drift: 8 + Math.random() * 18, phase: Math.random() * 6.28, alpha: .35 + depth * .5 };
  };
  const populate = () => {
    const cap = weak ? 70 : 150;
    const count = Math.min(cap, Math.round((view.width * view.height) / 9000));
    flakes = Array.from({ length: calm ? Math.round(count / 2) : count }, () => make(true));
  };
  const draw = (dt, time) => {
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);
    for (const f of flakes) {
      f.y += f.speed * dt;
      f.x += Math.sin(time / 1600 + f.phase) * f.drift * dt;
      if (f.y > height + 12) Object.assign(f, make(false));
      ctx.globalAlpha = f.alpha * (calm ? .45 : 1);
      ctx.drawImage(sprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
    }
    ctx.globalAlpha = 1;
  };
  const loop = (time) => {
    const dt = Math.min(.05, (time - last) / 1000 || .016);
    // ถ้าเฟรมตกต่อเนื่อง ให้ลดจำนวนเกล็ดหิมะลง
    slowFrames = time - last > 34 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 45 && flakes.length > 30) { flakes.length = Math.ceil(flakes.length * .7); slowFrames = 0; }
    last = time;
    draw(dt, time);
    frame = requestAnimationFrame(loop);
  };
  const start = () => {
    cancelAnimationFrame(frame);
    if (!running) return;
    if (reducedMotion()) { draw(0, 0); return; }
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // แถบที่อยู่บนมือถือทำให้ความสูงเปลี่ยนบ่อย ไม่ต้องสุ่มหิมะใหม่
      const old = view.width;
      view = fit(canvas);
      if (old !== view.width) populate();
      if (reducedMotion()) draw(0, 0);
    }, 150);
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? cancelAnimationFrame(frame) : start()));
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', start);

  return {
    start() { running = true; populate(); start(); },
    /** ลดความเด่นของหิมะตอนอ่านจดหมายและวาดภาพ */
    setCalm(value) { if (calm === value) return; calm = value; populate(); if (reducedMotion()) draw(0, 0); },
  };
}

export function createSparks(canvas = $('.sparks')) {
  let view = null, particles = [], frame = 0, last = 0;
  const colors = ['#fff6cf', '#ffd45c', '#ffb3c1', '#bfe8ff'];
  const loop = (time) => {
    const dt = Math.min(.05, (time - last) / 1000 || .016);
    last = time;
    const { ctx, width, height } = view;
    ctx.clearRect(0, 0, width, height);
    particles = particles.filter((p) => (p.life -= dt) > 0);
    for (const p of particles) {
      p.vx *= .965; p.vy = p.vy * .965 + 40 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const fade = Math.min(1, p.life / (p.max * .6));
      const r = p.size * (.65 + .35 * Math.sin(time / 90 + p.phase));
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 2);
      ctx.quadraticCurveTo(p.x, p.y, p.x + r * 2, p.y);
      ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r * 2);
      ctx.quadraticCurveTo(p.x, p.y, p.x - r * 2, p.y);
      ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    frame = particles.length ? requestAnimationFrame(loop) : 0;
  };
  return {
    burst(x, y, { count = 40, speed = 220 } = {}) {
      if (reducedMotion()) return;
      if (!frame) view = fit(canvas);
      for (let i = 0; i < count && particles.length < 220; i++) {
        const angle = Math.random() * Math.PI * 2, v = speed * (.25 + Math.random() * .75);
        const max = .9 + Math.random() * 1.1;
        particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: max, max, size: 1.5 + Math.random() * 3.5, phase: Math.random() * 6, color: colors[i % colors.length] });
      }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    },
  };
}
