# Panduan Menghubungkan Supabase ke SpeakPrep AI

Paket `@supabase/supabase-js`, `@supabase/ssr`, skema tabel + RLS (`supabase/schema.sql`), Next.js 16 Protected Routes (`src/proxy.ts`), halaman `/login`, dan mesin sinkronisasi cloud otomatis **sudah terpasang di kode**. Ikuti langkah berikut untuk mengaktifkannya dengan proyek Supabase Anda:

## 1. Salin Kredensial Proyek Supabase
1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan pilih proyek Anda (`IELTS_Project`).
2. Klik tombol **Connect** atau masuk ke **Project Settings -> API Keys**.
3. Salin **Project URL** dan **Publishable key** (`sb_publishable_...`, atau legacy **anon** key), lalu tambahkan ke file `.env.local` di root proyek ini:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

*(Aplikasi juga tetap mendukung nama variabel lama `NEXT_PUBLIC_SUPABASE_ANON_KEY` secara otomatis.)*

## 2. Jalankan Skema SQL + Explicit Grants + RLS
1. Di Supabase Dashboard, buka **SQL Editor -> New query**.
2. Salin seluruh isi file `supabase/schema.sql`, tempel ke SQL Editor, lalu klik **Run**.
3. Skrip tersebut akan membuat 3 tabel (`user_profiles`, `practice_sessions`, `vocab_cards`), memberikan `GRANT` eksplisit hanya ke role `authenticated`, dan mengaktifkan Row Level Security (`(select auth.uid()) = user_id`).

## 3. Protected Routes Otomatis & Restart Server
1. Setelah `NEXT_PUBLIC_SUPABASE_URL` dan key terisi di `.env.local`, restart dev server (`npm run dev`).
2. `src/proxy.ts` otomatis menyegarkan sesi auth via `getClaims()` dan mengarahkan pengunjung yang belum login ke halaman `/login` (dengan parameter `?next=...` agar kembali ke halaman tujuan setelah masuk).

## 4. (Opsional) Aktifkan Login Google OAuth & Verifikasi Email
1. Buka **Authentication -> URL Configuration** di Supabase Dashboard.
2. Tambahkan Redirect URL berikut:
   - Pengembangan lokal: `http://localhost:3000/auth/callback` dan `http://localhost:3000/auth/confirm`
   - Saat rilis publik: `https://domain-anda.com/auth/callback` dan `https://domain-anda.com/auth/confirm`
3. Di **Authentication -> Sign In / Providers -> Google**, aktifkan provider Google dan masukkan Client ID + Client Secret dari Google Cloud Console.

---

### Cara Kerja Keamanan
- **Sebelum `.env.local` diisi Supabase:** Aplikasi tetap bisa dipakai lokal dalam Mode Tamu tanpa error.
- **Setelah `.env.local` diisi Supabase:** Semua halaman latihan dilindungi oleh `src/proxy.ts` (`getClaims()`), data tersinkron otomatis antar perangkat per akun, dan saat keluar akun data latihan lokal dibersihkan sementara API Key BYOK tetap lokal demi keamanan.
