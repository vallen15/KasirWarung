# TUGAS KELOMPOK 6 - BYTESTORM (TI 23 A2)
## Aplikasi: DeePOS Kasir Warung & Resto (PRD, MVP, FigCraft & Testing)

* **Kelompok**: Kelompok 6 - ByteStorm (Kelas TI 23 A2)
* **Anggota Kelompok**:
  1. Alif (Anggota 1)
  2. Nur Rahman Saleh (Anggota 2)
  3. Valen Purwaixna Saputra (Anggota 3)
* **Aplikasi Tugas**: DeePOS Kasir Warung & Resto (`id.multikreatif.deepos` - Pengembang: Multikreatif)
* **Tautan Google Play Store**: [https://play.google.com/store/apps/details?id=id.multikreatif.deepos](https://play.google.com/store/apps/details?id=id.multikreatif.deepos)

---

### Struktur Berkas di Dalam Paket Ini:

1. **FOLDER `01_Dokumen_PRD/`**
   - `PRD_DeePOS_Kasir_Warung_Resto.md` — Dokumen Product Requirement Document (PRD) lengkap sesuai 4 fokus pengujian Kelompok 6.
   - `PRD_DeePOS_Testing_MVP.md` — Spesifikasi Minimum Viable Product (MVP), Test Plan Maestro (4 Flow), dan Outline 10 Slide Presentasi.
   - `Gambar_Desain_UI/` — Tangkapan layar resolusi tinggi rancangan antarmuka 8 layar aplikasi DeePOS.

2. **FOLDER `02_Aplikasi_MVP/`**
   - `index.html` — Aplikasi prototipe POS mobile/web fungsional 100% end-to-end (mencakup 5 resep HPP lengkap, tambah bahan baku baru, antrean dapur KDS real-time, otorisasi PIN 4-digit dengan proteksi blokir 30 detik jika salah 3x, serta alur buka/tutup shift kasir & Z-Report).
   - `run.bat` — Pintasan 1-klik untuk membuka aplikasi langsung di browser Windows.
   - `README.md` — Panduan alur demo pengujian end-to-end.

3. **FOLDER `03_Desain_FigCraft/`**
   - `DeePOS_Mobile_Wireframes.figcraft` — File desain native FigCraft 8 layar dengan interaksi prototyping terhubung.

4. **FOLDER `04_Skrip_Pengujian_Maestro/`**
   - `kalkulator_hpp_flow.yaml` — Skrip otomasi pengujian akurasi fitur kalkulator HPP & resep bahan baku.
   - `antrean_dapur_kds_flow.yaml` — Skrip otomasi pengujian manajemen antrean pesanan aktif dapur (KDS).
   - `void_pin_auth_flow.yaml` — Skrip otomasi pengujian otorisasi PIN karyawan & proteksi salah PIN.
   - `buka_shift_flow.yaml` — Skrip otomasi pengujian alur buka/tutup shift kasir & rekonsiliasi kas.

5. **FOLDER `05_Aplikasi_Mobile_Expo/`**
   - Aplikasi mobile native enterprise lengkap berbasis **Expo SDK 52 & React Native (TypeScript)**.
   - Terintegrasi penuh dengan Zustand persistensi offline-first, modul kalkulator HPP real-time, KDS live elapsed timer, proteksi PIN anti-fraud persisten, modal kas keluar native, dan struk Z-Report thermal.
   - Mendukung eksekusi di Web (`run_expo_web.bat`), Android Emulator, dan Expo Go di ponsel fisik (`run_expo_mobile.bat`).
