# TEYNEX AI Chat — tasdiqlangan ish rejasi

## Doira va amalga oshirish

Chat asosiy sahifa bo‘lib qoladi; dastlabki arxivdagi sandbox/code, Design va qolgan workspace’lar alohida menyularda saqlanadi. Composer input’i tepasida, undan alohida Manus-uslubidagi Chat/project strip’i turadi, task uslubidagi placeholder, attachment/tool menyusi, voice va send boshqaruvlari. Tanlangan project suhbatga biriktiriladi. Yangi sahifadagi asosiy placeholder “Give TEYNEX a task to work on”, davom etayotgan chatda “Message TEYNEX” bo‘ladi. Code alohida `/code` route’da Manus uslubidagi ikki ustunli workspace: chapda coding-task chat paneli, o‘ngda mavjud code workbench (file explorer, tabs, editor, preview, version history, download/publish va terminal). Boshlang‘ich loyiha browser’ning OPFS xotirasida, foydalanuvchining qurilmasida saqlanadi; demo task javobi backend/LLM bor degan taassurot bermasligi kerak. Desktop’da ikki panel yonma-yon; mobil qurilmada Chat/Code tablari bilan navbatma-navbat. Design, Projects, Files, Skills, Connections, Settings, Usage, Help, Admin va frontend-only auth sahifalari o‘z yo‘llarida qoladi. Backend, database, haqiqiy authentication serveri yoki yangi maxfiy credential qo‘shilmaydi. AI javoblari, login, fayl yuklash, tool/provider sozlamalari, analytics va editor saqlashi backend yoqilmagan joylarda frontend demo xatti-harakati bo‘lib qoladi. Sayt static Vite build orqali `dist` katalogidan ishlaydi, navigatsiya HashRouter’da qoladi.

## Dizayn yo‘nalishi

- **Dizayn harakati:** Manus task-composer uslubidan ilhomlangan, ammo TEYNEX identitetini saqlaydigan sokin productivity UI.
- **Asosiy tamoyillar:** vazifa kiritish markazda; keyingi amallar input yonida; project va tools aniq kontekstda; ortiqcha bezak va chalg‘ituvchi nazoratlar yo‘q.
- **Rang falsafasi:** neytral dark/light yuzalar kompozitsiyani sokin tutadi; mavjud ko‘k aksent faol model/tool/fokus holatlarini ko‘rsatadi.
- **Tartib paradigmasi:** chap sidebar’da Chat va workspace’lar; composer tepasida input’dan alohida Chat/Choose project strip’i, uning ostida ixcham task input’i va pastdagi action rail; Code route’da assistant paneli bilan fayl explorer/editor alohida yonma-yon; mobil Code ko‘rinishida Chat/Code tablari.
- **Imzo elementlari:** TEYNEX monogramma; yumaloq task composer; tanlangan project rangli belgi; ochiq Code route’da to‘liq file tree, CodeMirror, preview va terminal workbench.
- **Interaksiya falsafasi:** project tanlash joriy/new chat’ga yoziladi; attachment/tools `+` menyusida; `@` ulangan MCP serverlarini, `/` yoqilgan Skills’ni ixcham autocomplete’da taklif qiladi; tanlangan MCP/skill removable chip bo‘ladi; voice alohida; send faqat yuborishga tayyor input’da faollashadi; Code workspace file editlarini local browser storage’da saqlaydi, demo assistant remote AI ishlatmayotganini ochiq aytadi.
- **Animatsiya:** mavjud yengil o‘tishlar saqlansin; reduced-motion hurmat qilinsin; bezak uchun ortiqcha harakat qo‘shilmasin.
- **Tipografiya:** mavjud Inter/system sans UI matni uchun, monospace kod uchun; input matni barcha viewport’da kamida 16px’ga yaqin qoladi.
- **Brend mohiyati:** oddiy suhbatdan ixtisoslashgan ish joylariga oson o‘tadigan tartibli AI frontend; sokin, ravshan, qobiliyatli.
- **Brend ovozi:** qisqa va yordamchi. Misol: “Give TEYNEX a task to work on” va “Choose project”.
- **Wordmark va logo:** mavjud TEYNEX yozuvi, T belgisi va favicon saqlansin.
- **Brend rangi:** mavjud o‘ziga xos ko‘k aksent saqlansin.

## Loyiha tuzilishi

- `src/App.tsx`: chat, `/code`, workspace, settings, admin, frontend auth va xato yo‘llari.
- `src/pages/ChatPage.tsx`: asosiy chat, project biriktirish va shartli generated-file workbench.
- `src/pages/CodePage.tsx`: screenshot’da ko‘rsatilgan split coding workspace, demo task chat’i va browser-local starter project.
- `src/components/chat/ChatComposer.tsx`: alohida context strip’i, ixcham task input’i va project picker, attachment/tool menu, voice va send.
- `src/components/chat/`: model tanlagich, xabar ko‘rinishi va attachment preview’lari.
- `src/components/layout/`: chat-first sidebar, workspace navigatsiya, suhbat tarixi va app shell.
- `src/pages/DesignPage.tsx`, `ProjectsPage.tsx`, `WorkspacePages.tsx`, `SettingsPage.tsx`, `admin/`, `src/ide/`: saqlanadigan mavjud modullar; CodePage `src/ide/IdeWorkbench.tsx` ishchi muharriridan foydalanadi.
- `src/lib/`: frontend state, model/provider konfiguratsiyasi va demo xizmat adapterlari.
- `public/`: favicon, PWA manifest va barcha sahifalarni sanaydigan `manus-routes.json`.
- `dist/`: static production output.

## Hosting va cheklovlar

Faqat static frontend: managed server va database o‘chiq. Demo xatti-harakatini production backend deb ko‘rsatmaslik; provider maxfiy kalitlari brauzer build’iga kiritilmaydi. Build lockfile’dan o‘rnatib `dist/index.html` yaratadi. Canonical main’dagi so‘nggi checkpointdan keyingina, foydalanuvchi tasdig‘i bilan public build yangilanadi.
