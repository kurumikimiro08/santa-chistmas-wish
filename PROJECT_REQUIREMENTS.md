# PROJECT_REQUIREMENTS — Santa's Christmas Wish

สถานะ: **Phase 0 (ร่างเพื่อตรวจสอบ) — ยังไม่มีการเขียนโค้ดใหม่และยังไม่ Deploy**
วันที่: 2026-12-04

> เอกสารนี้แทนที่แผนเดิม (Vercel + Resend + อีเมล) ที่ถูกยกเลิกแล้ว
> ข้อความที่ติดป้าย **[ต้องตรวจสอบ]** คือข้อเท็จจริงที่ยังไม่ได้ยืนยันจากเอกสารทางการ

## 1. เป้าหมาย
เว็บไซต์คริสต์มาสภาษาไทยแบบหน้าเดียว ผู้เยี่ยมชมอ่านจดหมายจากซานต้า วาดภาพคำขอพร (แอปวาดรูปแบบ Paint) เขียนเหตุผล แล้วกดส่ง
ระบบต้องบันทึก **ภาพ PNG + ข้อมูลคำขอ** ลง GitHub Private Repository โดยอัตโนมัติ เพื่อให้เจ้าของโปรเจกต์เปิดดูภายหลัง

## 2. ข้อกำหนดสถาปัตยกรรม (จากผู้ใช้)
| # | ข้อกำหนด |
|---|---|
| 1 | Frontend: GitHub Pages |
| 2 | Backend: Cloudflare Workers |
| 3 | Storage: GitHub Private Repository |
| 4 | AI Development: Claude |
| 5 | ไม่ใช้ Vercel |
| 6 | ไม่ใช้ Resend หรือระบบส่งอีเมลใดๆ |
| 7 | Auto Submission บันทึก PNG และข้อมูลคำขอลง GitHub Private Repository |

## 3. ลำดับฉาก (มีอยู่แล้วใน Frontend)
Loading → ต้นคริสต์มาสและซองจดหมาย → อ่านจดหมาย → วาดภาพ + กรอกเหตุผล → กล่องของขวัญ/ยืนยันการส่ง

## 4. Functional Requirements
- FR-1 UI ภาษาไทย รองรับมือถือและเดสก์ท็อป รองรับ `prefers-reduced-motion`
- FR-2 Canvas วาดรูปขนาดคงที่ 1200×1200 (ปากกา, ยางลบ, ถังสี, undo/redo) — มีอยู่แล้ว
- FR-3 บันทึกร่างอัตโนมัติใน IndexedDB — มีอยู่แล้ว
- FR-4 ส่งคำขอ: PNG + เหตุผล + `requestId` (UUID สร้างฝั่ง client) ไปยัง Worker
- FR-5 Worker ตรวจสอบข้อมูล แล้วเขียนไฟล์ลง Private Repo
- FR-6 ส่งซ้ำด้วย `requestId` เดิมต้องไม่สร้างรายการซ้ำ (idempotent)
- FR-7 แสดงสถานะ กำลังส่ง / สำเร็จ / ผิดพลาด พร้อมปุ่มลองใหม่ โดยไม่ทำภาพหาย
- FR-8 เจ้าของเปิดดูรายการใน Private Repo ได้ (โฟลเดอร์ตามวันที่ + `request.json` + `drawing.png`)

## 5. Non-functional Requirements
- NFR-1 ไม่มี secret ใน source หรือ Frontend; ใช้ `.env.example` ที่ไม่มีค่าจริง
- NFR-2 ไม่มีอีเมลหรือข้อมูลส่วนบุคคลถูก commit
- NFR-3 ไม่มีขั้นตอน build บังคับสำหรับ Frontend (vanilla HTML/CSS/ES modules)
- NFR-4 ต้นทุนเป้าหมาย 0 บาท (ฟรีเทียร์) — ถ้าจะมีค่าใช้จ่ายหรือซื้อโดเมน **ต้องถามก่อน**
- NFR-5 ไม่รายงานว่า test ผ่าน ถ้าไม่ได้รันจริง

## 6. นอกขอบเขต
อีเมล, Vercel, ระบบบัญชีผู้ใช้, ฐานข้อมูลแยก, หน้า admin (ดูข้อมูลผ่าน GitHub โดยตรง)

## 7. ข้อจำกัดที่ยืนยันแล้ว (จากเอกสารทางการ ตรวจเมื่อ 2026-12-04)
- GitHub Pages ทำงานกับ repo **public** บนแผน Free; repo **private** ต้องใช้ Pro/Team/Enterprise ขึ้นไป และ **เว็บ Pages เป็นสาธารณะแม้ repo เป็น private**
- Workers Free: body ≤100 MB, CPU 10 ms/request, subrequest 50/request, 100,000 request/วัน
- GitHub Contents API: `content` ต้องเป็น Base64; `sha` ต้องใส่เมื่ออัปเดตไฟล์เดิม; ห้ามรัน create/update พร้อมกับ delete
- Cloudflare Rate Limiting binding: นับแยกตามโลเคชัน และเป็นค่าประมาณ; period ได้ 10 หรือ 60 วินาที
- Turnstile มีแผน Free (widget ≤20, verification ไม่จำกัด)

## 8. คำถามที่ต้องให้ผู้ใช้ตัดสินใจก่อน Phase 1
| # | ประเด็น | ตัวเลือกที่แนะนำ |
|---|---|---|
| D1 | Repo ปัจจุบันเป็น private แต่ Pages บนแผน Free ต้อง public | (ก) สร้าง repo สาธารณะแยกเฉพาะ Frontend + repo private สำหรับเก็บคำขอ **(แนะนำ)** (ข) เปลี่ยน repo ปัจจุบันเป็น public (ค) อัปเกรดแผน GitHub |
| D2 | ชนิด token ที่ Worker ใช้เขียน repo | Fine-grained PAT จำกัด repo เดียว สิทธิ์ Contents: write (ง่ายสุด) หรือ GitHub App (เข้มงวดกว่า ตั้งค่ายากกว่า) |
| D3 | กันบอต/สแปม | Turnstile (ฟรี) + Rate Limiting |
| D4 | การแจ้งเตือนเมื่อมีคำขอใหม่ | ไม่ทำ (เปิดดูเอง) / ใช้ GitHub notifications ของ repo |
| D5 | ไฟล์ Vercel/Resend เดิม | ขออนุญาตลบหรือย้ายไป `legacy/` ใน Phase 1 (ตอนนี้ไม่แตะ) |
| D6 | เจ้าของ repo และชื่อ repo ใหม่ | ผู้ใช้ระบุ |
| D7 | ความเป็นส่วนตัว: ภาพ/เหตุผลอาจมาจากเด็ก | ต้องการข้อความแจ้งผู้ใช้ก่อนส่งหรือไม่ |
