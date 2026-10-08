# TEYNEX AI Chat — tasdiqlangan ish rejasi

## Doira va amalga oshirish

Foydalanuvchining oxirgi ko‘rsatmasiga ko‘ra Chat asosiy sahifa bo‘ladi; mavjud frontend modullari esa alohida sidebar va menyu yo‘llarida saqlanadi. Dastlabki arxivdagi composer tool’lari, attachment/voice boshqaruvlari va AI yaratgan fayllar uchun shartli code/sandbox workbench qaytariladi. Design, Projects, Files, Skills, Connections, Settings, Usage, Help va Admin bo‘limlari o‘z yo‘llarida qoladi. Login/register ekranlari faqat mavjud frontend UI sifatida qoladi. Chat sahifasi ixcham, umumiy suhbatga yo‘naltirilgan starter kartalarga ega bo‘ladi; ixtisoslashgan amallar o‘z menyu/workspace’larida bo‘ladi. React/TypeScript/Vite/Tailwind kodi va demo adapterlari saqlanadi. Backend, database, haqiqiy authentication serveri yoki yangi maxfiy credential qo‘shilmaydi. AI javoblari, login, fayl yuklash, tool/provider sozlamalari, analytics va editor saqlashi backend yoqilmagan joylarda frontend demo xatti-harakati bo‘lib qoladi. Sayt static Vite build orqali `dist` katalogidan ishlaydi, navigatsiya HashRouter’da qoladi.

## Dizayn yo‘nalishi

- **Dizayn harakati:** Manus AI ish maydonidan ilhomlangan, ammo TEYNEX identitetini saqlaydigan zamonaviy, sokin productivity UI.
- **Asosiy tamoyillar:** chat birinchi o‘rinda; funksiyalar alohida va topilishi oson; ortiqcha vizual shovqinsiz; javoblar o‘qishga qulay.
- **Rang falsafasi:** neytral light/dark yuzalar suhbatni markazga qo‘yadi; mavjud ko‘k aksent fokus va faol holatlarni belgilaydi.
- **Tartib paradigmasi:** chapdagi ixcham sidebar’da Chat/Recent va Workspace guruhlari; chatda bitta keng, o‘qilishi oson oqim; telefonda drawer navigatsiya.
- **Imzo elementlari:** TEYNEX monogramma; toifalangan suhbat tarixi; yumaloq composer; AI kod yaratgandagina ko‘rinadigan ikkilamchi workbench.
- **Interaksiya falsafasi:** ko‘p ishlatiladigan chat amallari bevosita, maxsus ishlar alohida menyuda; mavjud klaviatura va mobil boshqaruvlar saqlanadi.
- **Animatsiya:** mavjud yengil o‘tishlar saqlansin; reduced-motion hurmat qilinsin; bezak uchun ortiqcha harakat qo‘shilmasin.
- **Tipografiya:** mavjud system/Inter uslubidagi sans UI matni uchun, monospace esa kod uchun; sarlavha, xabar va metadata o‘rtasida aniq o‘lcham farqi.
- **Brend mohiyati:** oddiy suhbatdan ixtisoslashgan ish joylariga oson o‘tadigan, tartibli AI frontend; sokin, ravshan, qobiliyatli.
- **Brend ovozi:** qisqa va yordamchi. Misol: “How can I help you today?” va “Message TEYNEX”.
- **Wordmark va logo:** mavjud TEYNEX yozuvi, T belgisi va favicon saqlansin.
- **Brend rangi:** mavjud o‘ziga xos ko‘k aksent saqlansin; yangi palitra kiritilmasin.

## Loyiha tuzilishi

- `src/App.tsx`: chat, workspace, settings, admin, frontend auth va xato yo‘llari.
- `src/pages/ChatPage.tsx`: asosiy chat hamda shartli code editor workbench.
- `src/components/chat/`: model tanlagich, tool/attachment composer va xabar ko‘rinishi.
- `src/components/layout/`: chat-first sidebar, workspace navigatsiya, suhbat tarixi va app shell.
- `src/pages/DesignPage.tsx`, `ProjectsPage.tsx`, `WorkspacePages.tsx`, `SettingsPage.tsx`, `admin/`, `src/ide/`: saqlanadigan mavjud modullar.
- `src/lib/`: frontend state, model/provider konfiguratsiyasi va demo xizmat adapterlari.
- `public/`: favicon, PWA manifest va barcha sahifalarni sanaydigan `manus-routes.json`.
- `dist/`: static production output.

## Hosting va cheklovlar

Faqat static frontend: managed server va database o‘chiq qoladi. Demo xatti-harakatini saqlash va mock login/tool/AI/upload/analytics’ni production backend deb ko‘rsatmaslik. Provider maxfiy kalitlari brauzer build’iga kiritilmaydi. Build lockfile’dan o‘rnatib `dist/index.html` yaratadi. Canonical checkpoint qilinadi; auto-publish o‘chiq qoladi. Foydalanuvchiga preview ko‘rsatilgandan keyingina public publish bosqichiga o‘tiladi.
