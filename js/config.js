/* ==========================================================================
   Santa's Christmas Wish — configuration
   Everything you are likely to edit lives in this file.
   ========================================================================== */

/* --------------------------------------------------------------------------
   1) MESSENGER LINK  (required before you share the site)
   --------------------------------------------------------------------------
   Replace the placeholder below with the link to your Messenger chat.
   The easiest format is:   https://m.me/YOUR_FACEBOOK_USERNAME
   (find your username at facebook.com → your profile → the text after
   facebook.com/ in the address bar).

   Accepted hosts: m.me, messenger.com, facebook.com, fb.com
   Anything else (or the placeholder) is ignored safely: the button shows a
   friendly "link not set yet" note instead of opening a wrong page.
   -------------------------------------------------------------------------- */
const MESSENGER_URL = "YOUR_MESSENGER_URL";

/* --------------------------------------------------------------------------
   2) MUSIC  (optional)
   --------------------------------------------------------------------------
   Leave AUDIO_SRC empty ("") to use the built-in soft music-box melody
   (Silent Night, a public-domain tune, generated in the browser — no file).

   To use your own royalty-free / licensed track instead, put the file in
   assets/audio/ and set the path, e.g.  "assets/audio/christmas.mp3"
   -------------------------------------------------------------------------- */
const AUDIO_SRC = "";
const AUDIO_VOLUME = 0.35; // 0 – 1, kept gentle on purpose

/* --------------------------------------------------------------------------
   3) LETTER TEXT
   --------------------------------------------------------------------------
   Plain text only (no HTML). Each string in a list becomes one paragraph.
   >>> PERSONAL_MESSAGE is a PLACEHOLDER — replace it with your own words. <<<
   -------------------------------------------------------------------------- */
const LETTER = {
  greeting: "สุขสันต์วันคริสต์มาสนะ คุณแฟน",

  // TODO: replace with your own heartfelt message (these are neutral defaults).
  PERSONAL_MESSAGE: [
    "ซานต้าคุงแอบเอาจดหมายฉบับนี้มาวางไว้ใต้ต้นคริสต์มาส เพื่อส่งถึงคุณแฟนคนเดียวเลย",
    "ขอให้คริสต์มาสนี้เป็นวันที่อบอุ่น ใจฟู และมีรอยยิ้มเยอะ ๆ นะ",
  ],

  invitation: {
    title: "ภารกิจพิเศษจากซานต้า",
    lead: "ซานต้าอยากเชิญคุณแฟนมาวาดรูปให้หน่อยนะ",
    paragraphs: [
      "จะวาดอะไรก็ได้ที่อยากวาดเลย จะเป็นต้นคริสต์มาส สิ่งที่ชอบ หรืออะไรก็ตามที่ผุดขึ้นมาในใจ",
      "ไม่ต้องสวยเป๊ะ ไม่ต้องเก่งก็ได้ ความตั้งใจและความเป็นตัวเธอสำคัญกว่าฝีมือเสมอ",
      "วาดบนกระดาษแล้วถ่ายรูป หรือวาดในแอปบนมือถือก็ได้ พอวาดเสร็จแล้วก็ส่งกลับมาให้ซานต้าทาง Messenger นะ",
    ],
  },

  messenger: {
    buttonLabel: "Send via Messenger",
    buttonSub: "เปิดแชท Messenger แล้วส่งรูปที่วาดได้เลย",
    chatNote: "Or return to our existing conversation and send your drawing there.",
    chatNoteThai: "หรือกลับไปที่แชทเดิมของเรา แล้วส่งรูปที่วาดไว้ตรงนั้นได้เลย",
    notConfigured: "ยังไม่ได้ตั้งค่าลิงก์ Messenger — กลับไปที่แชทเดิมของเราแทนได้เลยนะ",
  },

  closing: "ขอให้คริสต์มาสนี้อบอุ่นและเต็มไปด้วยความสุข Merry Christmas!",
  signature: "ซานต้าคุง",
};
