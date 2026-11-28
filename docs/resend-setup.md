# ตั้งค่า Resend และยืนยันโดเมน

## ทดสอบก่อนมีโดเมน (ไม่บังคับ)
ผู้ส่ง `onboarding@resend.dev` [ส่งได้เฉพาะอีเมลของเจ้าของบัญชี Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
ถ้า `RECIPIENT_EMAIL` คืออีเมลเดียวกับบัญชี สามารถตั้ง `SENDER_EMAIL=onboarding@resend.dev` และ `EMAIL_MODE=live` เพื่อทดสอบชั่วคราว
การทำแบบนี้**ส่งอีเมลจริง** และใครมีลิงก์ก็กดส่งได้ เสร็จแล้วควรกลับเป็น `off`

## เปิดใช้งานจริง
1. ซื้อโดเมนจากผู้ให้บริการที่คุณเลือก (มีค่าใช้จ่าย ตรวจราคาต่ออายุด้วย)
2. ใน Resend เลือก **Domains → Add Domain** (จะใช้ subdomain เช่น `mail.<โดเมนของคุณ>` ก็ได้)
3. นำ DNS records **ตามค่าที่ Resend แสดงเท่านั้น** ไปเพิ่มที่ผู้ดูแล DNS ของโดเมน
4. กด Verify และรอจนสถานะเป็น Verified (DNS อาจใช้เวลา)
5. สร้าง API Key สิทธิ์ **Sending access** จำกัดเฉพาะโดเมนนี้ แล้วใส่ใน Vercel โดยตรง ห้ามส่งทางแชตหรือ commit
6. ตั้ง `SENDER_EMAIL` เป็นอีเมลบนโดเมนที่ยืนยัน, ตั้ง `RECIPIENT_EMAIL`, ตั้ง `EMAIL_MODE=live`
7. ตั้งกฎ Rate Limiting ตาม [คู่มือ Vercel](deploy-vercel.md) แล้ว Redeploy
8. ส่งทดสอบหนึ่งฉบับ ตรวจกล่องจดหมายและโฟลเดอร์สแปม ว่ามีภาพแนบ เหตุผล และเวลาที่ส่ง และดูสถานะในหน้า Emails ของ Resend

## โควตา
บัญชีนี้ตอนตรวจ (28 พ.ย. 2026) จำกัด 100 ฉบับต่อวัน และ 3,000 ฉบับต่อเดือน

## การกันส่งซ้ำ
ใช้ [Idempotency Key](https://resend.com/docs/dashboard/emails/idempotency-keys) ซึ่ง Resend เก็บ 24 ชั่วโมง ส่งเนื้อหาเดิมซ้ำจะใช้รหัสเดิม (ภายใน 23 ชั่วโมง)
ถ้าเปลี่ยน `SENDER_EMAIL` หรือ `RECIPIENT_EMAIL` ระหว่างที่ผู้ใช้กำลังลองส่งใหม่ อาจได้คำตอบ 409 ซึ่งเว็บจะแจ้งว่ายังยืนยันผลไม่ได้และจะไม่ส่งซ้ำเอง

## เมื่อส่งไม่สำเร็จ
ดู Runtime Logs ใน Vercel จะมีรหัสสั้น เช่น `resend:403:validation_error` (ระบบไม่บันทึกข้อความ ภาพ อีเมล หรือคีย์)
