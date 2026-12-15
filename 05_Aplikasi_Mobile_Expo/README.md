# DeePOS Kasir Warung & Resto (Expo + Supabase Cloud)

Aplikasi kasir warung & resto mobile native berbasis **Expo SDK 52 / React Native (TypeScript)** yang terhubung 100% ke **Supabase Cloud (Auth, Postgres + RLS, Realtime KDS)**, mendukung **3 Role (`Owner`, `Kasir`, `Dapur`)**, **Dark/Light Mode + Tema Kustom**, **Open Bill & Pindah Meja**, **Diskon ber-PIN**, **Piutang/Kasbon**, **Laporan Laba Rugi (HPP)**, **Cetak Thermal 58mm (`expo-print`) & Share WhatsApp**, dan siap compile menjadi **APK Android**.

---

## Ringkasan Fitur & 3 Role

1. **Owner / Admin (`owner`)**:
   - Akses penuh ke semua tab: **Kasir**, **Dapur**, **HPP**, **Laporan**, **Shift**, dan **Kelola**.
   - **Kalkulator HPP & Gudang Bahan Baku**: BOM per menu, konversi satuan belanja pasar (`kg/liter` → `g/ml`), simulasi target margin % → saran harga jual, riwayat mutasi stok, serta pemotongan stok otomatis saat pembayaran.
   - **Laporan Penjualan & Laba Rugi (HPP)**: Filter periode (`Hari Ini / 7 Hari / 30 Hari / Semua`), Omzet vs Total HPP, Laba Kotor, Margin %, Menu Terlaris, pelunasan Piutang/Kasbon, Cetak PDF, & Share WhatsApp.
   - **Kelola Menu, Kategori, Meja, Staf & Profil Warung**: CRUD penuh tersimpan di Supabase.

2. **Kasir (`cashier`)**:
   - Akses **Kasir** & **Shift**.
   - **Open Bill (Bayar Nanti)**, **Pindah Meja**, **Diskon Transaksi** (wajib **PIN Owner** jika `> 20%`), pembayaran **Tunai / QRIS / Piutang**, serta cetak struk 58mm & kirim struk ke WhatsApp pelanggan.
   - **Buka/Tutup Shift**: Modal awal `> 0`, **Kas Masuk Tambahan**, **Kas Keluar Operasional**, **Buka Laci Kasir (ber-PIN)**, *Blind Count* rekonsiliasi selisih kas, & Riwayat Z-Report.

3. **Dapur / Koki (`kitchen`)**:
   - Fokus di layar **Antrean Dapur (KDS)** yang tersinkronisasi **real-time** melalui Supabase Realtime.
   - Filter **Multi-Dapur (`Dapur Makanan` & `Bar Minuman`)**, urutan **FIFO**, update status (`Menunggu` → `Sedang Dimasak` → `Siap Saji` → `Selesai`), tab **Riwayat / Recall**, serta cetak **Tiket Dapur (Kitchen Checker) 58mm**.

---

## Perintah Penting

```bash
cd 05_Aplikasi_Mobile_Expo

# 1. Jalankan pengujian otomatis (Jest - 27/27 PASS)
npm test

# 2. Verifikasi TypeScript (0 error)
npm run typecheck

# 3. Jalankan di HP (Expo Go) atau Web
npm start
npm run web

# 4. Compile APK Android (EAS Build Preview)
npx eas-cli login
npm run build:apk
```
