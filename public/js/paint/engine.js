import { createHistory } from './history.js';
import { floodFill } from './floodfill.js';

export const SIDE = 1200;
const BACKGROUND = '#ffffff';
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * ภาพจริงมีขนาดคงที่ 1200×1200 จึงไม่หายหรือเพี้ยนเมื่อหมุนจอหรือปรับขนาดหน้าต่าง
 * #stroke ใช้แสดงเส้นพู่กันระหว่างลาก, #cursor แสดงวงหัวแปรงที่ความละเอียดตาม Device Pixel Ratio
 */
export function createEngine({ art, stroke, cursor, onChange = () => {}, onHistory = () => {} }) {
  const ctx = art.getContext('2d', { willReadFrequently: true });
  const live = stroke.getContext('2d');
  const overlay = cursor.getContext('2d');
  const shadowCanvas = document.createElement('canvas'); // สำเนาภาพล่าสุดที่บันทึกลงประวัติแล้ว
  shadowCanvas.width = shadowCanvas.height = SIDE;
  const shadow = shadowCanvas.getContext('2d', { willReadFrequently: true });
  const history = createHistory();

  const state = { tool: 'pencil', color: '#17254d', size: 10 };
  let active = null, busy = false, locked = false, sawPen = false, version = 0;

  const paper = (target) => { target.fillStyle = BACKGROUND; target.fillRect(0, 0, SIDE, SIDE); };
  paper(ctx); paper(shadow);

  const notify = () => onHistory({ canUndo: history.canUndo && !busy, canRedo: history.canRedo && !busy });
  const changed = () => { version++; notify(); onChange(); };

  function commit(rect) {
    const x = Math.max(0, Math.floor(rect.x)), y = Math.max(0, Math.floor(rect.y));
    const w = Math.min(SIDE, Math.ceil(rect.x + rect.w)) - x, h = Math.min(SIDE, Math.ceil(rect.y + rect.h)) - y;
    if (w <= 0 || h <= 0) return;
    const before = shadow.getImageData(x, y, w, h), after = ctx.getImageData(x, y, w, h);
    if (before.data.every((v, i) => v === after.data[i])) return;
    history.push({ x, y, before, after });
    shadow.putImageData(after, x, y);
    changed();
  }

  function apply(entry, key) {
    ctx.putImageData(entry[key], entry.x, entry.y);
    shadow.putImageData(entry[key], entry.x, entry.y);
    changed();
  }

  // ---------- จุดและพิกัด ----------
  function toPoint(event) {
    // อ่านกรอบใหม่ทุกครั้ง พิกัดจึงถูกต้องแม้หน้าถูกเลื่อนหรือ canvas ถูกปรับขนาด
    const rect = art.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * SIDE, y: ((event.clientY - rect.top) / rect.height) * SIDE, pressure: event.pointerType === 'pen' ? event.pressure || .5 : .5 };
  }

  const widthOf = (point) => {
    const base = state.tool === 'pencil' ? Math.max(1.5, state.size * .6) : state.tool === 'brush' ? state.size * 1.8 : state.size * 2;
    if (active?.pointerType !== 'pen' || state.tool === 'eraser') return base;
    return base * (.4 + point.pressure * 1.2);
  };

  let tip = null;
  function brushTip(color) {
    if (tip?.color === color) return tip.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d');
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, g, b] = hexToRgb(color);
    gradient.addColorStop(0, `rgba(${r},${g},${b},.55)`);
    gradient.addColorStop(.6, `rgba(${r},${g},${b},.42)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 64, 64);
    tip = { color, canvas };
    return canvas;
  }

  const grow = (point, radius) => {
    const b = active.bounds;
    b.x0 = Math.min(b.x0, point.x - radius - 2); b.y0 = Math.min(b.y0, point.y - radius - 2);
    b.x1 = Math.max(b.x1, point.x + radius + 2); b.y1 = Math.max(b.y1, point.y + radius + 2);
  };

  /** ลากเส้นโค้งจาก from ผ่าน control ไปยัง to */
  function segment(from, control, to, width) {
    grow(from, width / 2); grow(control, width / 2); grow(to, width / 2);
    if (active.tool === 'brush') {
      const length = Math.hypot(control.x - from.x, control.y - from.y) + Math.hypot(to.x - control.x, to.y - control.y);
      const steps = Math.max(1, Math.ceil(length / Math.max(1.5, width * .1)));
      const stamp = brushTip(active.color);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x;
        const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y;
        live.drawImage(stamp, x - width / 2, y - width / 2, width, width);
      }
      return;
    }
    ctx.strokeStyle = active.color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(control.x, control.y, to.x, to.y);
    ctx.stroke();
  }

  function dot(point) {
    const width = widthOf(point);
    grow(point, width / 2);
    if (active.tool === 'brush') {
      live.drawImage(brushTip(active.color), point.x - width / 2, point.y - width / 2, width, width);
      return;
    }
    ctx.fillStyle = active.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function extend(point) {
    const previous = active.last;
    if (Math.hypot(point.x - previous.x, point.y - previous.y) < .6) return;
    const middle = { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
    segment(active.anchor, previous, middle, widthOf(point));
    active.anchor = middle;
    active.last = point;
  }

  function finish() {
    if (!active) return;
    segment(active.anchor, active.last, active.last, widthOf(active.last));
    if (active.tool === 'brush') {
      ctx.globalAlpha = .88;
      ctx.drawImage(stroke, 0, 0);
      ctx.globalAlpha = 1;
      live.clearRect(0, 0, SIDE, SIDE);
    }
    const b = active.bounds;
    active = null;
    commit({ x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 });
  }

  // ---------- เทสี ----------
  let worker = null, jobId = 0;
  function fillInWorker(image, x, y, color) {
    return new Promise((resolve, reject) => {
      worker ??= new Worker(new URL('./fill-worker.js', import.meta.url), { type: 'module' });
      const id = ++jobId;
      const timer = setTimeout(() => reject(new Error('fill timeout')), 8000);
      worker.onerror = (event) => { clearTimeout(timer); reject(new Error(event.message || 'worker error')); };
      worker.onmessage = ({ data }) => {
        if (data.id !== id) return;
        clearTimeout(timer);
        resolve(data.rect && { rect: data.rect, image: new ImageData(new Uint8ClampedArray(data.buffer), SIDE, SIDE) });
      };
      const buffer = image.data.slice().buffer;
      worker.postMessage({ id, buffer, width: SIDE, height: SIDE, x, y, color }, [buffer]);
    });
  }

  async function bucket(point, colorHex) {
    if (point.x < 0 || point.y < 0 || point.x >= SIDE || point.y >= SIDE) return;
    busy = true;
    art.parentElement.dataset.busy = 'true';
    notify();
    try {
      const image = ctx.getImageData(0, 0, SIDE, SIDE);
      const color = hexToRgb(colorHex);
      let result;
      try {
        result = await fillInWorker(image, point.x, point.y, color);
      } catch (error) {
        console.warn('[fill] ใช้การเติมสีบนเธรดหลักแทน', error);
        worker?.terminate();
        worker = null;
        const rect = floodFill(image.data, SIDE, SIDE, point.x, point.y, color);
        result = rect && { rect, image };
      }
      if (result) {
        const { x, y, w, h } = result.rect;
        ctx.putImageData(result.image, 0, 0, x, y, w, h);
        busy = false;
        commit(result.rect);
      }
    } finally {
      busy = false;
      art.parentElement.dataset.busy = 'false';
      notify();
    }
  }

  // ---------- วงแสดงขนาดหัวแปรง ----------
  function showCursor(event) {
    const width = cursor.clientWidth, ratio = window.devicePixelRatio || 1;
    const pixels = Math.round(width * ratio);
    if (cursor.width !== pixels) cursor.width = cursor.height = pixels;
    overlay.setTransform(ratio, 0, 0, ratio, 0, 0);
    overlay.clearRect(0, 0, width, width);
    if (!event || event.pointerType === 'touch' || state.tool === 'bucket') return;
    const point = toPoint(event);
    const scale = width / SIDE;
    const base = state.tool === 'pencil' ? Math.max(1.5, state.size * .6) : state.tool === 'brush' ? state.size * 1.8 : state.size * 2;
    for (const [color, line] of [['#fff', 3], ['#17254d', 1.25]]) {
      overlay.strokeStyle = color;
      overlay.lineWidth = line;
      overlay.beginPath();
      overlay.arc(point.x * scale, point.y * scale, Math.max(2, (base * scale) / 2), 0, Math.PI * 2);
      overlay.stroke();
    }
  }

  // ---------- Pointer Events: เมาส์ นิ้ว และ stylus ----------
  art.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'pen') sawPen = true;
    if (busy || locked || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (active) {
      // ปากกาแตะขณะฝ่ามือกำลังวาดอยู่: จบเส้นเดิมแล้วให้ปากกาวาด
      if (event.pointerType !== 'pen' || active.pointerType !== 'touch') return;
      finish();
    }
    if (sawPen && event.pointerType === 'touch' && event.width > 40) return;
    event.preventDefault();
    const point = toPoint(event);
    if (state.tool === 'bucket') { bucket(point, state.color); return; }
    try { art.setPointerCapture(event.pointerId); } catch { /* pointer อาจถูกยกเลิกแล้ว */ }
    active = {
      pointerId: event.pointerId, pointerType: event.pointerType, tool: state.tool,
      color: state.tool === 'eraser' ? BACKGROUND : state.color,
      anchor: point, last: point, bounds: { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity },
    };
    dot(point);
  });
  art.addEventListener('pointermove', (event) => {
    showCursor(event);
    if (!active || event.pointerId !== active.pointerId) return;
    const events = event.getCoalescedEvents?.() ?? [];
    for (const e of events.length ? events : [event]) extend(toPoint(e));
  });
  const end = (event) => { if (active && event.pointerId === active.pointerId) finish(); };
  art.addEventListener('pointerup', end);
  art.addEventListener('pointercancel', end);
  art.addEventListener('lostpointercapture', end);
  art.addEventListener('pointerleave', () => showCursor(null));
  art.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    state,
    undo() { if (busy || locked || active) return; const e = history.undo(); if (e) apply(e, 'before'); },
    redo() { if (busy || locked || active) return; const e = history.redo(); if (e) apply(e, 'after'); },
    finish,
    /** โหลดภาพที่บันทึกไว้ (ไม่นับเป็นการแก้ไข) */
    load(image) {
      paper(ctx);
      ctx.drawImage(image, 0, 0, SIDE, SIDE);
      shadow.drawImage(art, 0, 0);
      history.clear();
      notify();
    },
    isBlank() {
      const data = new Uint32Array(ctx.getImageData(0, 0, SIDE, SIDE).data.buffer);
      return data.every((pixel) => pixel === 0xffffffff);
    },
    toBlob: () => new Promise((resolve, reject) => art.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('สร้างไฟล์ภาพไม่สำเร็จ'))), 'image/png')),
    get busy() { return busy || Boolean(active); },
    get version() { return version; },
    /** ล็อกระหว่างส่ง เพื่อให้ภาพบนจอตรงกับภาพที่ส่ง */
    set locked(value) { locked = value; },
    get historyLength() { return history.length; },
  };
}
