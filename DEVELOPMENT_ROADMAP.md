# DEVELOPMENT_ROADMAP — Santa's Christmas Wish

กติกา: จบแต่ละ Phase แล้ว **หยุดรอการอนุมัติ** ก่อนเริ่ม Phase ถัดไป

## Phase 0 — Project Planning (ตอนนี้)
- ตรวจโครงสร้างเดิม ✅ (ไม่แก้ไข/ลบไฟล์เดิม)
- เอกสาร 6 ฉบับ ✅ (ฉบับร่าง)
- **รอ:** ผู้ใช้ตรวจและตอบ D1–D7 ใน PROJECT_REQUIREMENTS.md

## Phase 1 — Repository & Cleanup
- ตามคำตอบ D1: สร้าง/เตรียม repo Frontend (public) และ repo Storage (private) — ถามก่อนทุกครั้ง
- ตามคำตอบ D5: ลบหรือย้ายไฟล์ Vercel/Resend ไป `legacy/` (ขออนุญาตรายไฟล์)
- ปรับ path ให้ Pages ใช้ sub-path ได้; เพิ่ม workflow deploy Pages
- สร้าง fine-grained token (ผู้ใช้ทำเอง) — ห้ามส่งค่า token ผ่านแชท/ไฟล์
- เกณฑ์ผ่าน: Frontend เปิดบน Pages ได้ (ยังส่งข้อมูลไม่ได้), repo สะอาด, ไม่มี secret

## Phase 2 — Backend Worker
- ทดสอบสมมติฐาน **[ต้องตรวจสอบ]** ให้จบ: CPU 10 ms กับ PNG จริง, สถานะโค้ดไฟล์ซ้ำ, ขนาดไฟล์สูงสุด
- สร้าง Worker: CORS, ตรวจ schema/PNG, idempotency, เขียนลง Storage repo (ทดสอบกับ repo ทดสอบแยก)
- Unit/integration test โดย mock GitHub API
- เกณฑ์ผ่าน: ทดสอบอัตโนมัติผ่าน และรันจริงกับ repo ทดสอบหนึ่งครั้ง

## Phase 3 — Integration & Protection
- ต่อ Frontend กับ Worker (แทน `email.js`), ปรับข้อความสถานะ/ลองใหม่
- Turnstile + rate limit + daily cap ตาม D3
- e2e: วาด → ส่ง → พบไฟล์ใน repo ทดสอบ; ทดสอบส่งซ้ำ, ออฟไลน์, ข้อผิดพลาด
- เกณฑ์ผ่าน: ทุกกรณีใน e2e ผ่านจริง รายงานผลตามจริง

## Phase 4 — Deploy & Handover
- ตั้ง secret ใน Cloudflare (ผู้ใช้เป็นผู้ใส่ค่า), deploy Worker, deploy Pages — **ขออนุมัติก่อน**
- ทดสอบ production หนึ่งรายการ แล้วลบรายการทดสอบด้วยความยินยอม
- คู่มือเจ้าของ: ดูคำขอ, หมุน token, ปิดรับคำขอฉุกเฉิน

## ความเสี่ยงหลัก
| ความเสี่ยง | แผนรับมือ |
|---|---|
| Pages ต้อง repo public บนแผน Free | D1 |
| CPU 10 ms ไม่พอสำหรับ PNG | วัดจริงใน Phase 2; ลดขนาดภาพ/ส่งผ่าน/แผน Paid (ถามก่อน) |
| ชนกันของ API เขียน | serialize/retry; พิจารณา Git Data API |
| Repo โตเร็ว/ถูกสแปม | Turnstile, rate limit, daily cap, ขนาด PNG สูงสุด |
| Token รั่ว | สิทธิ์ขั้นต่ำ, เก็บเป็น Worker secret, หมุนได้ |
