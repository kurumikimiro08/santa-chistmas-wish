# เชื่อม GitHub กับ Vercel

หน้าตาเมนูของ Vercel อาจเปลี่ยนได้ ให้ยึดชื่อการตั้งค่าเป็นหลัก

## 1. สร้างโปรเจกต์
1. ใน Vercel เลือก **Add New → Project** แล้ว import `santa-chistmas-wish` (อนุญาตให้ Vercel เข้าถึง repo ถ้าระบบถาม)
2. Framework Preset: **Other** ไม่ต้องใส่ Build Command (`vercel.json` กำหนด Output Directory เป็น `public`)
3. Node.js Version: 22.x ขึ้นไป

## 2. Branch
- ค่าปกติ `main` คือ Production ส่วน branch อื่น เช่น `develop` จะได้ Preview Deployment
- ตอนนี้โค้ดอยู่บน `develop` ต้องรวมเข้า `main` ก่อนจึงจะขึ้น Production
- ลิงก์ Preview อาจถูกป้องกันด้วย Vercel Authentication คนทั่วไปจะเปิดไม่ได้ ให้ใช้ลิงก์ Production เป็นลิงก์สาธารณะ และลองเปิดในหน้าต่างไม่ระบุตัวตนเพื่อยืนยัน

## 3. Environment Variables
ที่ **Project Settings → Environment Variables**

| ช่วง | Production | Preview |
|---|---|---|
| ก่อนมีโดเมน | `EMAIL_MODE=off` | `EMAIL_MODE=mock` |
| หลังยืนยันโดเมน | `EMAIL_MODE=live` พร้อมอีกสามค่า | `EMAIL_MODE=mock` |

เปลี่ยนค่าแล้วต้อง Redeploy

## 4. กฎ Rate Limiting (ต้องตั้งก่อนเปิดส่งจริง)
โค้ดไม่มีตัวนับจำนวนครั้งในตัว ต้องตั้งที่ **โปรเจกต์ → Firewall → Configure → New Rule**

- เงื่อนไข: Request Path **Equals** `/api/send` **และ** Method **Equals** `POST`
- Action: **Rate Limit**, Fixed Window, 600 วินาที, 3 requests, Key: IP
- เมื่อเกิน: Too Many Requests (429)
- กด **Review Changes → Publish**

ตาม[เอกสาร Vercel](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) (ตรวจเมื่อ 28 พ.ย. 2026) Hobby มี 1 กฎต่อโปรเจกต์ รวม 1,000,000 allowed requests ควรตรวจเงื่อนไขล่าสุดก่อนตั้งค่า

**ข้อจำกัด:** นับต่อ IP และแยกตามภูมิภาค ไม่ได้จำกัดยอดรวมต่อวัน ผู้ที่ตั้งใจ spam ยังใช้โควตาอีเมลรายวันจนหมดได้ การตรวจ Origin และช่องดักบอตก็ปลอมได้ด้วยสคริปต์ ถ้าถูก spam ให้ตั้ง `EMAIL_MODE=off` แล้ว Redeploy

## 5. ตรวจหลัง Deploy
- [ ] เปิดลิงก์ Production ในหน้าต่างไม่ระบุตัวตนได้
- [ ] `/api/send` (GET) ตอบ `{"ok":true,"mode":"..."}` ตรงกับที่ตั้ง
- [ ] `/lib/handler.js` และ `/.env.example` ตอบ 404
- [ ] วาด รีเฟรช แล้วภาพยังอยู่
- [ ] โหมด `off`: กดส่งแล้วแจ้งว่ายังไม่เปิดใช้งาน และไม่แสดงกล่องของขวัญ
- [ ] ส่งเกิน 3 ครั้งใน 10 นาที ได้ 429
- [ ] ลองบน iPhone และ Android จริง รวมถึงเสียง
