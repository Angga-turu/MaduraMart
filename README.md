# MaduraMart — Phase 1 Foundation

Fondasi frontend MaduraMart, aplikasi SaaS Point of Sale multi-toko.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Lucide React
- Recharts (siap dipakai untuk grafik)
- Supabase (akan dihubungkan pada fase autentikasi dan database)

## Persyaratan

- Node.js 20.19+ atau 22.12+
- npm

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite.

## Build produksi

```bash
npm run typecheck
npm run build
npm run preview
```

Hasil build berada di folder `dist/`.

## Struktur

```text
src/
  app/             # shell aplikasi dan navigasi
  components/      # komponen UI reusable
  features/        # modul per fitur
  lib/             # helper dan integrasi eksternal
  styles/          # stylesheet global
  types/           # tipe TypeScript
```

## Keputusan produk yang sudah dikunci

- Model: SaaS multi-tenant
- Platform: web responsif
- Trial: gratis 7 hari
- Konektivitas: online-first
- Mata uang: multi-currency
- Identitas visual: navy, putih, hijau

## Catatan penting

Versi ini adalah **fondasi UI/frontend**, bukan aplikasi produksi yang sudah memiliki autentikasi, database, isolasi tenant, pembayaran, atau kontrol langganan sungguhan. Data pada dashboard masih berupa data contoh. Jangan gunakan untuk transaksi bisnis nyata sebelum fase backend, RLS, validasi server, dan pengujian keamanan selesai.

## Langkah berikutnya

1. Buat repository GitHub bernama `maduramart`.
2. Ekstrak folder proyek ini.
3. Jalankan `npm install` lalu `npm run dev`.
4. Hubungkan Supabase pada Fase 2.
5. Implementasikan autentikasi, organisasi/toko, membership, dan RLS sebelum memasukkan data pelanggan.

## Batasan UI fase 1

Navigasi modul selain Dashboard masih berupa kerangka visual; halaman modul akan dibuat bertahap. Pemilih mata uang saat ini mengubah format tampilan nilai contoh, bukan melakukan konversi kurs. Untuk implementasi multi-currency produksi, setiap toko perlu memiliki mata uang dasar, transaksi menyimpan kode mata uang dan nilai saat transaksi, serta konversi kurs harus memiliki sumber dan timestamp yang jelas.


## Fase 2 — Supabase Auth & Multi-Tenant

### 1. Instal dependensi
```bash
npm install
```
`@supabase/supabase-js` sudah ditambahkan ke `package.json`.

### 2. Siapkan environment
Salin `.env.example` menjadi `.env.local`, lalu isi:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```
Jangan commit `.env.local`. File tersebut sudah masuk `.gitignore`.

### 3. Jalankan migrasi database
Di Supabase Dashboard, buka **SQL Editor > New query**. Salin seluruh isi file:
`supabase/migrations/202612240001_phase2_auth_multitenant.sql`
lalu tekan **Run**.

Migrasi ini membuat profil, organisasi, toko, anggota toko, langganan trial 7 hari, trigger profil, fungsi pembuatan toko, dan kebijakan RLS dasar.

### 4. Pengaturan Auth
Di Supabase Dashboard buka **Authentication > URL Configuration**:
- Site URL untuk pengujian lokal: `http://localhost:5173`
- Tambahkan Redirect URL: `http://localhost:5173/**`
- Saat domain produksi siap, tambahkan domain produksi dan URL callback yang digunakan.

Pastikan email confirmation sesuai kebijakan yang diinginkan. Jika aktif, pengguna harus mengeklik tautan verifikasi sebelum dapat login.

### 5. Jalankan dan uji
```bash
npm run dev
```
Uji alur: daftar akun > verifikasi email (jika diminta) > login > buat toko pertama. Tabel `subscriptions` akan memiliki status `trialing` dengan masa 7 hari.

### Catatan keamanan dan batasan Fase 2
- Hanya `sb_publishable_...` yang boleh digunakan pada frontend. Jangan pernah memasukkan Secret Key/service_role ke Vite, browser, atau GitHub.
- RLS pada migrasi ini melindungi akses baca dan pembaruan dasar untuk profil/toko. Operasi keuangan, produk, stok, transaksi, undangan anggota, dan hak Super Admin belum dibuat.
- Pembuatan toko pertama dilakukan melalui fungsi database `create_first_store`, bukan dengan mengirim `store_id` dari browser.
- Trial 7 hari dicatat di database, tetapi penegakan akses langganan penuh di backend dan pembayaran gateway belum termasuk tahap ini.
- Dashboard yang terlihat setelah login masih dashboard DEMO dengan data contoh. Modul POS, produk, inventaris, dan laporan belum terhubung ke data nyata.
- Sebelum produksi, lakukan pengujian keamanan RLS, alur email, reset password, dan verifikasi seluruh kebijakan dengan akun dari dua toko berbeda.
- GitHub Pages hanya hosting statis; untuk deployment Vite modern dan environment variables gunakan hosting seperti Vercel atau Netlify. Jangan menganggap website produksi sudah tersambung sebelum build dan konfigurasi environment dilakukan.
