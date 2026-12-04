# CLAUDE.md — Santa's Christmas Wish

คำแนะนำสำหรับ Claude เมื่อทำงานใน repo นี้ (ตอบเป็นภาษาไทย)

## สถานะปัจจุบัน
**Phase 0 — Project Planning เท่านั้น** ห้ามเขียน source code ใหม่ ห้าม Deploy จนกว่าผู้ใช้อนุมัติเข้า Phase 1 อย่างชัดเจน
ลำดับเอกสาร: PROJECT_REQUIREMENTS → SYSTEM_ARCHITECTURE → TECH_STACK → DEVELOPMENT_ROADMAP → SECURITY_POLICY

## สถาปัตยกรรม
- Frontend: GitHub Pages (static, `public/`, ไม่มี build step)
- Backend: Cloudflare Workers
- Storage: GitHub Private Repo (PNG + `request.json`)
- **ไม่ใช้ Vercel, ไม่ใช้ Resend/อีเมล** — ไฟล์เดิมที่เกี่ยวข้อง (`api/`, `lib/`, `vercel.json`, `docs/deploy-vercel.md`, `docs/resend-setup.md` ฯลฯ) ยังไม่ถูกแตะ; ห้ามลบ/แก้จนกว่าผู้ใช้อนุญาต (ดู D5)

## กฎเหล็ก
1. ห้ามลบหรือเขียนทับไฟล์เดิมโดยไม่ได้รับอนุญาต
2. ห้ามใส่ secret/token ใน source, Frontend หรือแชท; ใช้ `.env.example` ที่ไม่มีค่าจริง
3. ห้าม commit อีเมลหรือข้อมูลส่วนบุคคล
4. ถามก่อนทำสิ่งที่มีค่าใช้จ่าย ซื้อโดเมน หรือ Deploy
5. ห้ามรายงานว่า test ผ่านถ้าไม่ได้รันจริง; แจ้งปัญหาและข้อจำกัดตามจริง
6. ข้อเท็จจริงของแพลตฟอร์มต้องมาจากเอกสารทางการ; ถ้ายังไม่ยืนยันให้ติดป้าย **[ต้องตรวจสอบ]**
7. ทดสอบกับ repo ทดสอบแยกเท่านั้น ไม่เขียนลง Storage repo จริง
8. จบแต่ละ Phase แล้วหยุดรออนุมัติ

## โครงสร้างโค้ดเดิม
- `public/index.html`, `public/css/*`, `public/js/*` (ฉาก, วาดรูป `paint/*`, เสียง, `storage.js` = IndexedDB, `email.js` = ตัวส่งเดิม ต้องเขียนใหม่ใน Phase 1+)
- `tests/` (unit, api, e2e) — ส่วน api ผูกกับ Resend ต้องปรับ
- Canvas คงที่ 1200×1200; UI ภาษาไทย; รองรับ `prefers-reduced-motion`

## รูปแบบงาน
- Git: ทำงานบน `develop` ผ่าน commit เล็กๆ; ไม่ force push; ต่อท้ายข้อความ commit ตามที่ระบบกำหนด
- ชื่อไฟล์ที่ส่งให้ผู้ใช้ใช้ได้เฉพาะตัวอักษร ตัวเลข เว้นวรรค และ `. _ -`
- รายงานสั้น: ผลลัพธ์ ไฟล์ ก้าวถัดไป และแหล่งอ้างอิง ไม่เล่าทุกขั้นตอน
