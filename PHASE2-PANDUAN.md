# Panduan Pemasangan Fase 2 MaduraMart

1. Ekstrak ZIP dan buka folder `maduramart`.
2. Buat file `.env.local` berdasarkan `.env.example`.
3. Isi Project URL dan Publishable Key dari Supabase.
4. Buka Supabase > SQL Editor > New query.
5. Salin seluruh isi `supabase/migrations/202612240001_phase2_auth_multitenant.sql`, lalu tekan Run.
6. Buka Supabase > Authentication > URL Configuration. Tambahkan `http://localhost:5173` dan `http://localhost:5173/**`.
7. Di terminal folder proyek jalankan `npm install`, lalu `npm run dev`.
8. Daftar akun dengan email aktif. Jika konfirmasi email aktif, verifikasi email dahulu.
9. Login, lalu buat toko pertama. Database otomatis mencatat trial 7 hari.
10. Untuk publikasi, gunakan Vercel/Netlify dan masukkan dua environment variables yang sama di pengaturan hosting.

Jangan bagikan password database, Secret Key, atau service_role key. File `.env.local` jangan diunggah ke GitHub.
