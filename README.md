# Santa’s Christmas Wish

เว็บหน้าเดียวภาษาไทย: เปิดจดหมายจากซานต้าคุง วาดของขวัญที่อยากได้ เขียนเหตุผล แล้วส่งทางอีเมล

ลำดับฉาก: Loading → ต้นคริสต์มาสและซองจดหมาย → อ่านจดหมาย → วาดภาพ → เปิดกล่องของขวัญ

## เทคโนโลยี

- HTML, CSS และ JavaScript (ES Modules) ไม่ใช้ framework และไม่ต้อง build
- Canvas API, Web Worker (เทสี), IndexedDB, Web Audio
- Vercel Function `/api/send` เรียก Resend REST API ด้วย `fetch`
- ไม่มี runtime dependency ภายนอก

## รันในเครื่อง

ต้องใช้ Node.js 22.2 ขึ้นไป

```bash
npm run dev          # http://localhost:3000 (โหมด mock ไม่ส่งอีเมลจริง)
npm test             # unit test
npm run test:e2e     # ทดสอบในเบราว์เซอร์ ต้องมี Playwright และ Chromium
```

`npm run dev` ไม่อ่านไฟล์ `.env` ถ้าต้องการเปลี่ยนโหมดให้ตั้งตัวแปรก่อนรัน เช่น `EMAIL_MODE=off npm run dev`
(ไม่ได้เพิ่ม Playwright ใน `package.json` เพื่อให้การ Deploy ไม่ต้องติดตั้งอะไร)

## Environment Variables

| ชื่อ | ค่า |
|---|---|
| `EMAIL_MODE` | `off` (ค่าเริ่มต้น), `mock` (จำลอง ใช้บน Production ไม่ได้), `live` (ส่งจริง) |
| `RESEND_API_KEY` | API key จาก Resend |
| `RECIPIENT_EMAIL` | อีเมลผู้รับ |
| `SENDER_EMAIL` | อีเมลบนโดเมนที่ยืนยันแล้ว ค่าที่ลงท้าย `.example` ถือว่ายังไม่ตั้ง |

ห้ามใส่ค่าจริงใน source code หรือ commit ไฟล์ `.env`

## โครงสร้าง

```
public/          หน้าเว็บ (โฟลเดอร์เดียวที่เผยแพร่เป็นไฟล์สาธารณะ)
  css/           base, scenes, paint, animations, responsive
  js/            main, loading, letter, gift, art, particles, audio, storage, email, util
  js/paint/      engine, ui, history, floodfill, fill-worker
  assets/        ฟอนต์ Mali และ Mitr (สัญญาอนุญาตอยู่ในโฟลเดอร์ fonts)
api/send.js      Vercel Function
lib/             ตรวจข้อมูล สร้างอีเมล และจัดการคำขอ
scripts/         เซิร์ฟเวอร์สำหรับพัฒนา
tests/           unit test และ browser test
docs/            คู่มือและรายงานทดสอบ
```

## วิธีใช้งาน

1. แตะซองจดหมายใต้ต้นคริสต์มาส แล้วแตะตราครั่ง
2. อ่านจดหมาย แล้วเลื่อนลง
3. วาดด้วยดินสอ พู่กัน ยางลบ หรือเทสี (ปุ่มลัด P, B, E, G, Ctrl+Z, Ctrl+Y)
4. เขียนเหตุผล แล้วกดส่งและยืนยัน

## พฤติกรรมที่ควรทราบ

- ภาพมีขนาดคงที่ 1200×1200 และบันทึกในเครื่องอัตโนมัติ ประวัติ Undo ไม่คงอยู่หลังรีเฟรช
- หลังส่งจริงสำเร็จ งานในเครื่องจะถูกล้าง การเข้าครั้งถัดไปเป็นกระดาษใหม่ (โหมด mock ไม่ล้าง)
- เปิดสองแท็บพร้อมกันและแก้ทั้งคู่ การบันทึกครั้งหลังสุดจะทับครั้งก่อน
- ข้อความ "สำเร็จ" หมายถึง Resend รับคำขอแล้ว ยังไม่ยืนยันว่าอีเมลถึงกล่องจดหมาย
- การวาดบน canvas ต้องใช้เมาส์ นิ้ว หรือปากกา ยังวาดด้วยคีย์บอร์ดไม่ได้
- ออกแบบสำหรับเบราว์เซอร์รุ่นใหม่ (แนะนำ iOS/Safari 16 ขึ้นไป)
- เสียงและเพลงสังเคราะห์ในเบราว์เซอร์ ทำนองแต่งขึ้นสำหรับโปรเจกต์นี้ ไม่ได้ใช้ไฟล์เพลงภายนอก

## เอกสารเพิ่มเติม

- [เชื่อม GitHub กับ Vercel และตั้งกฎกัน spam](docs/deploy-vercel.md)
- [ตั้งค่า Resend และยืนยันโดเมน](docs/resend-setup.md)
- [รายงานผลการทดสอบ](docs/test-report.md)
