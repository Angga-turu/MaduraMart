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
