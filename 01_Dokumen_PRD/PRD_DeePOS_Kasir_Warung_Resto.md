# PRODUCT REQUIREMENT DOCUMENT (PRD)
## DeePOS Kasir Warung & Resto (Android Mobile POS)
* **Kelompok**: Kelompok 6 – ByteStorm (Kelas TI 23 A2)
* **Anggota Kelompok**:
  1. Alif (Anggota 1)
  2. Nur Rahman Saleh (Anggota 2)
  3. Valen Purwaixna Saputra (Anggota 3)
* **Package ID Play Store**: `id.multikreatif.deepos` ([Unduh di Google Play Store](https://play.google.com/store/apps/details?id=id.multikreatif.deepos))
* **Pengembang Asli**: Multikreatif
* **Dokumen Versi**: 1.1 (MVP Release – Siap Presentasi & Pengujian)
* **Fokus Pengujian Kelompok 6**: Akurasi fitur kalkulator HPP (resep dan bahan baku), manajemen antrean pesanan aktif dapur, otorisasi PIN karyawan, serta alur buka/tutup shift kasir.

---

## 1. Ringkasan Proyek & Masalah (Project Overview & Problem Statement)

### 1.1 Latar Belakang
Sektor kuliner UMKM (warung makan, kedai kopi, dan restoran skala kecil-menengah) memiliki perputaran transaksi yang cepat dan margin keuntungan yang sangat sensitif terhadap fluktuasi harga bahan baku. Banyak pelaku usaha F&B masih mengandalkan pencatatan manual atau aplikasi kasir sederhana yang tidak terintegrasi dengan dapur dan kontrol stok bahan mentah.

### 1.2 Masalah yang Ingin Diselesaikan (*Pain Points*)
1. **Ketidakakuratan HPP & Margin Laba yang Bocor**: Pemilik usaha kesulitan mengetahui modal riil (*food cost*) per porsi makanan. Akibatnya, penetapan harga jual sering kali spekulatif, dan penurunan porsi laba akibat kenaikan harga bahan tidak terdeteksi.
2. **Kekacauan Alur Dapur (*Kitchen Bottleneck*)**: Penggunaan bon kertas sering hilang, kotor terkena minyak, atau tertukar antreannya saat jam sibuk (*rush hour*), menyebabkan pelanggan komplain karena pesanan terlambat atau salah pesanan.
3. **Risiko Manipulasi Transaksi Kasir (*Employee Fraud*)**: Tanpa sistem otorisasi berjenjang, kasir nakal dapat menghapus pesanan yang sudah dibayar (*void*) dan mengantongi uang tunainya tanpa ketahuan pemilik.
4. **Selisih Kas yang Tidak Transparan**: Pergantian shift kasir sering terjadi tanpa pencatatan modal awal dan rekonsiliasi kas fisik (*blind count*), sehingga saat terjadi uang tekor, sulit menentukan shift mana yang bertanggung jawab.

### 1.3 Tujuan Utama Aplikasi
DeePOS bertujuan menyediakan solusi POS mobile terpadu yang ringan (*lightweight*), aman, dan mudah digunakan untuk:
* Mengotomatisasi kalkulasi HPP dan pengurangan stok bahan baku secara presisi.
* Menghubungkan kasir dan dapur secara *real-time* melalui *Kitchen Display System* (KDS).
* Mengunci aksi transaksi berisiko tinggi dengan sistem otorisasi PIN berjenjang.
* Menyediakan rekonsiliasi kas fisik otomatis pada setiap pergantian shift kasir.

---

## 2. Target Pengguna (User Persona)

```mermaid
mindmap
  root((DeePOS Users))
    Pak Bambang - Owner
      Kebutuhan: Kontrol HPP, Pantau Laba, Cegah Fraud
      Frustrasi: Bahan baku cepat habis tapi omzet tidak cocok
    Siti Nurhaliza - Kasir
      Kebutuhan: Catat pesanan cepat, Rekonsiliasi kas laci akurat
      Frustrasi: Dituduh saat ada selisih uang di laci
    Chef Agus - Koki Dapur
      Kebutuhan: Tiket pesanan jelas, Catatan khusus terbaca, Tahu prioritas masak
      Frustrasi: Bon kertas basah, Salah racik level pedas
```

### Persona 1: Pak Bambang (Pemilik Warung / Owner)
* **Profil**: Pria, 42 tahun, pemilik warung makan dengan 8 meja dan 4 karyawan.
* **Kebutuhan Utama**:
  * Mengetahui secara pasti modal HPP per menu agar tidak menjual rugi.
  * Memastikan karyawan tidak melakukan kecurangan (*void* pesanan fiktif).
  * Memantau ringkasan omzet bersih dan laporan kas saat shift berakhir.

### Persona 2: Siti Nurhaliza (Kasir Shift Pagi)
* **Profil**: Wanita, 23 tahun, mengoperasikan mesin kasir POS di warung.
* **Kebutuhan Utama**:
  * Menginput transaksi penjualan tunai dan QRIS dengan cepat tanpa antrean panjang.
  * Menghitung modal awal (*cash float*) dan tutup shift kas secara transparan tanpa risiko tombok uang pribadi.

### Persona 3: Chef Agus (Koki Dapur / Kitchen Staff)
* **Profil**: Pria, 31 tahun, bertanggung jawab atas kecepatan dan ketepatan hidangan.
* **Kebutuhan Utama**:
  * Melihat daftar antrean pesanan aktif secara berurutan (*First-Come, First-Served*).
  * Membaca catatan khusus pelanggan (misal: "Pedas level 5", "Tanpa daun bawang") dengan jelas.
  * Mengubah status pesanan (*Menunggu* $\rightarrow$ *Dimasak* $\rightarrow$ *Siap Saji*) hanya dengan satu sentuhan.

---

## 3. Batasan Ruang Lingkup (Scope)

| Kategori | Fitur Termasuk dalam MVP (In-Scope) | Fitur Ditunda untuk Versi Berikutnya (Out-of-Scope) |
|---|---|---|
| **Kalkulator HPP** | • Komposisi resep per menu (BOM tunggal) untuk seluruh 5 menu utama.<br>• Tambah bahan baku baru ke gudang & resep.<br>• Validasi kuantitas & harga bahan tidak boleh $\le 0$.<br>• Kalkulasi otomatis HPP, harga jual, dan gross margin.<br>• Pemotongan stok bahan baku otomatis saat pesanan selesai. | • Sub-resep bertingkat (misal: formula racikan saus rahasia).<br>• Konversi multi-satuan dinamis.<br>• Fitur *auto-purchase order* ke supplier saat stok menipis. |
| **Antrean Dapur (KDS)** | • Tiket pesanan masuk secara *real-time*.<br>• Informasi nomor meja, ID pesanan, dan catatan koki.<br>• 3 Status: Menunggu, Dimasak, Siap Saji.<br>• Filter status antrean. | • Sistem estimasi waktu masak berbasis AI / algoritma historis.<br>• Routing cetak otomatis ke multi-printer dapur via LAN/WiFi.<br>• Fitur *sound alert buzzer* eksternal. |
| **Otorisasi PIN** | • 4-digit PIN khusus Supervisor/Owner (`1234`).<br>• Kunci aksi: Pembatalan transaksi (*Void*), diskon manual, & buka laci.<br>• Proteksi keamanan: Blokir input 30 detik jika salah PIN 3 kali berturut-turut.<br>• Audit trail (mencatat pemohon, penyetuju, jam, dan aksi). | • Login biometrik (sidik jari / Face ID).<br>• Autentikasi kartu karyawan berbasis NFC.<br>• Hirarki peran lebih dari 4 level. |
| **Buka/Tutup Shift** | • Input modal awal kas (*starting cash float*) & kunci kasir saat shift tutup.<br>• Rekap otomatis penjualan tunai, non-tunai, dan kas keluar.<br>• Input kas fisik aktual (*blind cash count*) dan kalkulasi selisih kas.<br>• Cetak ringkasan shift (Z-Report). | • Multi-laci kasir fisik per terminal.<br>• Sinkronisasi langsung ke software akuntansi eksternal (Jurnal, Accurate).<br>• Manajemen kas kecil (*petty cash*) multi-departemen. |

---

## 4. Daftar Fitur & User Stories

### Fitur 1: Kalkulator HPP & Resep Bahan Baku (*Food Costing*)
* **User Story**: 
  > *"Sebagai **Pemilik Warung (Owner)**, saya ingin menyusun komposisi resep bahan baku dan melihat perhitungan HPP otomatis pada setiap menu, agar saya dapat menentukan harga jual yang menghasilkan keuntungan optimal dan mengontrol pengeluaran stok bahan secara akurat."*

### Fitur 2: Manajemen Antrean Dapur Aktif (*Kitchen Display System - KDS*)
* **User Story**:
  > *"Sebagai **Koki Dapur**, saya ingin menerima tiket pesanan aktif secara langsung di layar dengan indikator waktu tunggu dan catatan pesanan, agar masakan dapat diproses tepat waktu sesuai urutan tanpa ada menu yang tertukar atau terlewat."*

### Fitur 3: Otorisasi PIN Karyawan untuk Aksi Transaksi Berisiko (*Security & Role Access*)
* **User Story**:
  > *"Sebagai **Supervisor / Owner**, saya ingin membatasi pembatalan transaksi (void) dan diskon manual menggunakan otorisasi PIN 4-digit, agar kasir tidak dapat memanipulasi nota pembayaran demi mencegah kerugian finansial."*

### Fitur 4: Alur Buka & Tutup Shift Kasir (*Cash Float & Reconciliation*)
* **User Story**:
  > *"Sebagai **Kasir**, saya ingin menginput modal kas awal saat mulai bertugas dan menghitung fisik uang tunai di laci saat shift berakhir, agar pertanggungjawaban kas transparan dan selisih uang tercatat dengan jelas."*

---

## 5. Kriteria Keberhasilan (Acceptance Criteria)

### Fitur 1: Kalkulator HPP & Resep
* **AC-1.1**: Sistem wajib memvalidasi bahwa kolom kuantitas bahan baku dan harga beli satuan tidak boleh bernilai nol, negatif, atau kosong sebelum resep disimpan.
* **AC-1.2**: Formula HPP dihitung dengan rumus:
  $$\text{Total HPP} = \sum (\text{Kuantitas Bahan} \times \text{Harga Beli Satuan})$$
* **AC-1.3**: Gross Margin dihitung secara otomatis:
  $$\text{Gross Margin (\%)} = \frac{\text{Harga Jual} - \text{Total HPP}}{\text{Harga Jual}} \times 100\%$$
* **AC-1.4**: Saat kasir menyelesaikan pesanan menu terkait, sistem otomatis memotong stok bahan baku sesuai gramatur yang telah terdaftar.

### Fitur 2: Manajemen Antrean Dapur (KDS)
* **AC-2.1**: Pesanan baru yang dibuat oleh kasir harus muncul pada daftar antrean dapur dalam waktu $\le 2$ detik.
* **AC-2.2**: Tiket dapur wajib menampilkan: Nomor Meja / Takeaway, ID Pesanan, Durasi waktu tunggu (menit lalu), Rincian menu, dan Catatan koki (misal: "Level 5 Pedas").
* **AC-2.3**: Tombol alur status hanya dapat bergerak maju: `Menunggu` $\rightarrow$ `Sedang Dimasak` $\rightarrow$ `Siap Saji` $\rightarrow$ `Selesai / Dihapus dari Layar`.

### Fitur 3: Otorisasi PIN Karyawan
* **AC-3.1**: Setiap kali tombol "Void Transaksi" atau aksi sensitif ditekan, sistem wajib memunculkan modal dialog otorisasi PIN dan mengunci layar kasir.
* **AC-3.2**: Jika PIN yang dimasukkan salah, sistem menampilkan pesan error *"PIN Salah"* dan mengosongkan input.
* **AC-3.3**: Jika salah 3 kali berturut-turut, sistem memblokir input PIN selama 30 detik dengan hitung mundur (*countdown*).
* **AC-3.4**: Jika PIN valid (Level Supervisor/Owner: `1234`), aksi disetujui dan audit log tersimpan dengan data: `[Waktu, Aksi, Pemohon Kasir, Penyetuju Supervisor]`.

### Fitur 4: Alur Buka / Tutup Shift Kasir
* **AC-4.1**: Kasir tidak dapat masuk ke menu kasir / memproses pembayaran jika shift belum dibuka dengan mengisi "Modal Awal Kas".
* **AC-4.2**: Saat tutup shift, sistem menghitung uang tunai yang seharusnya ada di laci dengan rumus:
  $$\text{Kas Seharusnya} = \text{Modal Awal} + \text{Total Penjualan Tunai} - \text{Kas Keluar Operasional}$$
* **AC-4.3**: Kasir memasukkan jumlah uang fisik hasil hitungan laci (*blind count*). Sistem menghitung selisih kas:
  $$\text{Selisih} = \text{Kas Fisik Aktual} - \text{Kas Seharusnya}$$
* **AC-4.4**: Sistem menampilkan status:
  * $\text{Selisih} = 0 \rightarrow$ **KAS SEIMBANG (BALANCE)** (Hijau).
  * $\text{Selisih} > 0 \rightarrow$ **SELISIH LEBIH** (Biru).
  * $\text{Selisih} < 0 \rightarrow$ **SELISIH KURANG / TEKOR** (Merah).

---

## 6. Alur Pengguna (User Flow) & Rancangan Antarmuka Desain UI

### 6.1 Diagram Alur Pengguna End-to-End
```mermaid
flowchart TD
    Start([Kasir Mulai Kerja]) --> ShiftOpen[1. Buka Shift & Input Modal Awal]
    ShiftOpen --> Order[2. Input Pesanan Pelanggan]
    Order --> HPPCheck{Menu punya resep HPP?}
    HPPCheck -- Ya --> StockCut[Potong Stok Bahan Baku & Catat HPP]
    HPPCheck -- Tidak --> Payment[Pilih Metode Bayar: Tunai / QRIS]
    StockCut --> KitchenSend[Kirim Pesanan ke Dapur]
    KitchenSend --> KDS[3. Dapur Proses: Menunggu -> Dimasak -> Siap]
    Order --> ActionCheck{Ada Void / Diskon?}
    ActionCheck -- Ya --> PINDialog[4. Muncul Pop-up Otorisasi PIN]
    PINDialog --> PINValid{PIN Supervisor Benar?}
    PINValid -- Tidak --> PINError[Tolak Aksi & Lock 30d jika 3x Salah]
    PINValid -- Ya --> ActionApproved[Aksi Void / Diskon Diterima]
    Order --> ShiftClose[5. Kasir Tutup Shift & Hitung Uang Fisik]
    ShiftClose --> Reconcile{Apakah Kas Fisik Sesuai?}
    Reconcile -- Ya --> ZReport[Cetak Laporan Z-Report Seimbang]
    Reconcile -- Tidak --> DiffAlert[Catat Selisih Kas Lebih/Kurang]
    DiffAlert --> ZReport
    ZReport --> End([Selesai])
```

---

### 6.2 Gambar Rancangan Antarmuka Desain UI (FigCraft)

Berikut adalah gambar rancangan antarmuka mobile dari file desain native [DeePOS_Mobile_Wireframes.figcraft](../03_Desain_FigCraft/DeePOS_Mobile_Wireframes.figcraft):

#### Tinjauan Keseluruhan 8 Layar Alur End-to-End DeePOS
![Rancangan 8 Layar End-to-End DeePOS](Gambar_Desain_UI/DeePOS_All_8_Screens.png)

#### Tinjauan 4 Layar Inti Fokus Pengujian MVP
![Rancangan 4 Layar MVP DeePOS](Gambar_Desain_UI/screen_overview.png)

---

#### Rincian Antarmuka per Layar Fokus Pengujian:

| Layar 1: Kalkulator HPP & Resep | Layar 2: Antrean Dapur (KDS) |
|:---:|:---:|
| ![Layar 1 HPP](Gambar_Desain_UI/screen_1_hpp.png) | ![Layar 2 Dapur KDS](Gambar_Desain_UI/screen_2_kitchen.png) |
| *Fitur: Kartu KPI HPP, Harga Jual, Gross Margin 50%, Daftar Komposisi Bahan Baku (BOM), dan estimasi laba kotor.* | *Fitur: Filter antrean, kartu tiket pesanan aktif dengan durasi menit, nomor meja, catatan koki, dan tombol status.* |

| Layar 3: Otorisasi PIN Karyawan | Layar 4: Tutup Shift & Rekonsiliasi Kas |
|:---:|:---:|
| ![Layar 3 PIN Auth](Gambar_Desain_UI/screen_3_pin.png) | ![Layar 4 Tutup Shift](Gambar_Desain_UI/screen_4_shift.png) |
| *Fitur: Dialog peringatan pembatalan nota (Void), indikator 4-digit PIN, numpad sentuh 3x4, proteksi lockout 3x salah, dan audit log.* | *Fitur: Rangkuman penerimaan kas tunai/QRIS, input uang fisik aktual di laci, badge status kas seimbang, dan Z-Report.* |

---

## 7. Rencana Eksekusi MVP (Tahap 2) & Kesiapan Demo

* **Teknologi Frontend**: HTML5, Tailwind CSS, JavaScript murni (ringan dan tanpa dependensi berat).
* **Fokus Eksekusi**: 4 Alur Inti berjalan *End-to-End* (dapat dimainkan langsung secara lokal melalui file prototipe interaktif `../02_Aplikasi_MVP/index.html`).
* **Kesiapan Pengujian Mobile**: 4 Skrip otomatisasi pengujian YAML sudah disiapkan di folder `../04_Skrip_Pengujian_Maestro/` untuk dijalankan dengan **Maestro Studio** dan mirroring layar Android menggunakan **Scrcpy**.
