/* ==========================================================================
   Santa's Christmas Wish — behaviour
   Stages:  scene → focus → opening → reading   (replay returns to scene)
   Depends on js/config.js (MESSENGER_URL, AUDIO_SRC, AUDIO_VOLUME, LETTER).
   ========================================================================== */
(function () {
  "use strict";

  const body = document.body;
  const byId = (id) => document.getElementById(id);

  const app = byId("app");
  const envelopeWrap = byId("envelopeWrap");
  const env = byId("env");
  const envelopeButton = byId("envHit");
  const sealButton = byId("seal");
  const hint = byId("hint");
  const reader = byId("reader");
  const paper = byId("paper");
  const replayButton = byId("replayBtn");
  const musicButton = byId("musicBtn");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reducedMotion.matches ? Math.min(ms, 80) : ms));

  const HINTS = {
    scene: "แตะซองจดหมายเพื่อเปิดดู",
    focus: "แตะตราประทับสีแดงเพื่อเปิด",
  };

  let stage = "scene";

  function setStage(next) {
    stage = next;
    body.dataset.stage = next;
    hint.textContent = HINTS[next] || "";
  }

  /* ---------- Snow (created once, animated purely with CSS) ------------- */
  function createSnow() {
    const container = byId("snow");
    const flakeCount = window.innerWidth < 600 ? 26 : 44;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < flakeCount; i++) {
      const flake = document.createElement("i");
      flake.style.cssText =
        "--x:" + (Math.random() * 100).toFixed(1) + "%;" +
        "--s:" + (2 + Math.random() * 4).toFixed(1) + "px;" +
        "--o:" + (0.35 + Math.random() * 0.55).toFixed(2) + ";" +
        "--t:" + (9 + Math.random() * 10).toFixed(1) + "s;" +
        "--dl:-" + (Math.random() * 18).toFixed(1) + "s;" +
        "--dx:" + ((Math.random() * 2 - 1) * 60).toFixed(0) + "px";
      fragment.appendChild(flake);
    }
    container.appendChild(fragment);
  }

  /* ---------- Envelope: move to the centre of the screen ---------------- */
  function placeEnvelopeAtCentre() {
    const width = envelopeWrap.offsetWidth;
    const height = envelopeWrap.offsetHeight;
    const currentCentreX = envelopeWrap.offsetLeft + width / 2;
    const currentCentreY = envelopeWrap.offsetTop + height / 2;

    const viewWidth = app.clientWidth;
    const viewHeight = app.clientHeight;
    // The opened letter rises above the envelope, so keep the whole thing on screen.
    const targetWidth = Math.min(viewWidth * 0.88, 440, (viewHeight * 0.85) / 0.98);
    const targetHeight = (targetWidth * 2) / 3;

    envelopeWrap.style.setProperty("--fx", viewWidth / 2 - currentCentreX + "px");
    envelopeWrap.style.setProperty("--fy", viewHeight / 2 + targetHeight * 0.12 - currentCentreY + "px");
    envelopeWrap.style.setProperty("--fs", (targetWidth / width).toFixed(3));
  }

  async function focusEnvelope() {
    if (stage !== "scene") return;
    placeEnvelopeAtCentre();
    setStage("focus");
    await wait(1400);
    if (stage !== "focus") return;
    sealButton.disabled = false;
    sealButton.tabIndex = 0;
    sealButton.focus({ preventScroll: true });
  }

  async function openEnvelope() {
    if (stage !== "focus" || sealButton.disabled) return;
    sealButton.disabled = true;
    setStage("opening");
    env.classList.add("is-open");
    await wait(2100);
    showLetter();
  }

  function showLetter() {
    setStage("reading");
    reader.scrollTop = 0;
    watchReveals();
    paper.focus({ preventScroll: true });
  }

  async function replay() {
    // Reset the envelope instantly while it is hidden, then bring the scene back.
    env.classList.add("is-resetting");
    env.classList.remove("is-open");
    void env.offsetWidth;
    env.classList.remove("is-resetting");
    sealButton.disabled = true;
    sealButton.tabIndex = -1;
    setStage("scene");
    envelopeButton.focus({ preventScroll: true });
    await wait(1100);
    if (stage === "scene") {
      reader.scrollTop = 0;
      stopWatchingReveals();
    }
  }

  /* ---------- Letter content (from config.js) --------------------------- */
  function addParagraph(parent, text, index) {
    const p = document.createElement("p");
    p.textContent = text;
    if (typeof index === "number") {
      p.className = "reveal";
      p.style.setProperty("--i", String(index));
    }
    parent.appendChild(p);
  }

  function fillLetter() {
    const letter = typeof LETTER !== "undefined" ? LETTER : {};
    const messenger = letter.messenger || {};
    const invitation = letter.invitation || {};

    byId("letterTitle").textContent = letter.greeting || "";

    const letterBody = byId("letterBody");
    (letter.PERSONAL_MESSAGE || []).forEach((text, i) => addParagraph(letterBody, text, i));

    byId("inviteTitle").textContent = invitation.title || "";
    byId("inviteLead").textContent = invitation.lead || "";
    const inviteBody = byId("inviteBody");
    (invitation.paragraphs || []).forEach((text) => addParagraph(inviteBody, text));

    byId("messengerLabel").textContent = messenger.buttonLabel || "Send via Messenger";
    byId("messengerSub").textContent = messenger.buttonSub || "";
    byId("chatNoteTh").textContent = messenger.chatNoteThai || "";
    byId("chatNoteEn").textContent = messenger.chatNote || "";

    byId("closingText").textContent = letter.closing || "";
    byId("signature").textContent = letter.signature || "";
  }

  /* ---------- Scroll reveals -------------------------------------------- */
  let revealObserver = null;

  function watchReveals() {
    const items = reader.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    stopWatchingReveals();
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { root: reader, threshold: 0.12 }
    );
    items.forEach((el) => revealObserver.observe(el));
  }

  function stopWatchingReveals() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    reader.querySelectorAll(".reveal.is-visible").forEach((el) => el.classList.remove("is-visible"));
  }

  /* ---------- Messenger button ------------------------------------------ */
  const ALLOWED_MESSENGER_HOSTS = [
    "m.me", "www.m.me", "messenger.com", "www.messenger.com",
    "facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com",
  ];

  function safeMessengerUrl(rawUrl) {
    try {
      const url = new URL(String(rawUrl).trim());
      if (url.protocol !== "https:") return null;
      return ALLOWED_MESSENGER_HOSTS.includes(url.hostname.toLowerCase()) ? url.href : null;
    } catch (error) {
      return null;
    }
  }

  function setupMessengerButton() {
    const button = byId("messengerBtn");
    const alertBox = byId("messengerAlert");
    const letter = typeof LETTER !== "undefined" ? LETTER : {};
    const message = (letter.messenger && letter.messenger.notConfigured) || "";
    const url = safeMessengerUrl(typeof MESSENGER_URL !== "undefined" ? MESSENGER_URL : "");

    if (url) {
      button.href = url;
      return;
    }
    button.setAttribute("aria-disabled", "true");
    button.addEventListener("click", (event) => {
      event.preventDefault();
      alertBox.textContent = message;
      alertBox.hidden = false;
    });
  }

  /* ---------- Music ------------------------------------------------------ */
  const targetVolume = typeof AUDIO_VOLUME === "number" ? Math.min(Math.max(AUDIO_VOLUME, 0), 1) : 0.35;

  let activeFade = null; // only one fade runs at a time; a new one replaces the old

  function fade(from, to, durationMs, apply, done) {
    clearInterval(activeFade);
    const steps = 20;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      apply(from + ((to - from) * step) / steps);
      if (step >= steps) {
        clearInterval(timer);
        if (done) done();
      }
    }, durationMs / steps);
    activeFade = timer;
  }

  /* Built-in fallback: "Silent Night" (public domain) as a soft music box. */
  const musicBox = (function () {
    const NOTE = { C4: 261.63, D4: 293.66, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46 };
    const E4 = 329.63;
    const SECONDS_PER_UNIT = 0.42;
    const MELODY = [
      ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["D5", 2], ["D5", 1], ["B4", 3],
      ["C5", 2], ["C5", 1], ["G4", 3],
      ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1],
      ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1],
      ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
      ["D5", 2], ["D5", 1], ["F5", 1.5], ["D5", 0.5], ["B4", 1],
      ["C5", 3], ["E5", 3],
      ["C5", 1], ["G4", 1], ["E4", 1], ["G4", 1.5], ["F4", 0.5], ["D4", 1],
      ["C4", 6],
    ];
    const PASS_SECONDS = MELODY.reduce((sum, note) => sum + note[1], 0) * SECONDS_PER_UNIT;

    let context = null;
    let master = null;
    let nextPassTimer = null;

    function frequencyOf(name) {
      return name === "E4" ? E4 : NOTE[name];
    }

    function ring(frequency, startTime, units) {
      const length = Math.max(units * SECONDS_PER_UNIT, 0.9) + 1.1;
      [[1, 0.5], [2, 0.14]].forEach(([multiple, level]) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency * multiple;
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(level, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + length);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.start(startTime);
        oscillator.stop(startTime + length + 0.05);
      });
    }

    function schedulePass() {
      let time = context.currentTime + 0.15;
      MELODY.forEach(([name, units]) => {
        ring(frequencyOf(name), time, units);
        time += units * SECONDS_PER_UNIT;
      });
      nextPassTimer = setTimeout(schedulePass, (PASS_SECONDS + 3) * 1000);
    }

    return {
      supported: !!(window.AudioContext || window.webkitAudioContext),
      start() {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        if (context.state === "suspended") context.resume();
        const gainNode = master;
        fade(0, targetVolume * 0.55, 1500, (value) => { gainNode.gain.value = value; });
        schedulePass();
      },
      stop() {
        clearTimeout(nextPassTimer);
        const closing = context;
        const gainNode = master;
        context = null;
        master = null;
        if (!closing) return;
        fade(gainNode.gain.value, 0, 600, (value) => { gainNode.gain.value = value; }, () => closing.close());
      },
    };
  })();

  let musicPlaying = false;
  let audioFile = null;
  let usingFile = false;

  function updateMusicButton() {
    musicButton.setAttribute("aria-pressed", String(musicPlaying));
    musicButton.setAttribute("aria-label", musicPlaying ? "ปิดเพลงคริสต์มาส" : "เปิดเพลงคริสต์มาส");
  }

  async function startMusic() {
    usingFile = false;
    if (typeof AUDIO_SRC === "string" && AUDIO_SRC.trim()) {
      try {
        audioFile = audioFile || new Audio(AUDIO_SRC);
        audioFile.loop = true;
        audioFile.volume = 0;
        await audioFile.play();
        usingFile = true;
        fade(0, targetVolume, 1500, (value) => { audioFile.volume = value; });
        return true;
      } catch (error) {
        audioFile = null; // missing or unsupported file → use the built-in melody
      }
    }
    if (musicBox.supported) {
      musicBox.start();
      return true;
    }
    return false;
  }

  function stopMusic() {
    if (usingFile && audioFile) {
      const playing = audioFile;
      fade(playing.volume, 0, 600, (value) => { playing.volume = Math.max(value, 0); }, () => playing.pause());
    } else {
      musicBox.stop();
    }
  }

  async function toggleMusic() {
    if (musicPlaying) {
      stopMusic();
      musicPlaying = false;
    } else {
      musicPlaying = await startMusic();
    }
    updateMusicButton();
  }

  /* ---------- Wire everything up ---------------------------------------- */
  function init() {
    createSnow();
    fillLetter();
    setupMessengerButton();
    setStage("scene");

    envelopeButton.addEventListener("click", focusEnvelope);
    sealButton.addEventListener("click", openEnvelope);
    replayButton.addEventListener("click", replay);
    musicButton.addEventListener("click", toggleMusic);

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (stage === "focus" || stage === "opening") placeEnvelopeAtCentre();
      }, 120);
    });
  }

  init();
})();
