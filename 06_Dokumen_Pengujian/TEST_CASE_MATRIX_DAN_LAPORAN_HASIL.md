# Test Case Matrix & Laporan Hasil Pengujian
## DeePOS Kasir Warung & Resto (`id.multikreatif.deepos` / Expo Build `com.bytestorm.warungpos` v1.5.0)

- **Kelompok**: Kelompok 6 – ByteStorm (TI 23 A2)
- **Repository GitHub**: `https://github.com/vallen15/KasirWarung` (branch `main`)
- **Backend Database**: Supabase Cloud (`https://kfdbrnyqizieefpurwvl.supabase.co` — Realtime KDS, Auth, Postgres RLS, RPC)
- **Role Teruji Live**:
  - `Owner` (`owner@deepos6.id` / PIN `1234` — akses penuh 6 tab: Kasir, Dapur, HPP, Laporan, Shift, Kelola)
  - `Kasir` (`kasir@deepos6.id` / PIN `1111` — akses Kasir & Shift; Void/Diskon >20%/Buka Laci wajib PIN Owner)
  - `Dapur` (`dapur@deepos6.id` / PIN `2222` — akses Antrean Dapur KDS & Cetak Checker)
- **Status Build & Verifikasi Akhir (v1.5.0 / Build 7)**:
  - `npm run typecheck` (`tsc --noEmit`): **PASS (0 Error)**
  - Automated Unit & Integration Test (`npm test` / Jest): **8 / 8 Suite, 48 / 48 Test Case PASS (100%)**
  - Live Supabase 3 Role + RPC PIN (`npm run verify:health`): **PASS (100%) & Scorecard 7/7 (100%)**
  - `npx expo-doctor`: **18 / 18 Checks Passed (No issues detected)**
  - Expo Production Bundle (`android` Hermes `.hbc` 956 modul & `web` 670 modul): **PASS (0 Error)**
  - Live Visual & Interactive Browser QA (8 alur penuh di `http://localhost:8081`): **8 / 8 PASS (0 Console Error, 0 Bug UI)**

---

## 1. Traceability & Test Case Matrix (48 Automated Tests + Live QA)

### A. Fokus 1–4 (Core POS, HPP, KDS, PIN & Shift)

| TC-ID | Fokus / Modul | AC Ref | Tipe Uji | Skenario Pengujian | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-HPP-01 | Kalkulator HPP | AC-1.2, AC-1.3 | Positive | Hitung HPP, Laba Kotor, dan Gross Margin menu *Ayam Geprek* | Total HPP `Rp 10.990`, Laba `Rp 11.010`, Margin `50.0%` | **PASS** |
| TC-HPP-02 | Kalkulator HPP | AC-1.2 | Positive | Hitung HPP seluruh 5 menu katalog utama | Semua menu menghasilkan HPP > 0 dan margin valid (bukan `NaN`) | **PASS** |
| TC-HPP-03 | Kalkulator HPP | AC-1.3 | Boundary | Harga jual lebih rendah dari Total HPP (Rp 8.000 < Rp 10.990) | Laba Kotor & Margin terdeteksi negatif (indikator merah) | **PASS** |
| TC-HPP-04 | Kalkulator HPP | AC-1.1 | Negative | Input kuantitas bahan baku `<= 0` atau bahan tidak terdaftar | Ditolak validasi `AC-1.1` / diabaikan tanpa merusak kalkulasi | **PASS** |
| TC-HPP-05 | Konversi Satuan | AC-1.2 | Positive | Beli `1 kg` Rp 45.000 dikonversi ke satuan resep `g` | Stok `1000 g`, modal `Rp 45/g` | **PASS** |
| TC-HPP-06 | Konversi Satuan | AC-1.2 | Positive | Beli `2 liter` Rp 40.000 dikonversi ke satuan resep `ml` | Stok `2000 ml`, modal `Rp 20/ml` | **PASS** |
| TC-HPP-07 | Konversi Satuan | AC-1.1 | Negative | Konversi tidak kompatibel (`kg -> ml`) atau harga/qty `<= 0` | Ditolak dengan pesan validasi jelas | **PASS** |
| TC-HPP-08 | Target Margin | AC-1.3 | Positive | Simulasi target margin `50%` untuk HPP `Rp 10.990` | Rekomendasi harga jual `Rp 22.000` (kelipatan Rp 500) | **PASS** |
| TC-HPP-09 | Stok Bahan | AC-1.4 | Boundary | Kapasitas porsi maksimum saat ayam tersisa `350 g` (150 g/porsi) | Kapasitas terbaca tepat `2` porsi | **PASS** |
| TC-HPP-10 | Stok Bahan | AC-1.4 | Negative | Validasi stok gabungan antar 2 menu memakai *Cup 16oz* sama (stok 2, pesan 3) | Pesanan ditolak, menampilkan kekurangan `Cup 16oz` (`3` vs `2`) | **PASS** |
| TC-HPP-11 | Diskon & PB1 | AC-1.2 | Positive | Subtotal Rp 100.000, Diskon Rp 20.000, PB1 10% | Taxable `Rp 80.000`, Pajak `Rp 8.000`, Total `Rp 88.000` | **PASS** |
| TC-HPP-12 | HPP Keranjang | AC-1.2 | Positive | Hitung total modal HPP keranjang (`2x Ayam Geprek`) | Total HPP keranjang tepat `Rp 21.980` (masuk Laporan Laba Rugi) | **PASS** |
| TC-KDS-01 | Antrean Dapur | AC-2.1 | Positive | Pesanan baru masuk & pengurutan FIFO | Tiket terlama otomatis tampil di urutan pertama (`waiting`) | **PASS** |
| TC-KDS-02 | Multi-Dapur | AC-2.2 | Positive | Order campuran Makanan & Minuman | Otomatis dipisah stasiun `DAPUR` (`kitchen`) & `BAR` (`bar`) | **PASS** |
| TC-KDS-03 | Open Bill KDS | AC-2.1 | Positive | Update Open Bill tambah menu ke meja yang sama | Tiket KDS diperbarui tanpa duplikasi order | **PASS** |
| TC-KDS-04 | Status KDS | AC-2.3 | State Transition | Transisi maju `Menunggu -> Dimasak -> Siap Saji -> Selesai` | Status berpindah urut & masuk Riwayat Selesai saat selesai | **PASS** |
| TC-KDS-05 | Recall KDS | AC-2.3 | Recovery | Recall tiket selesai dari tab Riwayat | Tiket kembali ke antrean aktif berstatus `Siap Saji` & sync Supabase | **PASS** |
| TC-PIN-01 | Otorisasi PIN | AC-3.1, AC-3.4 | Positive | Masukkan PIN Owner valid (`1234`) pada Void Pesanan | `Otorisasi Disetujui` & tercatat pada `audit_logs` Supabase | **PASS** |
| TC-PIN-02 | Lockout PIN | AC-3.2, AC-3.3 | Security | Salah PIN 3 kali berturut-turut, lalu coba PIN ke-4 | Percobaan ke-3 memicu blokir 30 detik & percobaan ke-4 ditolak | **PASS** |
| TC-PIN-03 | Lock Screen | AC-3.3 | Security | Login PIN Staf (`2222` → Dapur) + uji 3x salah PIN di Lock Screen | Role terdeteksi akurat & salah 3x memicu lockout 30 detik | **PASS** |
| TC-PIN-04 | Switch Staf | AC-3.4 | Resilience | Ganti staf via PIN saat insert `audit_logs` offline + PIN ada spasi | Tetap berhasil berpindah staf tanpa macet (non-blocking audit log) | **PASS** |
| TC-SHF-01 | Buka Shift | AC-4.1 | Negative | Buka Shift dengan modal awal `0`, `-50000`, atau `NaN` | Ditolak dengan pesan validasi `AC-4.1` | **PASS** |
| TC-SHF-02 | Rumus Shift | AC-4.2 | Positive | Modal `200rb` + Kas Masuk `50rb` + Tunai `150rb` + QRIS `85rb` - Keluar `30rb` | Kas Seharusnya tepat `Rp 370.000` (QRIS terpisah dari kas fisik) | **PASS** |
| TC-SHF-03 | Tutup Shift | AC-4.3, AC-4.4 | Positive | Kas fisik aktual `Rp 300.000` == Kas Seharusnya `Rp 300.000` | Status `KAS SEIMBANG (BALANCE)`, variance `Rp 0` | **PASS** |
| TC-SHF-04 | Tutup Shift | AC-4.4 | Boundary | Kas fisik aktual `Rp 215.000` > Kas Seharusnya `Rp 200.000` | Status `SELISIH LEBIH`, variance `+Rp 15.000` | **PASS** |
| TC-SHF-05 | Tutup Shift | AC-4.4 | Boundary | Kas fisik aktual `Rp 180.000` < Kas Seharusnya `Rp 200.000` | Status `SELISIH KURANG / TEKOR`, variance `-Rp 20.000` | **PASS** |
| TC-SHF-06 | Regresi Bug | AC-4.3, AC-4.4 | Critical Regression | Kas fisik aktual `Rp 0` saat Kas Seharusnya `Rp 250.000` | Dihitung aktual `Rp 0`, variance `-Rp 250.000` (`TEKOR`) | **PASS** |
| TC-SHF-07 | Tutup Shift | AC-4.3 | Negative | Input kas fisik negatif (`-1000`) | Ditolak sebelum penutupan shift | **PASS** |

### B. POS Pembayaran Dinamis, Kepatuhan Akun, Ketahanan Produksi & AI Assistant (Suite 05–08)

| TC-ID | Suite | Tipe Uji | Skenario Pengujian | Expected Result | Status |
|---|---|---|---|---|---|
| TC-POS-01 | `05_pos_and_playstore` | Positive | Saran uang tunai dinamis untuk Rp 24.200, Rp 135.000, Rp 1.250.000 | Semua saran `> total`, terurut naik, mendukung tagihan >100rb & >1jt | **PASS** |
| TC-POS-02 | `05_pos_and_playstore` | Positive | Format struk hanya dengan **Atas Nama** (tanpa No. WA) & Z-Report | Struk & Z-Report rapi tanpa wajib nomor WhatsApp | **PASS** |
| TC-POS-03 | `05_pos_and_playstore` | Build Integrity | Validasi file PNG, `assets/fonts/ionicons.ttf`, `app.json`, `eas.json` | Semua aset valid, plugin `expo-font` & profil APK/AAB terkonfigurasi | **PASS** |
| TC-POS-04 | `05_pos_and_playstore` | UI Integrity | Validasi seluruh nama `<Ionicons name="...">` di folder `src/` vs `Ionicons.json` | 0 nama ikon invalid di seluruh codebase | **PASS** |
| TC-AUTH-01 | `06_auth_compliance` | Negative / Positive | `resetPassword()` menolak email invalid & mengirim tautan untuk email valid | Validasi email jalan; `resetPasswordForEmail` dipanggil dengan email bersih | **PASS** |
| TC-AUTH-02 | `06_auth_compliance` | Security / Positive | `deleteMyAccount()` memanggil RPC `delete_own_account` lalu `signOut()` | Akun dihapus permanen & sesi dibersihkan; error RPC ditangani aman | **PASS** |
| TC-RES-01 | `07_stage2_resilience` | Recovery | `ErrorBoundary.getDerivedStateFromError` saat terjadi crash render | Aplikasi tidak crash putih/hitam; layar pemulihan *"Muat Ulang"* tampil | **PASS** |
| TC-RES-02 | `07_stage2_resilience` | Offline Resilience | `fetchAndHydrateStore()` gagal saat internet terputus | Data menu/stok sebelumnya **tetap utuh** (anti-wipe) + `OfflineBanner` tampil | **PASS** |
| TC-RES-03 | `07_stage2_resilience` | State Isolation | `clearSessionStores()` dipanggil saat Sign Out | Seluruh state POS, keranjang, KDS, Shift & Security bersih total | **PASS** |
| TC-RES-04 | `07_stage2_resilience` | Branding | Validasi `expo.splash.image` di `app.json` | Splash screen berlogo (`./assets/icon.png`) tersedia & valid | **PASS** |
| TC-AI-01 | `08_ai_assistant` | Positive | `analyzeBusinessPerformanceAI()` pada usaha sehat + piutang & stok kritis | Status `SEHAT`, saran bundling, penagihan piutang & restok tampil akurat | **PASS** |
| TC-AI-02 | `08_ai_assistant` | Boundary | `analyzeBusinessPerformanceAI()` pada margin `< 25%` | Status `KRITIS` dengan peringatan evaluasi HPP & harga jual | **PASS** |
| TC-AI-03 | `08_ai_assistant` | Positive | `analyzeHppAndShoppingAI()` mendeteksi bahan termahal & prediksi belanja | *Top cost driver* (`Ayam Fillet`) terdeteksi + daftar belanja bahan kritis & budget | **PASS** |
| TC-AI-04 | `08_ai_assistant` | Security / Anomaly | `analyzeShiftAnomaliesAI()` pada shift bersih vs shift bermasalah (tekor + 3x Void + lockout) | Shift bersih `AMAN (0/100)`, shift bermasalah `RISIKO_TINGGI (>=75/100)` | **PASS** |

---

## 2. Hasil Pengujian Visual & Interaktif Langsung (Live UI QA — `http://localhost:8081`)

| No | Layar / Alur | Hasil | Catatan Verifikasi |
|---|---|---|---|
| 1 | `AuthScreen` (Login, Mata Password, Lupa Password) | **PASS** | Toggle lihat/sembunyikan password, mode Lupa Password, & login live Supabase mulus |
| 2 | `PosScreen` & `PaymentModal` | **PASS** | Menu, keranjang, pajak 10%, saran tunai dinamis, hanya 1 kolom **Atas Nama** (0 kolom No. WA) |
| 3 | `KdsScreen` | **PASS** | Filter multi-stasiun (`Semua / Dapur / Bar`) & tab Riwayat / Recall rapi |
| 4 | `HppCalculatorScreen` + AI Optimizer | **PASS** | Kalkulator HPP, simulator margin, & kartu **AI Optimizer HPP & Prediksi Belanja** tampil penuh |
| 5 | `ReportScreen` + Asisten Analis Bisnis AI | **PASS** | Klik **Analisis AI** menampilkan `STATUS: SEHAT`, headline, highlight & 3 rekomendasi aksi |
| 6 | `ShiftScreen` + AI Detektor Anomali Shift | **PASS** | Rekonsiliasi kas, *Blind Count*, & kartu **AI Detektor Anomali Shift** tampil akurat |
| 7 | `ManageScreen` (4 Sub-Tab + Hapus Akun) | **PASS** | Menu/Stok/Staf/Toko rapi; tombol **Hapus Akun & Data Saya** tampil di tab Toko |
| 8 | Ikon Lock (`PinLockScreen`), Backspace & Ganti Role | **PASS** | 12 tombol PIN (`1–9`, `C Reset`, `0`, `⌫ Hapus`) tampil penuh; uji Backspace & switch Owner ↔ Kasir sukses |

---

## 3. Daftar Bug Ditemukan & Diperbaiki (Defect Resolution Log)

1. **DEF-001 (Critical — Fixed)**: `ShiftScreen.tsx` & `02_Aplikasi_MVP/index.html` memakai `parseFloat(val) || expectedCash` sehingga kas fisik `0` jatuh ke seimbang. **Diperbaiki** dengan `Number.isNaN` eksplisit (`TC-SHF-06`).
2. **DEF-002 (High — Fixed)**: Bypass PIN Void pada `CartDrawer.tsx`. **Diperbaiki** agar penghapusan/pembatalan pesanan wajib PIN Owner & masuk `audit_logs`.
3. **DEF-003 (High — Fixed)**: Transaksi Piutang/Kasbon sebelumnya belum memotong `ingredients.stock` di Supabase. **Diperbaiki** via `deductStockInSupabase()`.
4. **DEF-004 (High — Fixed)**: Ikon `Ionicons` tampak kosong pada APK Android standalone karena font belum tertanam native. **Diperbaiki** dengan menanam `assets/fonts/ionicons.ttf` lewat plugin `expo-font` + preload `Font.loadAsync(Ionicons.font)` di `App.tsx`.
5. **DEF-005 (High — Fixed)**: Tombol PIN tidak muncul / menyusut di layar kunci (`PinLockScreen`) & modal ganti akun pada Android akibat Yoga Flexbox `flex: 1` tanpa dimensi tetap serta kurangnya label tombol Backspace. **Diperbaiki** dengan grid piksel pasti (`252px`, tombol `76×54px`), tombol `⌫ Hapus` & `C Reset` eksplisit, `useRef` anti-ketukan hilang, dan non-blocking `audit_logs`.
6. **DEF-006 (High — Fixed)**: `fetchAndHydrateStore()` sebelumnya berisiko menimpa state layar menjadi kosong saat internet warung putus. **Diperbaiki** dengan anti-wipe error guard + `OfflineBanner` & tombol *Coba Lagi* (`TC-RES-02`).
7. **DEF-007 (Medium — Fixed)**: Sisa state keranjang/KDS/shift antar-akun saat Sign Out. **Diperbaiki** dengan `clearSessionStores()` (`TC-RES-03`).
8. **DEF-008 (Medium — Fixed)**: Update Open Bill ke meja yang sudah ada di KDS belum memperbarui tiket KDS lokal. **Diperbaiki** dengan upsert item pada `useKdsStore.ts` (`TC-KDS-03`).
9. **DEF-009 (Medium — Fixed)**: Cetak struk sebelumnya memakai `window.print()`. **Diperbaiki** menggunakan `expo-print` (format thermal 58mm) + Share WhatsApp.
10. **DEF-010 (Medium — Fixed)**: Modal CRUD di `ManageScreen.tsx` belum mendukung `ScrollView` & `onRequestClose` (tombol Back Android). **Diperbaiki** di seluruh 14 `<Modal>` + `keyboardShouldPersistTaps="handled"` + `useSafeAreaInsets()` pada `BottomTabNavigator`.
11. **DEF-011 (Medium — Fixed)**: Input No. WA pelanggan di `PaymentModal.tsx` tidak diperlukan oleh kasir warung. **Disederhanakan** menjadi 1 kolom penuh **Atas Nama** saja.
12. **DEF-012 (Medium — Fixed)**: Skrip Maestro di `04_Skrip_Pengujian_Maestro/` diselaraskan 1:1 dengan `com.bytestorm.warungpos` beserta `testID` & `accessibilityLabel` aktual.

---

## 4. Perintah Menjalankan Seluruh Pengujian

```powershell
cd "E:\semester 7\mobile testing\Tugas_DeePOS_Kasir_Warung_Resto_Kelompok_6_ByteStorm\05_Aplikasi_Mobile_Expo"

# 1. Jalankan semua pengujian sekaligus (TypeScript + 48 Jest Tests + Live Supabase 3 Role + Scorecard)
npm run verify:all

# 2. Hanya 48 automated Jest unit & integration tests
npm test

# 3. Pengujian UI E2E Android dengan Maestro CLI
maestro test ..\04_Skrip_Pengujian_Maestro\
```
