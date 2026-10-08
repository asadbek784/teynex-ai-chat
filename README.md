# TEYNEX AI Chat

React, TypeScript, Vite va Tailwind CSS asosidagi chat-first frontend. Chat asosiy ekran; Code, Projects, Design, Files, Skills, Connections, Settings, Usage, Help va Admin bo‘limlari alohida menyu/yo‘llarda saqlangan.

## Mavjud interfeys

- Yangi chat, suhbatlar tarixi va model tanlagich
- Xabar yuborish, fayl biriktirish va voice-input boshqaruvlari
- Code tool, AI yaratgan fayllar uchun editor/sandbox workbench
- Design canvas hamda loyihalar, fayllar, skills, connections va sozlamalar
- Admin UI, analytics/usage va yordam sahifalari
- Light/dark theme, desktop va mobile navigatsiya

## Frontend-only cheklovi

Bu build’ga backend, ma’lumotlar bazasi yoki authentication serveri kiritilmagan. Login, AI javoblari, upload, editor va admin/provider funksiyalari tegishli backend yoki provider ulanmaguncha frontend demo/xatti-harakati bo‘lib qoladi. Public production’da maxfiy API key’larni brauzer storage’ida saqlamang.

## Ishga tushirish

Node `22.13.0` va npm `10.9.2` pin qilingan. Dependency o‘rnatish va build: `npm ci --no-audit --no-fund && npm run build`; development: `npm run dev`.
