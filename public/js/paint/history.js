/** ประวัติแบบเก็บเฉพาะบริเวณที่เปลี่ยน จำกัดทั้งจำนวนขั้นและหน่วยความจำ */
export function createHistory({ maxSteps = 30, maxBytes = 64 * 1024 * 1024 } = {}) {
  let past = [], future = [];
  const size = (e) => e.before.data.byteLength + e.after.data.byteLength;
  const total = () => [...past, ...future].reduce((sum, e) => sum + size(e), 0);
  return {
    push(entry) {
      past.push(entry);
      future = [];
      while (past.length > 1 && (past.length > maxSteps || total() > maxBytes)) past.shift();
    },
    undo() {
      const entry = past.pop();
      if (entry) future.push(entry);
      return entry ?? null;
    },
    redo() {
      const entry = future.pop();
      if (entry) past.push(entry);
      return entry ?? null;
    },
    clear() { past = []; future = []; },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    get length() { return past.length; },
    get bytes() { return total(); },
  };
}
