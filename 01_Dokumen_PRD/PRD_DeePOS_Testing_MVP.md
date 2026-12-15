# Dokumen Proyek: PRD, MVP, Test Plan & Presentasi
## Aplikasi: DeePOS Kasir Warung & Resto
* **Kelompok**: Kelompok 6 – ByteStorm (Kelas TI 23 A2)
* **Anggota Kelompok**:
  1. Alif (Anggota 1)
  2. Nur Rahman Saleh (Anggota 2)
  3. Valen Purwaixna Saputra (Anggota 3)
* **ID Paket Play Store**: `id.multikreatif.deepos` ([Unduh di Google Play Store](https://play.google.com/store/apps/details?id=id.multikreatif.deepos))
* **Target Rilis / Evaluasi**: Presentasi Kelas TI 23 A2
* **Fokus Pengujian Kelompok 6**: 
  1. Akurasi Fitur Kalkulator HPP (Resep & Bahan Baku)
  2. Manajemen Antrean Pesanan Aktif Dapur (Kitchen Display / Order Flow)
  3. Otorisasi PIN Karyawan & Hak Akses Role
  4. Alur Buka / Tutup Shift Kasir (Cash Float & Reconciliation)

---

## 1. Product Requirement Document (PRD)

### 1.1 Latar Belakang & Tujuan
DeePOS adalah aplikasi Point of Sale (POS) berbasis Android yang menyasar segmen UMKM Food & Beverage (warung, kedai kopi, dan restoran kecil-menengah). Tujuan pengujian dan pembuatan prototipe MVP ini adalah memastikan integritas finansial (HPP dan rekonsiliasi kas), kestabilan operasional dapur, dan keamanan hak akses multi-karyawan agar seluruh 4 fokus pengujian Kelompok 6 dapat diuji secara menyeluruh (baik melalui uji otomatis maupun uji fungsional *end-to-end*).

---

### 1.2 Detail Kebutuhan Fitur (Functional Requirements)

```mermaid
flowchart TD
    A[Buka Shift Kasir] --> B[Transaksi Pesanan]
    B --> C{Ada Resep/HPP?}
    C -- Ya --> D[Potong Stok Bahan Baku & Hitung HPP Otomatis]
    C -- Tidak --> E[Pencatatan Penjualan Biasa]
    B --> F[Kirim Pesanan ke Dapur]
    F --> G[Antrean Dapur: Menunggu -> Dimasak -> Selesai]
    B --> H{Aksi Khusus: Void/Diskon/Buka Laci}
    H -- Perlu Hak Akses --> I[Otorisasi PIN Supervisor/Owner]
    I --> J[Aksi Disetujui & Tercatat di Audit Log]
    B --> K[Tutup Shift & Rekonsiliasi Kas]
```

#### Fitur 1: Kalkulator HPP (Resep & Bahan Baku)
* **Deskripsi**: Menghitung modal dasar makanan/minuman berdasarkan *Bill of Materials* (BOM) bahan mentah untuk kelima menu di katalog, serta memotong stok bahan baku secara proporsional setiap terjadi transaksi.
* **Kebutuhan Fungsional**:
  * Pengguna dapat mendaftarkan bahan baku baru dengan satuan dasar (gram, ml, pcs) beserta harga beli per satuan dan stok awal.
  * Setiap menu makanan/minuman dikaitkan dengan komposisi resep (misal: "Ayam Geprek Sambal Bawang", "Nasi Goreng Spesial Sapi", "Es Kopi Susu Gula Aren", "Es Teh Manis Jumbo", dan "Jeruk Panas Murni").
  * Sistem otomatis mengkalkulasi HPP (*Food Cost*), Laba Kotor, dan persentase Gross Margin terhadap harga jual.
  * Setiap transaksi pesanan selesai otomatis memotong stok bahan mentah terkait di gudang.
* **Kriteria Keberterimaan (Acceptance Criteria)**:
  * **Skenario HPP Valid**:
    * *Given* bahan baku terdaftar dengan harga per satuan yang valid,
    * *When* kuantitas bahan baku diubah (> 0),
    * *Then* Total HPP dan Gross Margin produk dihitung ulang secara *real-time* dan akurat.
  * **Skenario Validasi Input Nol/Negatif (*Boundary Value*)**: Sistem menolak input kuantitas bahan $\le 0$ dan menampilkan peringatan validasi.
  * **Skenario Stok Menipis**: Sistem memberikan peringatan visual jika stok bahan baku berada di bawah batas aman ($\le 200$ unit).

---

#### Fitur 2: Manajemen Antrean Pesanan Aktif Dapur
* **Deskripsi**: Mengelola tiket pesanan yang masuk ke dapur secara *real-time* dengan indikator status dan waktu tunggu.
* **Kebutuhan Fungsional**:
  * Pesanan dari kasir langsung muncul pada daftar antrean dapur (*Kitchen Display System / KDS*).
  * Menampilkan informasi nomor meja/takeaway, ID pesanan, rincian menu, catatan khusus (*notes* pelanggan), dan waktu pemesanan (*timestamp*).
  * Status pesanan bertahap: `Menunggu (Waiting)` $\rightarrow$ `Sedang Dimasak (Cooking)` $\rightarrow$ `Siap Saji (Ready)` $\rightarrow$ `Pesanan Selesai / Disajikan`.
* **Kriteria Keberterimaan**:
  * Pesanan baru muncul seketika setelah kasir menekan tombol "Selesaikan Transaksi & Kirim ke Dapur".
  * Counter badge di navigasi bawah dan filter status (`Semua`, `Menunggu`, `Dimasak`, `Siap Saji`) ter-sinkronisasi secara akurat.

---

#### Fitur 3: Otorisasi PIN Karyawan
* **Deskripsi**: Keamanan berbasis peran (*Role-Based Access Control*) menggunakan 4-digit PIN Supervisor (`1234`) untuk mencegah manipulasi transaksi.
* **Kebutuhan Fungsional**:
  * Peran pengguna: **Owner/Supervisor** (pemegang PIN otorisasi) dan **Kasir**.
  * Tindakan sensitif yang mewajibkan input PIN Supervisor/Owner:
    * Pembatalan pesanan (*Void* transaksi).
    * Pemberian diskon manual spesial (>20%).
    * Membuka laci kasir (*Cash Drawer*) secara manual tanpa transaksi.
  * Pencatatan *Audit Trail* otomatis (waktu, nama aksi, kasir pemohon, dan supervisor penyetuju).
* **Kriteria Keberterimaan**:
  * PIN salah memicu efek getar (*shake*) dan pesan *"PIN Salah"*.
  * PIN salah sebanyak **3 kali berturut-turut** memicu penguncian sementara (**lockout 30 detik** dengan hitung mundur otomatis).
  * Transaksi void tidak dapat dieksekusi tanpa otorisasi PIN yang valid (`1234`).

---

#### Fitur 4: Alur Buka / Tutup Shift Kasir
* **Deskripsi**: Manajemen akuntabilitas uang tunai dan non-tunai per periode kerja kasir.
* **Kebutuhan Fungsional**:
  * **Buka Shift**: Kasir wajib menginput nama petugas dan modal awal kas (*starting cash / cash float* > 0).
  * **Selama Shift**: Pencatatan penjualan Tunai, QRIS, serta pengeluaran kas operasional (misal: beli es batu/galon).
  * **Tutup Shift**:
    * Sistem menampilkan total penjualan sistem dan kas seharusnya di laci.
    * Kasir melakukan perhitungan fisik uang tunai (*blind cash count*).
    * Sistem menghitung dan mencatat selisih (*KAS SEIMBANG*, *SELISIH LEBIH*, atau *SELISIH KURANG / TEKOR*).
    * Cetak ringkasan shift resmi (**Z-Report**).
* **Kriteria Keberterimaan**:
  * Kasir tidak dapat menambahkan pesanan ke keranjang jika shift sedang ditutup.
  * Laporan selisih kas mencatat formula: $\text{Selisih} = \text{Kas Fisik Aktual} - (\text{Modal Awal} + \text{Penjualan Tunai} - \text{Kas Keluar Operasional})$.

---

## 2. Cakupan Minimum Viable Product (MVP)

| No | Modul | Termasuk dalam MVP (In-Scope) | Ditunda ke Fase Berikutnya (Out-of-Scope) |
|---|---|---|---|
| 1 | **Kalkulator HPP** | Resep BOM untuk 5 menu katalog, tambah bahan baku baru, validasi input $> 0$, kalkulasi HPP & margin otomatis, pengurangan stok gudang real-time. | Resep bertingkat (sub-resep seperti saus racikan), konversi multi-satuan kompleks, PO otomatis ke supplier. |
| 2 | **Antrean Dapur** | Tampilan tiket dapur aktif, filter status, perubahan status bertahap (Menunggu $\rightarrow$ Dimasak $\rightarrow$ Siap Saji $\rightarrow$ Selesai). | Estimasi waktu masak berbasis AI, integrasi printer dapur multi-station via TCP/IP. |
| 3 | **Otorisasi PIN** | Proteksi Void, Diskon manual, & Buka Laci dengan PIN 4-digit (`1234`), blokir 30 detik saat 3x salah PIN, serta tabel Audit Log. | Autentikasi biometrik/sidik jari, integrasi kartu NFC karyawan. |
| 4 | **Buka/Tutup Shift** | Input modal awal, pencatatan transaksi tunai/QRIS & kas keluar, perhitungan selisih kas fisik, dan struk Z-Report. | Multi-laci kasir per terminal, integrasi langsung ke sistem akuntansi eksternal. |

---

## 3. Rencana Pengujian Otomasi (Test Plan dengan Maestro Studio)

### 3.1 Gambaran Arsitektur Testing
* **Device**: Android Device fisik atau Emulator yang terhubung via ADB (atau pengujian prototipe MVP).
* **Screen Mirroring & Debugging**: **Scrcpy** untuk inspeksi visual real-time di PC.
* **Automation Framework**: **Maestro** (berbasis declarative YAML flow di folder `04_Skrip_Pengujian_Maestro/`).

### 3.2 Daftar 4 Skrip Uji Maestro (`.yaml`) Sesuai Fokus Pengujian Kelompok 6

#### Flow 1: Uji Akurasi Kalkulator HPP & Resep (`kalkulator_hpp_flow.yaml`)
```yaml
appId: id.multikreatif.deepos
---
- launchApp
- tapOn: "HPP & Stok"
- assertVisible: "Kalkulator HPP & Resep Bahan Baku"
- assertVisible: "Ayam Geprek Sambal Bawang"
- assertVisible: "Rp 10.990"
- assertVisible: "50.0%"
- tapOn: "+ Bahan Baru"
- assertVisible: "Tambah Bahan Baku & Komposisi Resep"
- tapOn: "Nama Bahan Baku"
- inputText: "Keju Mozzarella"
- tapOn: "Simpan Bahan Baku"
- assertVisible: "GROSS PROFIT MARGIN"
```

#### Flow 2: Uji Manajemen Antrean Pesanan Aktif Dapur (`antrean_dapur_kds_flow.yaml`)
```yaml
appId: id.multikreatif.deepos
---
- launchApp
- tapOn: "Ayam Geprek Sambal Bawang"
- tapOn: "Bayar & Kirim ke Dapur"
- assertVisible: "Pembayaran Pesanan"
- tapOn: "Uang Pas"
- tapOn: "Selesaikan Transaksi & Kirim ke Dapur"
- assertVisible: "WARUNG & RESTO DEEPOS"
- tapOn: "Tutup & Lanjut"
- tapOn: "Antrean Dapur"
- assertVisible: "Antrean Pesanan Dapur Aktif"
- tapOn: "Mulai Memasak ➔"
- assertVisible: "Sedang Dimasak"
- tapOn: "Tandai Siap Saji ✓"
- assertVisible: "Siap Saji"
- tapOn: "Pesanan Selesai / Disajikan ✓"
```

#### Flow 3: Uji Proteksi PIN Otorisasi Void & Salah PIN (`void_pin_auth_flow.yaml`)
```yaml
appId: id.multikreatif.deepos
---
- launchApp
- tapOn: "Meja 01"
- tapOn: "Ayam Geprek Sambal Bawang"
- tapOn: "Batalkan Pesanan (Perlu PIN)"
- assertVisible: "Otorisasi PIN Supervisor"
# Test wrong PIN
- tapOn: "1"
- tapOn: "1"
- tapOn: "1"
- tapOn: "1"
- assertVisible: "PIN Salah"
# Test correct PIN (1234)
- tapOn: "C"
- tapOn: "1"
- tapOn: "2"
- tapOn: "3"
- tapOn: "4"
- assertVisible: "Otorisasi Disetujui"
```

#### Flow 4: Uji Alur Buka & Tutup Shift Kasir (`buka_shift_flow.yaml`)
```yaml
appId: id.multikreatif.deepos
---
- launchApp
- tapOn: "Shift Kasir"
- assertVisible: "Manajemen Shift & Rekonsiliasi Kas"
- tapOn: "Tutup Shift & Cetak Z-Report Resmi"
- assertVisible: "LAPORAN TUTUP SHIFT (Z-REPORT)"
- tapOn: "Selesai & Buka Shift Baru"
- assertVisible: "Buka Shift Kasir Baru"
- tapOn: "Nama Petugas Kasir"
- inputText: "Siti Nurhaliza"
- tapOn: "Modal Awal Kas"
- inputText: "200000"
- tapOn: "Mulai Shift Kasir Sekarang"
- assertVisible: "Shift 1 Aktif"
```

---

## 4. Struktur Slide Presentasi Kelompok 6 (ByteStorm)

* **Slide 1: Judul & Identitas Kelompok 6 (ByteStorm)**
  * *Konten*: Audit Kualitas, PRD & Prototipe MVP DeePOS Kasir Warung & Resto (`id.multikreatif.deepos`).
  * *Anggota*: Alif, Nur Rahman Saleh, Valen Purwaixna Saputra.
* **Slide 2: Masalah Bisnis di Lapangan (F&B UMKM Pain Points)**
  * Ketidakakuratan penentuan harga dan margin laba (HPP kabur).
  * Pesanan tertukar atau lambat sampai ke bagian dapur.
  * Risiko manipulasi nota/transaksi tanpa izin atasan.
  * Kebocoran kas kasir di akhir pergantian shift.
* **Slide 3: Solusi & Ruang Lingkup MVP DeePOS**
  * Presentasi 4 pilar fitur inti MVP (HPP, Dapur, PIN, Shift).
  * Batasan cakupan In-Scope vs Out-of-Scope MVP.
* **Slide 4: Fokus 1 - Akurasi Kalkulator HPP & Resep (BOM)**
  * Diagram alur BOM bahan mentah $\rightarrow$ pengurangan stok otomatis $\rightarrow$ margin laba.
  * Hasil uji validitas perhitungan matematika kalkulator HPP dan validasi input $\le 0$.
* **Slide 5: Fokus 2 - Manajemen Antrean Dapur Real-Time (KDS)**
  * Demonstrasi alur tiket pesanan masuk (`Menunggu` $\rightarrow$ `Dimasak` $\rightarrow$ `Siap Saji` $\rightarrow$ `Selesai`).
  * Sinkronisasi catatan pelanggan (misal level pedas) dan meja dari kasir ke dapur.
* **Slide 6: Fokus 3 - Keamanan & Otorisasi PIN Karyawan**
  * Proteksi aksi berisiko (*Void*, Diskon Manual, Buka Laci) dengan PIN 4-digit (`1234`).
  * Mekanisme blokir otomatis 30 detik saat 3x salah PIN & pencatatan *Audit Trail*.
* **Slide 7: Fokus 4 - Alur Buka/Tutup Shift & Rekonsiliasi Kas**
  * Siklus kas: Modal Awal $\rightarrow$ Penerimaan Tunai/QRIS $\rightarrow$ Kas Keluar $\rightarrow$ *Blind Count* Kas Fisik.
  * Deteksi status selisih kas (*Seimbang*, *Lebih*, *Tekor*) dan cetak laporan **Z-Report**.
* **Slide 8: Lingkungan & Metodologi Pengujian**
  * Arsitektur alat: Prototipe Web/Mobile MVP, Maestro Studio (otomasi YAML), dan Scrcpy.
* **Slide 9: Demo Aplikasi MVP & Skrip Pengujian Maestro**
  * Demonstrasi langsung aplikasi `index.html` dan 4 skrip pengujian YAML.
* **Slide 10: Kesimpulan & Pembagian Peran Tim**
  * Ringkasan pemenuhan *Acceptance Criteria* pada keempat fokus pengujian Kelompok 6.
