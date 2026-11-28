import { $, $$ } from '../util.js';

export const PALETTE = [
  ['#17254d', 'น้ำเงินเข้ม'], ['#000000', 'ดำ'], ['#7b8294', 'เทา'], ['#ffffff', 'ขาว'],
  ['#c9364f', 'แดง'], ['#ff7a45', 'ส้ม'], ['#ffd23f', 'เหลือง'], ['#8a5a3b', 'น้ำตาล'],
  ['#1f6f54', 'เขียวเข้ม'], ['#69c36d', 'เขียวอ่อน'], ['#2f7de1', 'น้ำเงิน'], ['#7fd3f7', 'ฟ้า'],
  ['#7c4fbd', 'ม่วง'], ['#ee6fae', 'ชมพูเข้ม'], ['#ffc2d4', 'ชมพูอ่อน'], ['#ffd9b3', 'สีเนื้อ'],
];
const TOOL_KEYS = { p: 'pencil', b: 'brush', e: 'eraser', g: 'bucket' };

export function bindPaintUI(engine) {
  const swatches = $('#swatches'), custom = $('#custom-color'), size = $('#size');
  const sizes = { pencil: 10, brush: 18, eraser: 22, bucket: 10 };

  const preview = () => {
    const dot = $('.size__preview');
    dot.style.setProperty('--dot', `${Math.max(3, Math.min(44, engine.state.size * .5))}px`);
    dot.style.setProperty('--dot-color', engine.state.tool === 'eraser' ? '#ffffff' : engine.state.color);
    $('#size-value').textContent = engine.state.size;
  };
  const setColor = (color) => {
    engine.state.color = color;
    $$('.swatch', swatches).forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.color === color)));
    if (engine.state.tool === 'eraser') setTool('pencil');
    preview();
  };
  const setTool = (tool) => {
    engine.state.tool = tool;
    engine.state.size = sizes[tool];
    size.value = sizes[tool];
    size.disabled = tool === 'bucket';
    $$('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tool)));
    preview();
  };

  swatches.innerHTML = PALETTE.map(([color, name]) => `<button type="button" class="swatch" style="--c:${color}" data-color="${color}" aria-pressed="${color === engine.state.color}" aria-label="สี${name}" title="${name}"></button>`).join('');
  swatches.addEventListener('click', (event) => { const swatch = event.target.closest('.swatch'); if (swatch) setColor(swatch.dataset.color); });
  custom.addEventListener('input', () => setColor(custom.value));
  size.addEventListener('input', () => { engine.state.size = sizes[engine.state.tool] = Number(size.value); preview(); });
  $$('[data-tool]').forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));
  $('#undo').addEventListener('click', () => engine.undo());
  $('#redo').addEventListener('click', () => engine.redo());

  document.addEventListener('keydown', (event) => {
    const studio = $('#studio');
    if (studio.hidden || $('#confirm').open || !$('#reveal').hidden || event.target.closest?.('textarea, input[type="text"]')) return;
    const box = studio.getBoundingClientRect();
    if (box.top > innerHeight * .6) return; // ยังอ่านจดหมายอยู่
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    // event.code ทำให้ปุ่มลัดใช้ได้แม้เปิดแป้นพิมพ์ภาษาไทย
    const letter = event.code?.startsWith('Key') ? event.code.slice(3).toLowerCase() : key;
    if (command && letter === 'z') { event.preventDefault(); event.shiftKey ? engine.redo() : engine.undo(); }
    else if (command && letter === 'y') { event.preventDefault(); engine.redo(); }
    else if (!command && !event.altKey && TOOL_KEYS[letter]) setTool(TOOL_KEYS[letter]);
  });
  setTool('pencil');
}

export function updateHistoryButtons({ canUndo, canRedo }) {
  $('#undo').disabled = !canUndo;
  $('#redo').disabled = !canRedo;
}
