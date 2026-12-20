# CoC7 Investigator Companion v1.1.0 — Owlbear Rodeo + Dice+

Extension ที่เขียนขึ้นใหม่เพื่อใช้ชีตนักสืบ CoC7 บน Owlbear Rodeo (OBR) มีปุ่มอัปโหลดตัวละคร JSON จาก The Dhole’s House และ Foundry VTT CoC7 และใช้ Dice+ เป็นผู้ทอยลูกเต๋าในห้องจริง

## ติดตั้งด้วย GitHub Pages (ไม่ต้องลง Node.js หรือ Build ใหม่)

1. แตก ZIP โดยให้เห็น `manifest.json`, `index.html`, `background.html`, `style.css`, `icon.svg`, และโฟลเดอร์ `assets` ในระดับเดียวกัน
2. สร้าง repository ใหม่ใน GitHub (เช่น `coc7-obr`) แล้วอัปโหลด **ไฟล์และโฟลเดอร์ที่แตกออกมา** ไปยัง root ของ repository ไม่ใช่อัปโหลด ZIP ทั้งก้อน
3. ไปที่ Settings → Pages → Build and deployment → Deploy from a branch → main → /(root) → Save
4. รอให้ Pages deploy สำเร็จ แล้วเปิด
   `https://YOUR_USERNAME.github.io/YOUR_REPOSITORY/manifest.json`
   ถ้าถูกต้องจะเห็น JSON ของ Extension ไม่ใช่หน้า 404 หรือหน้า GitHub repository
5. ใน Owlbear Rodeo ไปที่หน้า Profile / Extensions → Add Extension แล้วใส่ URL ของ manifest.json ในข้อ 4
6. ติดตั้ง Dice+ จาก [หน้า Extension ทางการ](https://extensions.owlbear.rodeo/dice-plus)
7. เปิดใช้งาน **ทั้ง CoC7 Investigator Companion และ Dice+** ใน Room เดียวกัน
8. เข้าห้อง เปิดไอคอน CoC7 Investigator Companion แล้วกดปุ่มสถานะ Dice+ หากยังไม่พร้อม ให้เปิด Dice+ ก่อนแล้วกดตรวจสอบใหม่

หากรูปไอคอน/หน้า Extension ไม่ขึ้นใน GitHub Pages ให้ตรวจว่าทุกไฟล์อยู่ใน root เดียวกัน หาก Owlbear รุ่นที่ใช้งานไม่รองรับพาธสัมพัทธ์ ให้แก้ค่า icon, action.icon, action.popover และ background_url ใน manifest.json เป็น URL https เต็มของไฟล์บน GitHub Pages ของคุณ

## อัปเดตจาก v1.0.0

ถ้าติดตั้งเวอร์ชันเดิมผ่าน GitHub Pages แล้ว ให้แตก ZIP รุ่นนี้และแทนที่ไฟล์เดิมใน repository เดิม (โดยเฉพาะ manifest.json, index.html, style.css และ assets/) รอ Pages deploy แล้วรีเฟรช Owlbear Rodeo โดยคง URL ของ manifest เดิมไว้ เพื่อใช้พื้นที่บันทึกชีตเดิมของเบราว์เซอร์ แนะนำ Export สำรองก่อนอัปเดต

## ใช้ชีต

- กด + ใหม่ เพื่อสร้าง Investigator, NPC หรือ Creature
- ใส่ STR, CON, SIZ, DEX, APP, INT, POW, EDU และกดชื่อค่านั้นเพื่อเช็ก
- คำนวณ Derived stats: HP max, MP max, MOV, Build, Damage Bonus (ไม่เติม HP/MP ปัจจุบันอัตโนมัติ)
- แก้ HP, SAN, MP, Luck, Armor และสภาพตัวละครได้
- ในแท็บ Skills กดชุดพื้นฐานเพื่อเพิ่มทักษะตัวอย่าง หรือเพิ่มชื่อทักษะเอง กดชื่อเพื่อทอย เลือก Regular, Hard หรือ Extreme และ Bonus/Penalty ก่อนทอย
- ช่อง Mark คือการบันทึกทักษะที่มีสิทธิ์พัฒนาตามที่ Keeper อนุญาต กด Push Roll ได้สำหรับการเช็กที่อนุญาตและไม่ผ่านครั้งแรก
- SAN check รองรับทั้งค่าคงที่ (เช่น 0/1) และสูตร (เช่น 0/1d6) ซึ่งจะทอยหรือหัก SAN หลังยืนยัน
- ในแท็บต่อสู้ เพิ่มอาวุธแล้วเลือกทักษะโจมตีและสูตร Damage กำหนดการรวม DB แบบเต็มหรือไม่รวม; Half DB, Impale และการหักเกราะต้องพิจารณาเอง
- ทอยสูตรอิสระ เช่น 2d6+1d4 หรือ 1d10+2 และเช็ก d100 ด้วยค่าเป้าหมายเองได้
- แท็บผลทอยเก็บประวัติสูงสุด 100 รายการบนเบราว์เซอร์

## Dice+

- ทุกครั้งที่ทอยใน Room ระบบตรวจว่า Dice+ ตอบสนอง แล้วส่งคำขอพร้อม rollId และ showResults:true ตาม API ของ Dice+; รับผลที่ตรง rollId กลับมาโดยตรง
- ไม่ใช้ผลสุ่มภายในหรือทอยซ้ำอัตโนมัติเมื่อ Dice+ ไม่ตอบสนอง
- ผลปกติใช้ 1d100; Bonus/Penalty ใช้กลุ่ม d10 หลักหน่วย 1 ลูก และหลักสิบ 2 หรือ 3 ลูก โดยแปลงหน้า 10 เป็นเลข 0 และ 00 เป็น 100 จากนั้นเลือกค่าต่ำสุด (Bonus) หรือสูงสุด (Penalty)
- Dice+ จะโชว์เต๋าและ popup ดั้งเดิมตามการตั้งค่า Dice+; สำหรับ Bonus/Penalty popup นั้นเป็นผลลูกเต๋าดิบ ส่วนแจ้งเตือน CoC7 และการ์ดผลในชีตจะแสดงผล d100 ที่ถูกต้องพร้อมระดับความสำเร็จ
- โหมดทุกคน: ส่งแจ้งเตือน CoC7 ให้ผู้เล่นที่เปิด Extension นี้ใน Room ด้วย
- โหมดเฉพาะฉัน / ฉัน+Keeper: ใช้ขอบเขตการเห็นผลของ Dice+; แจ้งเตือน CoC7 เพิ่มเติมจะแสดงแก่ผู้ทอยเท่านั้น ไม่ broadcast ข้อมูลเช็กส่วนตัวให้ทั้งห้อง
- ถ้าเปิด index.html ผ่านเว็บโฮสต์นอก Owlbear จะเป็น Local preview แยกต่างหาก ไม่เชื่อมต่อ Dice+ ไม่แชร์ผล และใช้ตัวสุ่มในเครื่องเพื่อทดสอบ UI เท่านั้น

## อัปโหลดตัวละครจาก The Dhole’s House (ใหม่ใน v1.1.0)

1. ผู้เล่นสร้างตัวละคร CoC 7th Edition ใน The Dhole’s House แล้ว Export เป็น JSON ลงเครื่องของตน
2. เปิด Companion ในห้อง Owlbear Rodeo กด **อัปโหลดตัวละคร (.json)** แล้วเลือกไฟล์ที่ Export ไว้
3. ระบบเพิ่มตัวละครใหม่ในรายการและเปิดชีตให้ทันที โดยไม่ทับตัวละครเดิม สามารถแก้ไขค่าและกดชื่อทักษะเพื่อทอยผ่าน Dice+ ได้
4. อ่านชื่อ ข้อมูลส่วนตัว รูปภาพที่ฝังในไฟล์ (JPEG/PNG/GIF/WebP ขนาดไม่เกินประมาณ 1 MB ก่อนเข้ารหัส), Characteristics, HP/MP/SAN/Luck, MOV, DB, Build, Skills, Weapons, Possessions, Cash และ Backstory ตามข้อมูลที่มี
5. ทักษะเฉพาะทางที่มีชื่อ เช่น Fighting (Brawl) จะเป็นทักษะที่กดทอยได้ ส่วนช่อง None (ยังไม่ได้ระบุความเชี่ยวชาญ) จะเก็บไว้ในบันทึก ไม่สร้างทักษะซ้ำให้รกชีต; การระบุทักษะอาชีพไม่ใช่การ Mark ทักษะเพื่อพัฒนา
6. ตรวจสอบทักษะของอาวุธที่ไม่สามารถจับคู่ได้ และสูตร Damage ที่ซับซ้อน (Half DB ยังต้องคำนวณเอง)
7. ไฟล์ไม่ถูกส่งไปยัง GitHub, Keeper หรือ The Dhole’s House; ชีตเก็บในเบราว์เซอร์ของผู้เล่น การอัปโหลดรองรับรูปแบบที่รู้จักเท่านั้น ไม่ใช่ JSON จากทุกเว็บไซต์โดยอัตโนมัติ

## นำเข้าจาก Foundry VTT

1. ใน Foundry ไปที่ Actors คลิกขวาตัวละคร และเลือก Export Data เพื่อส่งออก Actor JSON
2. ใน Companion กด อัปโหลดตัวละคร (.json) และเลือกไฟล์ JSON
3. ระบบอ่าน characteristics, attribs, infos, skill items, weapon items, inventory, conditions และโน้ตที่รู้จักจาก CoC7 Actor schema
4. ตรวจค่า skill ที่ขึ้นข้อความให้ตรวจสอบ โดยเฉพาะ Actor ที่ใช้สูตรฐานพิเศษหรือ Active Effects; ค่า derived ที่ไม่ได้บันทึกใน JSON จะถูกคำนวณเบื้องต้น
5. ไม่รองรับการนำเข้า Foundry world, journal, scene, compendium หรือ ZIP ของ system ทั้งชุด และไม่ได้ sync กลับไปยัง Foundry
6. Export จะสำรองชีตทั้งหมดของ Room/ผู้ใช้ปัจจุบันเป็น JSON ของ Companion สามารถ Import กลับได้

## ข้อจำกัดของเวอร์ชันนี้

- เป็นการสร้าง Companion ใหม่ ไม่ใช่การพอร์ต Foundry VTT ทุกระบบ 1:1 ไม่มี asset, source code, compendium หรือ UI ของ Foundry ต้นฉบับภายในแพ็กเกจ (README ต้นฉบับมีข้อกำหนดเกี่ยวกับการใช้งานเนื้อหานอก Foundry)
- ยังไม่รองรับ Character creation wizard, occupation/archetype automation, Chase, opposed combat automation, skill improvement automation, spells, Mythos encounter, active effects หรือ token HP sync
- ชีตเก็บ localStorage แยกตาม Room ID และ Player ID (ไม่ซิงก์ชีตกับ Keeper หรือระหว่างอุปกรณ์) ควร Export สำรองก่อนล้างข้อมูลเบราว์เซอร์
- ทดสอบอัตโนมัติ 15 รายการผ่านแล้ว รวมถึงผล Dice+ จำลองและข้อผิดพลาด; ยังไม่ได้ทดสอบ end-to-end ในห้อง Owlbear Rodeo ที่มี Dice+ จริง

## สำหรับผู้พัฒนา

โค้ดต้นฉบับอยู่ในโฟลเดอร์ src/ และ tests/ รวมไฟล์ bundle พร้อมใช้งานใน assets/ แล้ว หากต้องการแก้ไข:
```bash
npm ci
npm test
npm run build
npm run serve
```
เปิด http://localhost:8080 เพื่อทดลองแบบ local

เอกสาร API:
- https://docs.owlbear.rodeo/extensions/getting-started/
- https://docs.owlbear.rodeo/extensions/reference/manifest/
- https://docs.owlbear.rodeo/extensions/apis/broadcast/
- https://docs.owlbear.rodeo/extensions/apis/notification/
- https://dice-plus.missinglinkdev.com/learn-more

โปรเจกต์ชุมชนที่ไม่เป็นทางการ ไม่ได้รับการรับรองจาก Chaosium, Foundry VTT, Owlbear Rodeo หรือ Missing Link Dev เครื่องหมายการค้าเป็นของเจ้าของตามลำดับ
