export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];

/** ตัวสุ่มแบบกำหนด seed เพื่อให้ฉากจัดวางเหมือนเดิมทุกครั้ง */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ให้ส่วนหนึ่งพังได้โดยไม่ทำให้ทั้งเว็บหยุด */
export function guard(name, fn) {
  try {
    return fn();
  } catch (error) {
    console.warn(`[${name}]`, error);
    return null;
  }
}
