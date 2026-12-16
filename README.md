# ResumeAce 📝

**ATS-friendly resume builder** with a live A4 preview, an ATS score checker and job-description keyword match. Works fully offline, on the web and as an Android app. Your data stays on your device.

Built with **React 19 + TypeScript + Vite**, PDFs with **pdf-lib**, Android app with **Capacitor**.

## ✨ Features

| Feature | Enna pannum |
|---|---|
| Import old resume | Unga pazhaya resume PDF or Word (.docx) upload pannaa, sections-ah auto-detect panni editor-la fill pannum. Device-laye nadakkum, file upload aagaadhu. Import aana apram ovvoru section-um check pannunga (scanned PDF-la text illa, adhu work aagaadhu) |
| Resume editor | Personal details, summary, experience, projects, skills, education, certifications, achievements. Add, delete, reorder pannalam |
| Live A4 preview | Type pannumbodhe resume eppadi irukkunu paakkalam, page count-oda |
| ATS score (0–100) | 6 categories: job keyword match, impact, sections, contact, length, language. Ovvonnukkum specific tips |
| JD keyword match | Job description paste pannaa matched ✓ / missing ✕ keywords kaattum. Tap panni skills-la add pannalam |
| Bullet coach | Ovvoru bullet-kum live feedback: action verb, numbers, length |
| 3 ATS-safe templates | Classic, Modern, Compact. Single column, standard headings |
| Text-based PDF | Selectable real text, so ATS correct-ah read pannum |
| Design | Accent colour, font size, section order |
| Plain-text copy | Naukri/company portal forms-la paste panna |
| Autosave + backup | Browser-la auto save, JSON backup export/import |

> **Note:** Every company's ATS ranks differently, so no tool can guarantee an exact score. ResumeAce scores what all ATS systems look for. Fix everything it flags and your resume is in great shape.

## 🗂 Structure

```
src/lib/ats.ts      ← ATS scoring engine + keyword extraction (pure, unit tested)
src/lib/pdf.ts      ← PDF builder (3 templates) + plain-text export
src/lib/sample.ts   ← example resume & job description
src/lib/files.ts    ← save/download + autosave
src/lib/extract.ts  ← text from PDF (pdf.js) / Word .docx
src/lib/parseResume.ts ← text → resume sections (pure, unit tested)
src/components/     ← Editor, AtsPanel, DesignPanel, Preview
tests/*.test.ts     ← unit tests
android/            ← Android project (Capacitor)
```

## 🚀 Run panna

Node.js **20 or 22 LTS** venum.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 11 unit tests
npm run build      # production build -> dist/
```

**Windows tip:** `npm install`-la error vandhaa, **Command Prompt** (cmd) use pannunga, Git Bash vendaam. Innum fail aanaa:
```
npm cache clean --force
rmdir /s /q node_modules
npm install
```

## 📱 Android app

```bash
npm run build
npx cap sync android
npx cap open android      # Android Studio-la open aagum → ▶ Run
```
Publish panradhukku munnadi `capacitor.config.ts`-la `appId`-ah unga own id-ah maathunga (e.g. `com.yourname.resumeace`), `android/` folder-ah delete pannunga, apram `npx cap add android` run pannunga. Play Store steps PDFMate README-la irukkura maadhiriye.

## 🌐 Web hosting (free)

`npm run build` → `dist/` folder-ah Vercel / Netlify / GitHub Pages-la upload pannunga.

## 🛣 Roadmap (next features)

- [ ] AI bullet rewriter & summary writer (Claude / OpenAI API, needs a small backend for the API key)
- [ ] Cover letter generator from the same data
- [ ] DOCX export
- [ ] Multiple resume versions (one per job)
- [x] Import from old resume PDF / Word (.docx)
- [ ] Import from LinkedIn PDF export (layout-specific tuning)
- [ ] More templates, Tamil UI
- [ ] Login + cloud sync (Firebase / Supabase)

## License
MIT
