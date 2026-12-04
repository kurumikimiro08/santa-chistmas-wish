# SYSTEM_ARCHITECTURE — Santa's Christmas Wish

สถานะ: Phase 0 ร่างเพื่อตรวจสอบ (ไม่มีโค้ดใหม่/ไม่ Deploy)

## 1. ภาพรวม

```
ผู้เยี่ยมชม (เบราว์เซอร์)
   │  โหลดหน้าเว็บ (static)
   ▼
GitHub Pages  ── Frontend (HTML/CSS/JS, public)
   │
   │  POST /api/submit  (JSON: requestId, reason, png base64, Turnstile token)
   ▼
Cloudflare Worker  ── ตรวจสอบ + จำกัดอัตรา + เขียนไฟล์
   │
   │  GitHub REST API (token เก็บเป็น Worker secret)
   ▼
GitHub Private Repo  ── requests/YYYY/MM/<requestId>/{drawing.png, request.json}
```

## 2. คอมโพเนนต์

### 2.1 Frontend (GitHub Pages)
- โค้ดเดิมใน `public/` ใช้ต่อได้ ไม่ต้อง build
- ต้องแก้ใน Phase 1: `public/js/email.js` เปลี่ยนเป็นโมดูลส่งไป Worker (URL ของ Worker ตั้งผ่านค่า config สาธารณะ ไม่ใช่ secret)
- Pages ให้บริการภายใต้ sub-path (`/<repo>/`) → ต้องตรวจ path ของ asset ใน Phase 1 ให้เป็น relative
- **ข้อจำกัด:** เว็บเป็นสาธารณะเสมอ; Free plan ต้องใช้ repo public (ดู D1)

### 2.2 Backend (Cloudflare Worker)
หน้าที่ตามลำดับ:
1. ตรวจ `Origin` ตรงกับ origin ของ Pages (CORS แบบ allowlist) และตอบ preflight
2. ตรวจ Content-Type และขนาด body ก่อนอ่าน
3. Rate limit ตาม IP (ดู §5)
4. ตรวจ Turnstile token กับ Cloudflare (ถ้าเปิดใช้, D3)
5. ตรวจ schema: `requestId` เป็น UUID, `reason` ความยาว ≤ ขีดจำกัด, PNG เป็น Base64 ที่ถอดแล้วขึ้นต้นด้วย PNG signature และ IHDR ขนาด 1200×1200
6. เขียนไฟล์ลง Private Repo (ดู §3)
7. ตอบ JSON `{ ok, requestId, duplicate? }` โดยไม่เปิดเผยรายละเอียดภายใน

### 2.3 Storage (GitHub Private Repo, repo แยกจาก Frontend)
โครงสร้าง:
```
requests/
  2026/12/
    <requestId>/
      drawing.png
      request.json      # { requestId, reason, createdAt, userAgent?, schemaVersion }
```
- `request.json` ไม่เก็บ IP ดิบ (ดู SECURITY_POLICY)
- เจ้าของดูรายการผ่านเว็บ GitHub หรือ `git clone`

## 3. ขั้นตอนการบันทึก (ทางเลือก)
| วิธี | ข้อดี | ข้อเสีย |
|---|---|---|
| A. Contents API: PUT 2 ครั้ง (png, json) | ง่าย | 2 commit/คำขอ; อาจล้มกลางคัน (มี png ไม่มี json) |
| B. Git Data API: blob→tree→commit→ref | 1 commit/คำขอ เป็น atomic | หลาย subrequest; ต้องจัดการ ref update ชนกัน |
| **แนะนำสำหรับเริ่ม** | A โดยเขียน `drawing.png` ก่อน แล้ว `request.json` เป็นตัว "ปิดงาน" | ต้องมีการ retry ที่ปลอดภัย |

Idempotency: path ขึ้นกับ `requestId` → ถ้า `request.json` มีอยู่แล้ว ถือว่าซ้ำและตอบสำเร็จ (`duplicate: true`)
**[ต้องตรวจสอบ]** สถานะโค้ดที่แน่ชัดเมื่อสร้างไฟล์ที่มีอยู่แล้วโดยไม่ส่ง `sha` (เอกสารระบุ 409/422 ไว้แต่ไม่ผูกกับกรณีนี้) → ต้องทดสอบจริงใน Phase 2
**[ต้องตรวจสอบ]** ขนาดไฟล์สูงสุดของ endpoint นี้ (เอกสารไม่ระบุ) → ต้องวัดขนาด PNG จริง และตั้ง cap

เพราะเอกสารเตือนว่าการเรียก Contents API ที่ชนกันอาจเกิด error → Worker ต้อง serialize การเขียนต่อ repo (เช่น retry พร้อม backoff หรือใช้ Durable Object เป็นคิว ถ้าจำเป็น)

## 4. ขีดจำกัดแพลตฟอร์มและผลต่อการออกแบบ
| ขีดจำกัด (ยืนยันแล้ว) | ผลต่อการออกแบบ |
|---|---|
| Worker Free: CPU 10 ms/request | การถอดรหัส Base64 และ parse JSON ของ PNG ขนาดหลาย MB อาจใกล้เพดาน **[ต้องตรวจสอบโดยวัดจริง]** → ลดขนาด PNG ฝั่ง client, ส่ง Base64 ผ่านไปโดยไม่ถอดทั้งก้อน (ตรวจเฉพาะ header), หรือพิจารณาแผน Paid (ต้องถามก่อน) |
| Worker Free: 100,000 request/วัน | เกินพอสำหรับเว็บคริสต์มาสส่วนตัว; ถ้าเกินจะตอบ error 1027 |
| Worker: subrequest 50/request | วิธี A ใช้ ~2–4, วิธี B ~5–6 → ไม่เป็นปัญหา |
| GitHub Pages: repo public บนแผน Free | ดู D1 |

## 5. การป้องกันการละเมิด
- Turnstile ฟรีและไม่จำกัดจำนวน verification → ใช้กันบอต
- Rate Limiting binding นับแยกตามโลเคชันและเป็นค่าประมาณ ไม่ใช่เพดานเด็ดขาดทั่วโลก; **[ต้องตรวจสอบ]** ว่าใช้บนแผน Free ได้หรือไม่
- ทางเลือกที่เข้มกว่า: Durable Object ทำ limiter (อาจมีค่าใช้จ่าย **[ต้องตรวจสอบ]**)
- ข้อเสนอ: จำกัดจำนวนคำขอรวมต่อวัน (daily cap) เพื่อกัน repo โตผิดปกติ

## 6. การจัดการความล้มเหลว
| สถานการณ์ | พฤติกรรม |
|---|---|
| GitHub API ล่ม/ชน (409) | Worker retry จำกัดครั้ง แล้วตอบ 503; client ลองใหม่ด้วย `requestId` เดิม |
| Rate limit ทั้งของเรา/GitHub | ตอบ 429 พร้อม `Retry-After`; client แสดงข้อความภาษาไทย |
| บันทึก png สำเร็จแต่ json ไม่สำเร็จ | ส่งซ้ำด้วย requestId เดิม → เขียน json ต่อ ไม่ซ้ำรายการ |
| Worker ไม่ตอบ | client เก็บภาพใน IndexedDB ไว้ ไม่ลบจนกว่าจะสำเร็จ |

## 7. สภาพแวดล้อม
| | Local | Production |
|---|---|---|
| Frontend | static server | GitHub Pages |
| Worker | `wrangler dev` | Cloudflare Workers |
| Storage | repo ทดสอบแยก (ไม่ใช้ repo จริง) | Private repo จริง |

## 8. การเปลี่ยนผ่านจากของเดิม
ไฟล์ที่ผูกกับ Vercel/Resend: `api/send.js`, `lib/*`, `vercel.json`, `scripts/dev-server.js`, `tests/api.test.js`, `docs/deploy-vercel.md`, `docs/resend-setup.md`, `.env.example`, `README.md` (บางส่วน)
**ยังไม่แตะ** — ใน Phase 1 จะขออนุญาตก่อนว่าจะลบหรือย้ายไป `legacy/` (D5)
