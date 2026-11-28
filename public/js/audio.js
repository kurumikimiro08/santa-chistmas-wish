// เสียงทั้งหมดสังเคราะห์ด้วย Web Audio ทำนองแต่งขึ้นใหม่สำหรับเว็บนี้ ไม่มีไฟล์เพลงจากภายนอก
const KEY = 'santa-wish:sound';
const DEFAULTS = { music: true, volume: 30, sfx: true };

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return {
      music: typeof saved?.music === 'boolean' ? saved.music : DEFAULTS.music,
      volume: Number.isFinite(saved?.volume) ? Math.min(100, Math.max(0, saved.volume)) : DEFAULTS.volume,
      sfx: typeof saved?.sfx === 'boolean' ? saved.sfx : DEFAULTS.sfx,
    };
  } catch {
    return { ...DEFAULTS };
  }
}
const store = (settings) => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* โหมดส่วนตัวอาจเขียนไม่ได้ */ } };

const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);
// จังหวะวอลทซ์ 3/4: [คอร์ด, ทำนอง [โน้ต, จังหวะเริ่ม, ความยาว]]
const C = [48, 55, 64], F = [53, 57, 65], G = [55, 59, 62], Am = [57, 60, 64], Em = [52, 59, 67], Dm = [50, 57, 65];
const SONG = [
  [C, [[76, 0, 1], [79, 1, 1], [84, 2, 1]]], [Am, [[83, 0, 2], [81, 2, 1]]], [F, [[81, 0, 1], [77, 1, 1], [81, 2, 1]]], [G, [[79, 0, 3]]],
  [C, [[76, 0, 1], [79, 1, 1], [84, 2, 1]]], [Em, [[86, 0, 2], [83, 2, 1]]], [F, [[84, 0, 1], [81, 1, 1], [77, 2, 1]]], [G, [[79, 0, 3]]],
  [Am, [[81, 0, 1.5], [83, 1.5, .5], [84, 2, 1]]], [Em, [[83, 0, 1], [79, 1, 2]]], [F, [[77, 0, 1], [81, 1, 1], [84, 2, 1]]], [C, [[79, 0, 2], [76, 2, 1]]],
  [Dm, [[77, 0, 1], [81, 1, 1], [79, 2, 1]]], [G, [[74, 0, 1], [79, 1, 1], [83, 2, 1]]], [C, [[84, 0, 3]]], [C, []],
];
const BEAT = 60 / 84;

export function createAudio() {
  const settings = loadSettings();
  let ctx = null, master, musicGain, sfxGain, timer = 0, bar = 0, nextBar = 0;
  const lastPlayed = {};

  const musicLevel = () => (settings.music ? (settings.volume / 100) * .55 : 0);

  function tone(bus, { f, at, length, level, type = 'sine', attack = .01 }) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + length + .05);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }
  function musicBox(note, at, level) {
    tone(musicGain, { f: freq(note), at, length: 2.2, level, type: 'sine' });
    tone(musicGain, { f: freq(note) * 3.01, at, length: .5, level: level * .12 });
  }
  function schedule() {
    while (nextBar < ctx.currentTime + 1.2) {
      const [chord, melody] = SONG[bar % SONG.length];
      musicBox(chord[0], nextBar, .13);
      musicBox(chord[1], nextBar + BEAT, .06);
      musicBox(chord[2], nextBar + BEAT * 2, .06);
      chord.forEach((nt) => tone(musicGain, { f: freq(nt), at: nextBar, length: BEAT * 3.2, level: .025, type: 'triangle', attack: .6 }));
      melody.forEach(([nt, beat]) => musicBox(nt, nextBar + beat * BEAT, .2));
      nextBar += BEAT * 3;
      bar++;
    }
  }
  function syncMusic() {
    if (!ctx) return;
    musicGain.gain.setTargetAtTime(musicLevel(), ctx.currentTime, .25);
    const shouldPlay = settings.music && settings.volume > 0 && !document.hidden;
    if (shouldPlay && !timer) {
      nextBar = ctx.currentTime + .15;
      schedule();
      timer = setInterval(schedule, 300);
    } else if (!shouldPlay && timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function noise(at, { length, level, from, to, q = .8 }) {
    const frames = Math.ceil(ctx.sampleRate * length);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (.55 + .45 * Math.sin(i / 380));
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + length * .25);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(filter).connect(gain).connect(sfxGain);
    source.start(at);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
  const bellAt = (at, note, level) => [[1, 1], [2.76, .45], [5.4, .2]].forEach(([ratio, amp]) => tone(sfxGain, { f: freq(note) * ratio, at, length: 1.3 / ratio ** .4, level: level * amp, attack: .004 }));
  const EFFECTS = {
    bell: (t) => [0, .13, .26].forEach((d, i) => bellAt(t + d, [88, 91, 95][i], .16)),
    paper: (t) => { noise(t, { length: .35, level: .22, from: 2600, to: 1400 }); noise(t + .22, { length: .3, level: .14, from: 3400, to: 2000 }); },
    envelope: (t) => { noise(t, { length: .9, level: .25, from: 700, to: 3600 }); noise(t + .55, { length: .45, level: .12, from: 3000, to: 1500 }); },
    seal: (t) => { tone(sfxGain, { f: 150, at: t, length: .22, level: .35 }); noise(t, { length: .09, level: .3, from: 1800, to: 700, q: 2 }); },
    sparkle: (t) => [96, 100, 103, 108, 105, 112].forEach((nt, i) => tone(sfxGain, { f: freq(nt), at: t + i * .075, length: .55, level: .07 })),
    box: (t) => { noise(t, { length: .7, level: .22, from: 300, to: 2800 }); [72, 76, 79, 84, 88].forEach((nt, i) => bellAt(t + .25 + i * .1, nt, .13)); },
  };

  /** เรียกได้เฉพาะหลังผู้ใช้แตะหรือกดปุ่ม ตามกติกา autoplay ของเบราว์เซอร์ */
  function unlock() {
    try {
      if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ctx = new Context();
        master = ctx.createDynamicsCompressor();
        master.connect(ctx.destination);
        musicGain = ctx.createGain();
        musicGain.gain.value = 0;
        musicGain.connect(master);
        sfxGain = ctx.createGain();
        sfxGain.gain.value = .5;
        sfxGain.connect(master);
      }
      if (ctx.state !== 'running') ctx.resume().then(syncMusic).catch(() => {});
      syncMusic();
    } catch (error) {
      console.warn('[audio]', error);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { syncMusic(); ctx.suspend().catch(() => {}); } else ctx.resume().then(syncMusic).catch(() => {});
  });

  return {
    settings,
    unlock,
    play(name) {
      if (!ctx || !settings.sfx || ctx.state !== 'running') return;
      const now = performance.now();
      if (now - (lastPlayed[name] ?? -1e9) < 350) return; // กันเสียงเดิมซ้อนกัน
      lastPlayed[name] = now;
      try { EFFECTS[name]?.(ctx.currentTime + .02); } catch (error) { console.warn('[audio]', error); }
    },
    set(patch) { Object.assign(settings, patch); store(settings); syncMusic(); },
    get state() { return { context: ctx?.state ?? 'none', musicPlaying: Boolean(timer) }; },
  };
}
