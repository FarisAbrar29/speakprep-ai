# Panduan Deploy Produksi & Maintenance — SpeakPrep AI

Panduan ini disiapkan untuk **Tahap 1B (Go-Live & Publik Beta)** agar aplikasi **SpeakPrep AI** dapat diakses publik secara aman melalui HTTPS dan tetap mudah diperbarui kapan saja tanpa mengganggu data pengguna.

---

## Langkah 1 — Jalankan Skrip SQL 1 Kali di Supabase

Buka **Supabase Dashboard → SQL Editor → New Query**, lalu jalankan file SQL berikut (cukup sekali per proyek):

1. [`supabase/account_delete.sql`](supabase/account_delete.sql) — mengaktifkan fungsi hapus akun mandiri (`public.delete_own_account()`) dari halaman `/settings`.
2. [`supabase/feedback.sql`](supabase/feedback.sql) — membuat tabel `public.user_feedback` untuk menampung pesan dari modal **"Beri Masukan / Bug"** di Sidebar.
3. [`supabase/storage.sql`](supabase/storage.sql) — *(jika belum pernah dijalankan)* membuat bucket privat `speaking-audio` + Storage RLS untuk sinkronisasi rekaman Speaking lintas perangkat.

---

## Langkah 2 — Push Kode ke GitHub

Folder proyek ini sudah diinisialisasi dengan Git (`branch: main`) dan `.gitignore` sudah memastikan `.env.local`, `node_modules/`, serta `.next/` **tidak ikut ter-upload**.

1. Buat repository kosong baru di [GitHub](https://github.com/new) (misal `speakprep-ai`, boleh **Private** atau **Public**).
2. Dari folder proyek `ielts-ai-prep`, jalankan:

```powershell
git add .
git status   # pastikan .env.local TIDAK muncul, .env.example boleh muncul
git commit -m "Initial release: SpeakPrep AI MVP+ siap publik beta"
git remote add origin https://github.com/<username-anda>/speakprep-ai.git
git push -u origin main
```

---

## Langkah 3A — Deploy ke Vercel *(Paling Cepat & Direkomendasikan)*

1. Buka [vercel.com/new](https://vercel.com/new) → login dengan GitHub → pilih repo `speakprep-ai`.
2. Di bagian **Environment Variables**, isi:
   - `NEXT_PUBLIC_SUPABASE_URL` = URL proyek Supabase Anda.
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = Publishable Key Supabase Anda.
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = *(opsional)* Site Key Cloudflare Turnstile jika sudah aktif.
   - **PENTING:** **JANGAN isi / kosongkan `GEMINI_API_KEY`** di Vercel agar **100% setiap pengguna wajib memakai API Key Gemini miliknya sendiri (BYOK)**.
3. Klik **Deploy**. Dalam 1–2 menit, Anda mendapatkan domain **HTTPS** otomatis (wajib agar izin mikrofon Speaking bekerja di HP Android & iOS).
4. Endpoint cek uptime tersedia di `https://<domain-anda>/api/health`.

---

## Langkah 3B — Alternatif: Deploy ke VPS + Docker

Jika Anda memilih VPS sendiri (Ubuntu dengan Docker & Compose):

```bash
git clone https://github.com/<username-anda>/speakprep-ai.git
cd speakprep-ai
cp .env.example .env.local
# Edit .env.local: isi NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
# Biarkan GEMINI_API_KEY kosong agar murni BYOK

npm run build
DOCKER_BASE_IMAGE=node:22-slim docker compose --env-file .env.local up -d --build
```

Letakkan reverse proxy dengan HTTPS otomatis (**Caddy** atau **Nginx + Certbot**) di depan port `3000`.

---

## Langkah 4 — Pengaturan Supabase Produksi

Di **Supabase Dashboard**:

1. **Authentication → URL Configuration:**
   - **Site URL:** `https://<domain-anda>`
   - **Redirect URLs:** tambahkan:
     - `https://<domain-anda>/auth/callback`
     - `https://<domain-anda>/auth/confirm`
     - `https://<domain-anda>/reset-password`
     - `http://localhost:3000/**` *(untuk testing lokal)*
2. **Authentication → Providers → Google:** aktifkan Google OAuth (masukkan Client ID & Secret dari Google Cloud Console dengan Redirect URI milik Supabase).
3. **Custom SMTP (disarankan saat Confirm Email dinyalakan):**
   - Server email bawaan Supabase dibatasi ±2 email/jam.
   - Daftar gratis di **Resend** atau **Brevo**, lalu isi kredensial di **Project Settings → Authentication → SMTP Settings** agar email verifikasi & Lupa Password selalu masuk inbox.
4. **Anti-Bot Server (Cloudflare Turnstile):**
   - Buat *Turnstile Widget* gratis di dashboard Cloudflare → salin **Site Key** ke env `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (lalu redeploy).
   - Buka **Authentication → Attack Protection → Enable Captcha protection**, pilih **Turnstile**, tempel **Secret Key**, lalu klik **Save**.

---

## Langkah 5 — Maintenance Berkelanjutan & Baca Masukan Pengguna

- **Membaca kritik & laporan bug:** buka **Supabase Dashboard → Table Editor → `user_feedback`** (bisa diurutkan dari terbaru atau difilter kategori `bug` / `feature` / `ux`).
- **Merilis pembaruan tanpa downtime & tanpa kehilangan data:**
  1. Edit & uji fitur baru di komputer lokal (`npm run dev` atau `npm run docker:up`).
  2. Pastikan `npm run lint`, `npx tsc --noEmit`, dan `npm run build` lulus.
  3. Jalankan:
     ```powershell
     git add .
     git commit -m "fix/feat: deskripsi singkat perubahan"
     git push
     ```
  4. **Vercel** otomatis mem-build & merilis versi terbaru dalam 1–2 menit (atau di **VPS + Docker**: `git pull && npm run build && DOCKER_BASE_IMAGE=node:22-slim docker compose up -d --build`).
  5. Seluruh akun, riwayat skor, Vocab Deck, dan rekaman audio di Supabase tetap utuh.
