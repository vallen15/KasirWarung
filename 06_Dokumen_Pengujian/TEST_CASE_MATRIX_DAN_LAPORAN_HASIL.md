# Test Case Matrix & Laporan Hasil Pengujian
## DeePOS Kasir Warung & Resto (`id.multikreatif.deepos` / Expo Build `com.bytestorm.warungpos`)

- **Kelompok**: Kelompok 6 – ByteStorm (TI 23 A2)
- **Backend Database**: Supabase Cloud (`https://kfdbrnyqizieefpurwvl.supabase.co` — Realtime KDS, Auth, Postgres RLS)
- **Role Teruji**: `Owner` (akses penuh), `Kasir` (Kasir & Shift), `Dapur` (Antrean KDS)
- **Status Build & Verifikasi**:
  - `npm run typecheck` (`tsc --noEmit`): **PASS (0 Error)**
  - Automated Unit & Logic Test (`npm test` / Jest): **27 / 27 PASS (100%)**
  - Expo Metro Bundle Export (Android & Web): **PASS (0 Error)**

---

## 1. Traceability & Test Case Matrix (4 Fokus Pengujian Utama + Fitur Operasional)

| TC-ID | Fokus / Modul | AC Ref | Tipe Uji | Skenario Pengujian | Expected Result | Status |
|---|---|---|---|---|---|---|
| TC-HPP-01 | Kalkulator HPP | AC-1.2, AC-1.3 | Positive | Hitung HPP, Laba Kotor, dan Gross Margin menu *Ayam Geprek* | Total HPP `Rp 10.990`, Laba `Rp 11.010`, Margin `50.0%` | **PASS** |
| TC-HPP-02 | Kalkulator HPP | AC-1.2 | Positive | Hitung HPP seluruh 5 menu katalog utama | Semua menu menghasilkan HPP > 0 dan margin valid (bukan `NaN`) | **PASS** |
| TC-HPP-03 | Kalkulator HPP | AC-1.3 | Boundary | Harga jual lebih rendah dari Total HPP (mis. Rp 8.000 < Rp 10.990) | Laba Kotor & Margin terdeteksi negatif (indikator merah) | **PASS** |
| TC-HPP-04 | Kalkulator HPP | AC-1.1 | Negative | Input kuantitas bahan baku `<= 0` atau bahan tidak terdaftar | Ditolak oleh validasi `AC-1.1` / diabaikan tanpa merusak kalkulasi | **PASS** |
| TC-HPP-05 | Konversi Satuan | AC-1.2 | Positive | Beli `1 kg` Rp 45.000 dikonversi ke satuan resep `g` | Stok `1000 g`, modal `Rp 45/g` | **PASS** |
| TC-HPP-06 | Konversi Satuan | AC-1.2 | Positive | Beli `2 liter` Rp 40.000 dikonversi ke satuan resep `ml` | Stok `2000 ml`, modal `Rp 20/ml` | **PASS** |
| TC-HPP-07 | Konversi Satuan | AC-1.1 | Negative | Konversi tidak kompatibel (`kg -> ml`) atau harga/qty `<= 0` | Ditolak dengan pesan validasi jelas | **PASS** |
| TC-HPP-08 | Target Margin | AC-1.3 | Positive | Simulasi target margin `50%` untuk HPP `Rp 10.990` | Rekomendasi harga jual `Rp 22.000` (kelipatan Rp 500) | **PASS** |
| TC-HPP-09 | Stok Bahan | AC-1.4 | Boundary | Hitung kapasitas porsi maksimum saat ayam tersisa `350 g` (150 g/porsi) | Kapasitas terbaca tepat `2` porsi | **PASS** |
| TC-HPP-10 | Stok Bahan | AC-1.4 | Negative | Validasi stok gabungan antar 2 menu yang memakai *Cup 16oz* sama (stok 2, pesan 3) | Pesanan ditolak, menampilkan kekurangan `Cup 16oz` (`3` vs `2`) | **PASS** |
| TC-HPP-11 | Diskon & PB1 | AC-1.2 | Positive | Subtotal Rp 100.000, Diskon Rp 20.000, PB1 10% | Taxable `Rp 80.000`, Pajak `Rp 8.000`, Total `Rp 88.000` | **PASS** |
| TC-HPP-12 | HPP Keranjang | AC-1.2 | Positive | Hitung total modal HPP keranjang (`2x Ayam Geprek`) | Total HPP keranjang tepat `Rp 21.980` (masuk Laporan Laba Rugi) | **PASS** |
| TC-KDS-01 | Antrean Dapur | AC-2.1 | Positive | Pesanan baru masuk & pengurutan FIFO | Tiket terlama otomatis tampil di urutan pertama (`waiting`) | **PASS** |
| TC-KDS-02 | Multi-Dapur | AC-2.2 | Positive | Order campuran Makanan & Minuman | Otomatis dipisah stasiun `DAPUR` (`kitchen`) & `BAR` (`bar`) | **PASS** |
| TC-KDS-03 | Open Bill KDS | AC-2.1 | Positive | Update Open Bill tambah menu ke meja yang sama | Tiket KDS diperbarui tanpa duplikasi order | **PASS** |
| TC-KDS-04 | Status KDS | AC-2.3 | State Transition | Transisi maju `Menunggu -> Dimasak -> Siap Saji -> Selesai` | Status berpindah urut & masuk Riwayat Selesai saat selesai | **PASS** |
| TC-KDS-05 | Recall KDS | AC-2.3 | Recovery | Recall tiket yang sudah selesai dari tab Riwayat | Tiket kembali ke antrean aktif berstatus `Siap Saji` & update Supabase | **PASS** |
| TC-PIN-01 | Otorisasi PIN | AC-3.1, AC-3.4 | Positive | Masukkan PIN Owner valid (`1234`) pada Void Pesanan | `Otorisasi Disetujui` & tercatat pada `audit_logs` Supabase | **PASS** |
| TC-PIN-02 | Lockout PIN | AC-3.2, AC-3.3 | Security | Salah PIN 3 kali berturut-turut, lalu coba PIN ke-4 | Percobaan ke-3 memicu blokir 30 detik & percobaan ke-4 ditolak | **PASS** |
| TC-PIN-03 | Lock Screen | AC-3.3 | Security | Login PIN Staf (`2222` → Dapur) + uji 3x salah PIN di Lock Screen | Role terdeteksi akurat & salah 3x memicu lockout 30 detik | **PASS** |
| TC-SHF-01 | Buka Shift | AC-4.1 | Negative | Buka Shift dengan modal awal `0`, `-50000`, atau `NaN` | Ditolak dengan pesan validasi `AC-4.1` | **PASS** |
| TC-SHF-02 | Rumus Shift | AC-4.2 | Positive | Modal `200rb` + Kas Masuk `50rb` + Tunai `150rb` + QRIS `85rb` - Keluar `30rb` | Kas Seharusnya tepat `Rp 370.000` (QRIS terpisah dari kas fisik) | **PASS** |
| TC-SHF-03 | Tutup Shift | AC-4.3, AC-4.4 | Positive | Kas fisik aktual `Rp 300.000` == Kas Seharusnya `Rp 300.000` | Status `KAS SEIMBANG (BALANCE)`, variance `Rp 0` | **PASS** |
| TC-SHF-04 | Tutup Shift | AC-4.4 | Boundary | Kas fisik aktual `Rp 215.000` > Kas Seharusnya `Rp 200.000` | Status `SELISIH LEBIH`, variance `+Rp 15.000` | **PASS** |
| TC-SHF-05 | Tutup Shift | AC-4.4 | Boundary | Kas fisik aktual `Rp 180.000` < Kas Seharusnya `Rp 200.000` | Status `SELISIH KURANG / TEKOR`, variance `-Rp 20.000` | **PASS** |
| TC-SHF-06 | Regresi Bug | AC-4.3, AC-4.4 | Critical Regression | Kas fisik aktual `Rp 0` saat Kas Seharusnya `Rp 250.000` | Dihitung aktual `Rp 0`, variance `-Rp 250.000` (`TEKOR`), tidak fallback seimbang | **PASS** |
| TC-SHF-07 | Tutup Shift | AC-4.3 | Negative | Input kas fisik negatif (`-1000`) | Ditolak sebelum penutupan shift | **PASS** |

---

## 2. Daftar Bug Ditemukan & Diperbaiki (Defect Resolution Log)

1. **DEF-001 (Critical — Fixed)**: `ShiftScreen.tsx` & `02_Aplikasi_MVP/index.html` sebelumnya memakai `parseFloat(val) || expectedCash` sehingga input kas fisik `0` berubah menjadi `expectedCash` (dilaporkan Seimbang padahal Tekor 100%). **Diperbaiki** dengan validasi `Number.isNaN` eksplisit & diuji regresi pada `TC-SHF-06`.
2. **DEF-002 (High — Fixed)**: Bypass PIN Void pada `CartDrawer.tsx` (tombol *Hapus* & ikon sampah langsung menghapus pesanan tanpa PIN Owner). **Diperbaiki** agar seluruh penghapusan/pembatalan pesanan wajib otorisasi PIN Owner & masuk `audit_logs` Supabase.
3. **DEF-003 (High — Fixed)**: Transaksi Piutang/Kasbon sebelumnya hanya memotong stok lokal tanpa meng-update tabel `ingredients` Supabase. **Diperbaiki** melalui `deductStockInSupabase()` di `useInventoryStore.ts`.
4. **DEF-004 (Medium — Fixed)**: Update Open Bill ke meja yang sudah ada di KDS sebelumnya tidak memperbarui daftar menu tiket KDS secara langsung. **Diperbaiki** dengan upsert item pada `useKdsStore.ts` (`TC-KDS-03`).
5. **DEF-005 (Medium — Fixed)**: Cetak struk sebelumnya memakai `window.print()` yang tidak berjalan di HP Android. **Diperbaiki** menggunakan `expo-print` (format thermal 58mm) + integrasi Share / Kirim WhatsApp (`printerService.ts`).
6. **DEF-006 (Medium — Fixed)**: Skrip Maestro di `04_Skrip_Pengujian_Maestro/` sebelumnya menggunakan `appId` & label UI yang tidak sinkron dengan aplikasi Expo. **Diperbaiki** dan diselaraskan 1:1 dengan `com.bytestorm.warungpos` beserta `testID` & `accessibilityLabel` aktual.
7. **DEF-007 (Low — Fixed)**: `02_Aplikasi_MVP/index.html` memakai URL Tailwind internal yang rawan gagal muat. **Diperbaiki** ke CDN publik resmi `https://cdn.tailwindcss.com`.
