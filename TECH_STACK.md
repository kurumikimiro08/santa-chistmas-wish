# TECH_STACK — Santa's Christmas Wish

สถานะ: Phase 0 ร่าง (ยังไม่ได้ติดตั้งหรือเขียนอะไรเพิ่ม)

| ชั้น | เทคโนโลยี | หมายเหตุ |
|---|---|---|
| Frontend hosting | GitHub Pages | ต้อง repo public บนแผน Free; เว็บสาธารณะเสมอ |
| Frontend | HTML/CSS/ES modules (ไม่มี build step) | ของเดิมใน `public/` |
| Paint | Canvas 1200×1200, Pointer Events, flood fill ใน Web Worker, IndexedDB | ของเดิม |
| เสียง | Web Audio (สังเคราะห์) | ของเดิม |
| ฟอนต์ | Mali, Mitr (self-host ในโปรเจกต์) | ของเดิม |
| Backend | Cloudflare Workers (JavaScript/ES modules) | เสนอ JS ล้วนก่อน ให้เข้ากับโปรเจกต์ที่ไม่มี build; ถ้าอยากใช้ TypeScript ให้ตัดสินใจ |
| เครื่องมือ Worker | Wrangler (CLI) | Rate Limiting binding ต้อง Wrangler ≥ 4.36.0 |
| กันบอต | Cloudflare Turnstile (Free) | ตัดสินใจที่ D3 |
| จำกัดอัตรา | Workers Rate Limiting binding | ค่าประมาณแยกตามโลเคชัน; **[ต้องตรวจสอบ]** ใช้ได้บนแผน Free หรือไม่ |
| Storage | GitHub Private Repo ผ่าน REST API | Contents API (เริ่มต้น) หรือ Git Data API |
| สิทธิ์เขียน repo | Fine-grained PAT (หรือ GitHub App) | เก็บเป็น Worker secret เท่านั้น |
| CI/CD | GitHub Actions (deploy Pages) | **[ต้องตรวจสอบ]** โควตา/เงื่อนไข Actions บน repo public |
| ทดสอบ | `node --test` (unit), Playwright (e2e) | มีอยู่แล้ว ใช้ต่อได้ ปรับ mock จาก Resend เป็น GitHub API |
| AI Development | Claude | ตามข้อกำหนดข้อ 4 |

## ไม่ใช้
Vercel, Resend / ระบบอีเมล, ฐานข้อมูลภายนอก, Node server ถาวร

## ค่าใช้จ่ายที่คาดไว้
เป้าหมาย 0 บาทบนฟรีเทียร์ ความเสี่ยงที่อาจมีค่าใช้จ่าย: (1) แผน GitHub Pro/Team หากต้องการ Pages จาก repo private (2) แผน Workers Paid หากเกิน CPU 10 ms (3) โดเมนส่วนตัว — **ทุกข้อต้องถามผู้ใช้ก่อนดำเนินการ**

## ข้อกำหนดที่ยังไม่ได้ตรวจสอบ (ต้องยืนยันก่อน Phase 1)
- Rate Limiting binding บนแผน Free
- ขีดจำกัดของ GitHub Pages (ขนาดเว็บ/แบนด์วิดท์) — เอกสารที่ดึงมาไม่ได้ระบุ
- ขนาดไฟล์สูงสุดของ Contents API (PUT)
- พฤติกรรมสถานะโค้ดเมื่อสร้างไฟล์ซ้ำ
