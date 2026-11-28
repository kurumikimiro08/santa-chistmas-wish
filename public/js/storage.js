// บันทึกงานในเครื่องผู้ใช้ด้วย IndexedDB
const DB_NAME = 'santa-wish';
const STORE = 'draft';

const withTimeout = (promise, ms, message) => {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
};

export async function openDraftStore(factory = globalThis.indexedDB, { opTimeoutMs = 5000 } = {}) {
  if (!factory) throw new Error('IndexedDB unavailable');
  const db = await withTimeout(new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  }), 4000, 'IndexedDB open timeout');
  db.onversionchange = () => db.close();

  // ทุกคำสั่งมีเวลาจำกัด เพราะ IndexedDB บางเครื่องค้างได้โดยไม่แจ้ง error
  const run = (mode, work) => {
    let tx;
    return withTimeout(new Promise((resolve, reject) => {
      tx = db.transaction(STORE, mode);
      const result = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(result?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('aborted'));
      if (mode === 'readwrite') tx.commit?.();
    }), opTimeoutMs, 'IndexedDB timeout').catch((error) => {
      try { tx?.abort(); } catch { /* จบไปแล้ว */ }
      throw error;
    });
  };

  return {
    get: (key) => run('readonly', (s) => s.get(key)),
    set: (key, value) => run('readwrite', (s) => s.put(value, key)),
    clear: () => run('readwrite', (s) => s.clear()),
  };
}

/** รวมการเปลี่ยนแปลงถี่ ๆ เป็นการบันทึกครั้งเดียว และเขียนทีละครั้งตามลำดับ */
export function createSaver(write, { delay = 300, maxWait = 1200, onState = () => {} } = {}) {
  let timer = null, dirty = false, since = 0, chain = Promise.resolve(), stopped = false;
  const run = () => {
    clearTimeout(timer);
    timer = null;
    since = 0;
    if (!dirty || stopped) return chain;
    dirty = false;
    chain = chain.then(async () => {
      if (stopped) return;
      try {
        await write();
        if (!stopped) onState(dirty ? 'saving' : 'saved');
      } catch (error) {
        console.warn('[save]', error);
        dirty = true; // จะลองใหม่เมื่อมีการเปลี่ยนแปลงครั้งต่อไป
        onState('error');
      }
    });
    return chain;
  };
  return {
    schedule() {
      if (stopped) return;
      dirty = true;
      onState('saving');
      clearTimeout(timer);
      // มีเพดานเวลารอ: ถึงจะแก้ต่อเนื่องไม่หยุด ก็ต้องได้บันทึกเป็นระยะ
      since ||= Date.now();
      timer = setTimeout(run, Math.max(0, Math.min(delay, since + maxWait - Date.now())));
    },
    flush: run,
    async stop() { stopped = true; clearTimeout(timer); await chain; },
  };
}
