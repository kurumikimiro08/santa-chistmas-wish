# Santa's Christmas Wish 🎄

จดหมายคริสต์มาสแบบอินเทอร์แอคทีฟ — เปิดซอง แกะตราประทับ อ่านจดหมาย แล้ววาดรูปส่งกลับทาง Messenger
An interactive Christmas letter: find the envelope under the tree, break the wax seal, read the letter, draw a picture and send it back through Messenger.

Static site only — **HTML + CSS + vanilla JavaScript**, hosted on **GitHub Pages**. No backend, database, framework, external API or upload. The site never collects or stores drawings.

## 1. ตั้งค่าลิงก์ Messenger / Configure the Messenger link (required)

Open `js/config.js` and replace the placeholder:

```js
const MESSENGER_URL = "https://m.me/YOUR_FACEBOOK_USERNAME";
```

- Use your Facebook username: `facebook.com/<username>` → `https://m.me/<username>`.
- Accepted hosts: `m.me`, `messenger.com`, `facebook.com`, `fb.com` (HTTPS only).
- Until a valid link is set, the button shows a friendly "not set yet" note instead of opening a wrong page. The second method (return to your existing chat) always works.

## 2. แก้ข้อความจดหมาย / Edit the letter

Also in `js/config.js` → `LETTER`. Plain text, one string per paragraph.
**`PERSONAL_MESSAGE` is a neutral placeholder — replace it with your own words before sharing.**
The envelope text (`ถึงคุณแฟน` / `ซานต้าคุง`) is in `index.html`.

## 3. เพลง / Music

- Music is optional and **never starts by itself** — the visitor taps the note button (top-right).
- By default it plays a soft music-box version of *Silent Night* (public-domain tune) generated in the browser, so no audio file is needed.
- To use your own track, put a royalty-free/licensed file in `assets/audio/` and set `AUDIO_SRC = "assets/audio/your-file.mp3"` in `js/config.js`. If the file is missing or can't play, the built-in melody is used instead. Details: `assets/audio/README.md`.

## 4. Deploy with GitHub Pages

1. Push the branch you want to publish (e.g. merge `rebuild` into `main`).
2. GitHub → **Settings → Pages** → *Build and deployment* → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → Save.
3. The site appears at `https://<username>.github.io/<repository>/` after a minute or two.

All asset paths are relative, so it works under the repository sub-path.

**Private repositories:** GitHub Pages on a private repository requires a paid GitHub plan (e.g. Pro/Team). On a Free plan the repository must be public for Pages to work — only change visibility if you decide to; nothing here does it for you.

## Structure

```
index.html            page structure + SVG scene
css/style.css         fonts, scene, envelope, letter, UI, reduced-motion
js/config.js          Messenger URL, music, letter text   ← edit this
js/main.js            stages (scene → focus → opening → reading), seal, music, reveals
assets/fonts/         Mali (Thai/Latin, SIL OFL — see Mali-OFL-LICENSE.txt)
assets/audio/         optional music
```

## Accessibility & performance

Semantic buttons with labels, full keyboard flow (Tab → Enter/Space on the envelope, then the seal), visible focus rings, `prefers-reduced-motion` support (no snow, near-instant transitions), CSS-driven animation, animations paused while the scene is blurred.

## Run locally

Open `index.html` in a browser, or serve the folder (`python3 -m http.server`) and visit `http://localhost:8000/`.

---
เวอร์ชันเดิม (Vercel + Resend) ยังอยู่ในประวัติ Git: commit `547de29` และ `b39d41b`
