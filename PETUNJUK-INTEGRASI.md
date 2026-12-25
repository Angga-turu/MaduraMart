# Petunjuk pemasangan Fase 3 MaduraMart

1. Buka Supabase Dashboard → SQL Editor → New query.
2. Salin seluruh isi `supabase/migrations/202612240002_phase3_products_inventory.sql`, tempel, lalu tekan Run.
3. Unggah tiga file patch ke repository pada path yang sama persis.
4. Di `src/app/App.tsx`, tambahkan:
   - `import { ProductInventoryPage } from "../features/inventory/ProductInventoryPage";`
   - `import "../styles/phase3-inventory.css";`
5. Di dalam `<main className="main-area">`, sebelum dashboard lama, render halaman produk saat menu dipilih:
   `{(active === "Produk" || active === "Persediaan") ? <ProductInventoryPage currency={currency} /> : <div className="page-content"> ...dashboard lama... </div>}`
   Bungkus seluruh blok dashboard lama yang saat ini memakai `<div className="page-content">` sampai tag penutupnya dengan kondisi ternary tersebut. Jangan hapus dashboard.
6. Commit ke `main`, tunggu GitHub Actions hijau, lalu buka situs MaduraMart.

Fase ini membuat katalog produk dan pencatatan stok masuk/keluar. RLS membatasi data berdasarkan toko; owner/admin mengelola produk, owner/admin/supervisor mengubah stok, dan kasir hanya membaca. Pengurangan stok otomatis dari transaksi kasir baru disambungkan pada Fase 4.

Jangan pernah memasukkan Supabase service_role key ke frontend atau GitHub. Gunakan hanya URL dan publishable key di konfigurasi frontend.
