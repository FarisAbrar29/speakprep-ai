# SpeakPrep AI — Status Kemajuan & Rencana Pengembangan

> **Terakhir diperbarui:** 31 Desember 2026  
> **Lokasi Proyek:** `ielts-ai-prep` (Next.js 16.5.0 • React 19 • TypeScript • Tailwind CSS v4 • GSAP • Gemini API • Supabase • Docker)  
> **Tahap Saat Ini:** Publik Beta Live di Vercel (`https://speakprep-ai.vercel.app`) — Murni BYOK, Aman, Siap QA & Iterasi

---

## 1. Kemajuan Pengembangan Saat Ini (Sudah Terbangun & Terverifikasi)

### A. Fondasi UI/UX, PWA & Pengaman UX Publik
- [x] **Sistem Desain "Adventurer's Field Journal":** Light & Dark Mode konsisten (`src/app/globals.css`, `src/components/ThemeToggle.tsx`) dengan tipografi *Bricolage Grotesque*, *Inter*, dan *Source Serif 4* (`src/app/layout.tsx`) serta animasi GSAP.
- [x] **Navigasi Sidebar Kiri Responsif:** Menu navigasi utama disatukan ke Sidebar Kiri menempel di desktop dan drawer lipat di mobile (`src/components/DashboardSidebar.tsx`, `src/components/AccountButton.tsx`, `src/app/page.tsx`).
- [x] **PWA Siap Mobile:** Web manifest (`src/app/manifest.ts`) dan ikon aplikasi (`public/icon.svg`, `public/icon-maskable.svg`) agar dapat di-*"Add to Home Screen"*.
- [x] **Pengaman UX Publik:** Peringatan sebelum meninggalkan sesi aktif (`src/lib/useSessionGuard.ts`), pengecekan izin mikrofon awal (`src/components/MicCheckBanner.tsx`), dan fallback/retry otomatis Gemini API (`src/lib/gemini.ts`).
- [x] **Onboarding & Uji Koneksi BYOK:** Panduan 3 langkah setup pengguna baru (`src/components/OnboardingModal.tsx`), verifikasi koneksi API Key Gemini (`src/app/api/test-key/route.ts`), dan tes penempatan 8 soal (`src/app/placement/page.tsx`).

### B. 4 Modul IELTS Lengkap + 1v1 AI Talk + Vocab Deck
- [x] **Speaking Simulator (`src/app/practice/page.tsx`, `src/app/result/[id]/page.tsx`):**
  - Part 1, Part 2 (1 menit prep + timer bicara), Part 3, dan Full Simulation bertahap.
  - Examiner Gemini Natural TTS (pilihan karakter suara, aksen UK/AU/US, kecepatan) + equalizer mikrofon real-time (`VoiceOrb.tsx`) + Roda Topik (`TopicWheelModal.tsx`).
  - Evaluasi 4 rubrik resmi IELTS, Fluency Telemetry (WPM & deteksi *filler words*), putar ulang audio lokal (`IndexedDB`) + sinkronisasi cloud Supabase Storage, Coach Debrief interaktif (`CoachDebrief.tsx`), Shadowing Drill, simpan ke Vocab Deck, dan cetak/unduh **Rapor PDF**.
- [x] **1v1 AI Talk (`src/app/talk/page.tsx`):**
  - Partner bicara santai/sarkas dengan maskot 5 ekspresi (`MascotAvatar.tsx`, lip-sync + interaksi klik), mode bahasa fleksibel EN/ID, serta koreksi *Vocabulary* dan *Pronunciation* instan.
- [x] **AI Writing Evaluator (`src/app/writing/page.tsx`, `src/app/writing/[id]/page.tsx`):**
  - Academic Task 1 (150+ kata, 20 menit, dukungan upload gambar grafik multimodal) & Task 2 (250+ kata, 40 menit).
  - Live word counter, countdown timer, evaluasi 4 rubrik, *Sentence Upgrades Band 8.0+*, *Model Essay*, simpan ke Vocab Deck, dan cetak/unduh **Rapor PDF**.
- [x] **Reading Lab (`src/app/reading/page.tsx`):**
  - 8 passage kurasi standar Cambridge (`src/data/reading/`) dengan grader otomatis (`src/lib/grading.ts`, `src/components/CambridgeQuestionList.tsx`) untuk TFNG, YNNG, Pilihan Ganda Tunggal/Majemuk, Matching Headings/Information, dan Completion.
  - Tampilan split-screen dengan timer, kutipan bukti jawaban, dan fitur **klik kata Inggris mana saja** untuk kamus kontekstual AI (`src/app/api/reading/define/route.ts`) + simpan 1-klik ke Vocab Deck.
- [x] **Listening Studio (`src/app/listening/page.tsx`):**
  - 8 set audio Part 1–4 (`src/data/listening/`) dibacakan otomatis oleh Multi-Speaker Gemini Natural TTS (otomatis membedakan suara antar pembicara), pilihan aksen & speed, dan transkrip interaktif.
- [x] **Vocab & Pronunciation Deck (`src/app/vocab/page.tsx`):**
  - Flashcard Drill dengan TTS, sistem penjadwalan **Spaced Repetition (SRS / SM-2)**, filter jatuh tempo / hafal / belum hafal, mode Shadowing, tambah kartu manual, plus 304 kata starter terkurasi di 15 tema (`src/data/vocab/`).
- [x] **Full IELTS Mock Exam (`src/app/mock/page.tsx`):**
  - Ujian 4 skill berurutan (Listening → Reading → Writing Task 2 → Speaking Part 2) dengan 1 **Rapor Overall IELTS Band** terpadu yang dapat dicetak ke PDF.

### C. Analitik Progres, Akun & Cloud Sync (Supabase)
- [x] **Dashboard 4-Skill Terpadu (`src/app/page.tsx`):**
  - Maskot **Streak Pet Reaktif** (`StreakPetCard.tsx`: beku + menggigil saat streak 0, api hangat saat streak aktif, api membara saat target harian tercapai).
  - Heatmap 20 minggu (`ContributionHeatmap.tsx`), Grafik Tren Band Score (`BandTrendChart.tsx`), Peta 4 Skill & Deteksi Kelemahan Terbesar + CTA latihan, Study Plan Adaptif, export jadwal `.ics` (`src/lib/ics.ts`), serta Backup/Import `.json` (`BackupModal.tsx`).
- [x] **Supabase Auth, Protected Routes & Sinkronisasi Cloud:**
  - Next.js 16 Route Protection (`src/proxy.ts`, `src/lib/supabase/proxy.ts`) menggunakan `supabase.auth.getClaims()` + dukungan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` & legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`src/lib/supabase/env.ts`).
  - Halaman masuk/daftar penuh (`src/app/login/page.tsx`), endpoint OTP & OAuth callback (`src/app/auth/confirm/route.ts`, `src/app/auth/callback/route.ts`), dan modal akun (`src/components/AuthModal.tsx`).
  - Skema Postgres + explicit `GRANT` + Row Level Security (`supabase/schema.sql`), Storage RLS (`supabase/storage.sql`), serta mesin sinkronisasi otomatis dua arah (`src/components/AuthSyncProvider.tsx`, `src/lib/supabase/sync.ts`, `src/lib/supabase/audioSync.ts`, `src/lib/storage.ts`).
  - *Isolasi keamanan:* Data latihan per akun terisolasi di cloud & dibersihkan lokal saat logout, sedangkan API Key BYOK pengguna tetap tersimpan lokal di browser.

### D. Stabilitas, Perbaikan Bug & Dockerisasi Localhost
- [x] **Perbaikan Crash `RangeError: Maximum call stack size exceeded` pada TTS Player:** Menambahkan penjaga idempotensi (`stopped`) dan parameter `wasStopped` pada callback `onEnd` di `src/lib/ttsClient.ts` serta membersihkan referensi handle sebelum `stop()` di `src/app/listening/page.tsx` dan `src/app/mock/page.tsx`.
- [x] **Perbaikan Spam Panggilan Gemini API:** Mengubah dependensi input topik kustom ke `customTopicRef` di `src/app/practice/page.tsx` dan `src/app/writing/page.tsx` agar API tidak terpanggil setiap kali pengguna mengetik huruf.
- [x] **Pembersihan Peringatan Console Browser:** Guard GSAP untuk elemen `.heatmap-cell` di `ContributionHeatmap.tsx` dan atribut `data-scroll-behavior="smooth"` pada `<html>` di `src/app/layout.tsx`.
- [x] **Pembersihan 24 Isu ESLint:** Menyelesaikan 18 error dan 6 warning di seluruh halaman & komponen (termasuk aturan `react-hooks/set-state-in-effect`, `purity`, `immutability`, `exhaustive-deps`, dan unused variables) hingga `npm run lint` bersih total.
- [x] **Kontainerisasi Docker Produksi (Standalone):**
  - Mengaktifkan `output: "standalone"` di `next.config.ts`.
  - Membuat `.dockerignore`, `Dockerfile` (non-root user `nextjs`, memaketkan build standalone ke base image Node 22 lokal `sbx/hermes-agent:latest` yang dapat di-override via `DOCKER_BASE_IMAGE=node:22-slim` untuk cloud/CI), dan `docker-compose.yml` (`speakprep-ai` port `3000:3000`, rahasia `.env.local` disuntikkan saat runtime melalui `env_file`).
  - Menambahkan script praktis `npm run docker:up` dan `npm run docker:down` di `package.json`.

### E. Pengamanan Aplikasi & Anti-Bot (Hardening Publik)
- [x] **Proteksi Sesi & Rate Limit `/api/*` (`src/lib/supabase/proxy.ts`, `src/lib/rateLimit.ts`):** Seluruh endpoint `/api/*` wajib login (`401 JSON` bila belum terautentikasi) dan dibatasi *sliding-window rate limit* (`429 JSON` + `Retry-After`) per pengguna / IP.
- [x] **Validasi Ukuran & MIME Upload (`src/lib/uploadGuard.ts`):** Guard pada `/api/evaluate` (maks 15 MB/file & 30 MB total), `/api/shadowing` (maks 15 MB audio & 2.000 karakter), `/api/talk` (maks 15 MB audio & 4.000 karakter), serta `/api/writing/evaluate` (maks 15.000 karakter esai & 5 MB gambar grafik).
- [x] **HTTP Security Headers (`next.config.ts`):** Menonaktifkan `X-Powered-By` dan memasang `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (tetap mengizinkan `microphone=(self)`), dan `Strict-Transport-Security`.
- [x] **CAPTCHA Opsi 2 (`src/components/FieldJournalCaptcha.tsx`):** Interaksi **Geser Stempel Jurnal** (*pointer/touch/keyboard accessible*) dipadukan dengan lapisan anti-bot server **Cloudflare Turnstile** opsional (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) yang terintegrasi ke form masuk, daftar, dan lupa password di `src/app/login/page.tsx`.
- [x] **Deteksi Email Sudah Terdaftar:** `src/app/login/page.tsx` dan `src/components/AuthModal.tsx` menampilkan *"Akun sudah terdaftar..."* baik saat `Confirm email` aktif maupun nonaktif.
- [x] **Isolasi API Key BYOK per Akun:** `localStorage` API Key dipisahkan per `user_id` (`src/lib/storage.ts`, `src/components/AuthSyncProvider.tsx`, `src/components/ApiKeyModal.tsx`) dengan migrasi otomatis key lama dan pembersihan saat hapus akun (`src/app/settings/page.tsx`).
- [x] **Banner Pengingat BYOK (`src/components/ByokRequiredBanner.tsx`):** Muncul otomatis pada `/practice`, `/writing`, `/talk`, dan `/mock` ketika user belum memasang Gemini API Key, dengan tombol 1-klik **"Pasang API Key Gratis"** langsung di halaman.
- [x] **Kompatibilitas Penuh iOS Safari / iPhone & iPad:** Helper perekam lintas OS & normalisasi MIME (`src/lib/audioRecorder.ts`, `src/lib/supabase/audioSync.ts`) di seluruh 5 alur perekaman (`practice`, `talk`, `mock`, `ShadowingModal`, `CoachDebrief`), audio unlock & pemutar `<audio>` bersama untuk TTS (`src/lib/ttsClient.ts`), resume `AudioContext`, ikon Home Screen PNG `180×180` (`src/app/apple-icon.tsx`), `viewportFit: 'cover'` (`src/app/layout.tsx`), serta safe-area & anti-zoom input `16px` mobile (`src/app/globals.css`).
- [x] **Ekspansi Bank Soal & Konten AI (Opsi 2):** Generator Reading AI (`POST /api/reading/generate`, `src/app/reading/page.tsx`), Generator Listening AI Multi-Speaker (`POST /api/listening/generate`, `src/app/listening/page.tsx`), dan Bank 6 Grafik Bawaan Writing Task 1 SVG→PNG (`src/data/writingCharts.ts`, `src/app/writing/page.tsx`: Line, Bar, Pie, Horizontal Bar, Table, Process).
- [x] **Upgrade UX Reading Lab Ala CD-IELTS:** Panel bacaan *sticky split-screen* di desktop + switcher tab `Bacaan / Soal` di mobile, tombol lompat cepat paragraf (`A/B/C/...`), kontrol ukuran font (`A-/A+`), navigator nomor soal `1..N`, sorot bukti otomatis pasca-submit, kontras tinggi opsi terpilih pada `CambridgeQuestionList.tsx`, dan scrollbar adaptif Dark/Light (`color-scheme`).
- [x] **Kotak Masukan & Lapor Bug:** Modal `src/components/FeedbackModal.tsx` (diakses dari tombol **"Beri Masukan / Bug"** di Sidebar Kiri), endpoint `POST /api/feedback`, dan skema RLS `public.user_feedback` (`supabase/feedback.sql` & `supabase/schema.sql`).
- [x] **Landing Page Publik, OpenGraph & Vercel Analytics:** Halaman depan marketing `/welcome` (`src/app/welcome/page.tsx`, `src/components/WelcomeLanding.tsx`) dengan demo rapor evaluasi AI interaktif (Speaking/Writing/Full Mock), grid 8 modul, panduan 3 langkah BYOK, FAQ, dan redirect otomatis `/` → `/welcome` bagi pengunjung yang belum login (`src/lib/supabase/proxy.ts`). Dilengkapi kartu pratinjau share media sosial `1200×630` (`src/app/opengraph-image.tsx`), metadata OpenGraph/Twitter, serta pelacakan `@vercel/analytics` (`src/app/layout.tsx`).
- [x] **Kesiapan Deploy Produksi (Tahap 1B):** Endpoint publik `GET /api/health`, `next.config.ts` adaptif Vercel/Docker/Linux, `.gitignore` mengizinkan `.env.example`, repositori Git lokal terinisialisasi (`branch: main`), dan panduan rilis lengkap di `DEPLOY_GUIDE.md`.

### F. Status Verifikasi Teknis Terbaru
- `npm run lint` — **Lulus (0 error, 0 warning)**.
- `npx tsc --noEmit` — **Lulus (0 error TypeScript)**.
- `npm run build` (Next.js 16.5.0 Turbopack) — **Lulus (`38/38` halaman statis + dynamic routes + `/welcome` + `/opengraph-image` + `/apple-icon` + `/api/reading/generate` + `/api/listening/generate` + `/api/feedback` + `/api/health` + `/reset-password` + `/settings` + `/mock` + `/api/shadowing` + `ƒ Proxy (Middleware)` + output `standalone`)**.
- **Docker Localhost (`speakprep-ai`):** Terverifikasi berjalan di `http://localhost:3000` (`/` → `307` redirect ke `/login`, `/login` → `200 OK`, `/manifest.webmanifest` → `200 OK`).
- **Produksi Live Vercel (`https://speakprep-ai.vercel.app`):** Terverifikasi aktif (`GET /` → `307 /login`, `GET /login` → `200 OK`, `GET /manifest.webmanifest` → `200 OK`, `GET /api/health` → `200 OK`, `POST /api/question` tanpa login → `401`, serta HTTP Security Headers lengkap aktif).

---

## 2. Rencana Pengembangan Ke Depan (Development Roadmap)

### Tahap 1 — Go-Live & Publik Beta *(Prioritas Terdekat)*
- [x] **Lupa Password & Halaman Pengaturan Profil:** Alur *Forgot / Reset Password* (`resetPasswordForEmail` di `/login`, halaman `/reset-password`, pengecualian di `src/lib/supabase/proxy.ts`), halaman `/settings` (ubah nama tampilan, ganti password, hapus akun permanen dengan konfirmasi), SQL RPC `public.delete_own_account()` (`supabase/account_delete.sql` & `supabase/schema.sql`), plus tautan di Sidebar Kiri & `AuthModal`.
- [x] **Hardening Error BYOK & Template Environment:** Pesan error Bahasa Indonesia untuk API Key tidak valid (`401/403`) & kuota habis (`429`) di `src/lib/gemini.ts`, serta file template `.env.example` tanpa nilai rahasia.
- [x] **Persiapan Deploy & Repository (Tahap 1B Kode):** Fitur **"Beri Masukan / Bug"** (`user_feedback`), healthcheck `/api/health`, `next.config.ts` siap Vercel/Docker, inisialisasi Git (`main`), dan panduan lengkap [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md).
- [x] **Deploy Produksi Live di Vercel (`https://speakprep-ai.vercel.app`):** Push ke GitHub → deploy otomatis di Vercel dengan HTTPS, env Supabase aktif, dan `GEMINI_API_KEY` kosong agar 100% murni BYOK.
- [ ] **Penguatan Dashboard Supabase & Anti-Bot Server (Opsional Lanjutan):** Pastikan `Site URL` & `Redirect URLs` (`https://speakprep-ai.vercel.app/**`) serta skrip SQL (`account_delete.sql`, `feedback.sql`, `storage.sql`) aktif; lanjut pasang Custom SMTP (Resend/Brevo), Google OAuth, dan Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
- [ ] **QA Lintas Perangkat:** Uji sinkronisasi akun yang sama di Laptop & HP, uji izin mikrofon di Chrome Android & Safari iOS, dan uji pesan error saat kuota API BYOK habis.

### Tahap 2 — Fitur Peningkat Retensi & Kedalaman Belajar *(Selesai)*
- [x] **Mode Shadowing / Pronunciation Drill:** Backend `POST /api/shadowing` (`src/lib/gemini.ts`, `src/app/api/shadowing/route.ts`) & modal `ShadowingModal.tsx` terpasang di kalimat Band 8.0+ (`/result/[id]`) dan kartu `/vocab` (playback native + rekam tiruan + feedback akurasi per kata dari AI).
- [x] **Spaced Repetition System (SRS / SM-2) di Vocab Deck:** Mesin penjadwalan SRS (`src/lib/srs.ts`, `rateVocabCardSrs` di `src/lib/storage.ts`) terpasang di `/vocab` dengan filter *Jatuh Tempo*, 4 tombol rating (*Lupa, Sulit, Bagus, Mudah*) berinterval dinamis, dan sinkronisasi otomatis ke Postgres.
- [x] **Sinkronisasi Audio Speaking ke Supabase Storage:** Skrip bucket privat + Storage RLS (`supabase/storage.sql`, `supabase/schema.sql`) dan modul upload/download (`src/lib/supabase/audioSync.ts`) terpasang di `/practice`, `/result/[id]`, dan hapus sesi di Dashboard.
- [x] **Full IELTS Mock Exam (4 Skill Beruntun):** Halaman `/mock` (`src/app/mock/page.tsx`) menjalankan Listening → Reading → Writing Task 2 → Speaking Part 2 secara berurutan, menyimpan sesi ke 4 modul, dan menerbitkan **1 Rapor Overall IELTS Band** (termasuk cetak PDF) dengan akses langsung dari Sidebar Kiri & Dashboard.

### Tahap 3 — Skala Publik & Operasional *(Saat Pengguna Ramai)*
- [ ] **Opsi Non-BYOK (Freemium / Kredit AI Terkelola):** Kuota harian gratis dari server + paket top-up/langganan (misal integrasi Midtrans/Xendit) dilengkapi rate-limiting backend bagi user yang tidak ingin membuat Gemini API Key sendiri.
- [x] **Landing Page Publik (`/welcome`) & OpenGraph Preview:** Halaman depan marketing sebelum `/login` (`src/app/welcome/page.tsx`, `src/components/WelcomeLanding.tsx`), redirect pintar `/` → `/welcome`, dan kartu preview media sosial `src/app/opengraph-image.tsx`.
- [ ] **Monitoring & Analytics:** `@vercel/analytics` sudah terpasang di `src/app/layout.tsx` (tinggal aktifkan tab Analytics di Vercel Dashboard); error tracking opsional (Sentry) menyusul saat trafik tinggi.
