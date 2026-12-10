# Audio

Optional background music. Nothing is required here — with `AUDIO_SRC = ""` the site plays a built-in soft music-box melody.

To use your own track:

1. Put a **royalty-free or properly licensed** instrumental file here (`.mp3`, `.m4a` or `.ogg`), e.g. `christmas.mp3`.
2. In `js/config.js` set `const AUDIO_SRC = "assets/audio/christmas.mp3";`.

Tips: keep it gentle and loop-friendly, under ~3 MB for fast mobile loading. Playback only starts when the visitor taps the music button (browser autoplay rules).
