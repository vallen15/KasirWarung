# DeePOS MVP - Kasir Warung & Resto
## Kelompok 6 – ByteStorm (Kelas TI 23 A2)
* **Anggota Kelompok**:
  1. Alif (Anggota 1)
  2. Nur Rahman Saleh (Anggota 2)
  3. Valen Purwaixna Saputra (Anggota 3)

Aplikasi Point of Sale (POS) MVP berbasis web/mobile untuk UMKM Food & Beverage, berfokus pada 4 pilar pengujian Kelompok 6:
1. **Kalkulator HPP & Resep Bahan Baku (*Food Costing & Live Inventory*)** — Lengkap untuk seluruh 5 menu katalog + fitur tambah bahan baku baru & validasi input $> 0$.
2. **Manajemen Antrean Dapur Aktif (*Kitchen Display System - KDS*)** — Sinkronisasi pesanan real-time dari kasir ke dapur (`Menunggu` $\rightarrow$ `Dimasak` $\rightarrow$ `Siap Saji` $\rightarrow$ `Selesai`).
3. **Otorisasi PIN Karyawan & Audit Log (*Role Access Security*)** — PIN Master 4-digit (`1234`) dengan proteksi blokir otomatis 30 detik jika salah 3 kali berturut-turut.
4. **Alur Buka & Tutup Shift Kasir (*Cash Float & Reconciliation*)** — Validasi modal awal kas, rekonsiliasi uang fisik laci (*Blind Count*), dan cetak struk **Z-Report**.

---

## Cara Menjalankan Aplikasi

### Cara 1: Langsung Buka File HTML (Paling Cepat)
Cukup klik ganda (double-click) file `run.bat` atau buka file `index.html` langsung di browser Google Chrome / Edge / Firefox.

### Cara 2: Menjalankan Localhost Server (Direkomendasikan untuk Presentasi/Demo)
Buka terminal (PowerShell / Command Prompt) di folder ini, lalu jalankan:
```bash
python -m http.server 3000
```
Buka browser di: `http://localhost:3000`

---

## Panduan Demo Alur End-to-End (100% Berfungsi)

### 1. Alur Buka Shift Kasir
* Klik tombol **"Shift Kasir"** di kanan atas atau tab bawah **"Shift Kasir"**.
* Jika shift ditutup, modal **"Buka Shift Kasir Baru"** akan meminta input Nama Kasir dan Modal Awal Kas (misal: Rp 200.000).
* Klik **"Mulai Shift Kasir Sekarang"** $\rightarrow$ Sistem aktif dan kasir siap melayani pesanan.

### 2. Alur Transaksi Kasir POS & Sinkronisasi Dapur
* Pilih nomor meja (misal: **Meja 01** atau **Takeaway**).
* Klik menu makanan/minuman (seluruh 5 menu: *Ayam Geprek*, *Nasi Goreng*, *Es Kopi Susu*, *Es Teh Manis*, dan *Jeruk Panas* sudah terhubung dengan resep BOM HPP).
* Atur kuantitas dan ketik catatan koki (misal: *"Level 5 pedas, sambal pisah"*).
* Klik tombol **"Bayar & Kirim ke Dapur"**.
* Pilih metode pembayaran (**Tunai** atau **QRIS**), lalu klik **"Selesaikan Transaksi & Kirim ke Dapur"**:
  * Struk pembelian fisik pop-up otomatis.
  * **Stok bahan baku otomatis terpotong** di gudang sesuai resep HPP masing-masing menu.
  * **Tiket pesanan otomatis terkirim ke layar KDS Dapur**.
  * Total uang penjualan tunai/QRIS otomatis masuk ke rekapitulasi shift kasir.

### 3. Alur Dapur (Kitchen Display System - KDS)
* Buka tab **"Antrean Dapur"** (terdapat notifikasi badge jumlah tiket aktif).
* Koki melihat pesanan baru berstatus **"Menunggu"**.
* Klik tombol **"Mulai Memasak ➔"** $\rightarrow$ Status berganti menjadi **"Sedang Dimasak"** (warna biru).
* Setelah matang, klik **"Tandai Siap Saji ✓"** $\rightarrow$ Status berganti menjadi **"Siap Saji"** (warna hijau).
* Setelah diantar ke meja, klik **"Pesanan Selesai / Disajikan ✓"** $\rightarrow$ Tiket otomatis selesai dari antrean aktif.

### 4. Alur Kalkulator HPP & Resep Bahan Baku
* Buka tab **"HPP & Stok"**.
* Pilih salah satu dari **5 menu** pada dropdown (misal: *Ayam Geprek Sambal Bawang* dengan HPP Rp 10.990, Harga Jual Rp 22.000, Gross Margin 50.0%).
* Coba ubah gramatur bahan baku (sistem otomatis menolak nilai $\le 0$ sesuai **AC-1.1** dan langsung menghitung ulang HPP serta margin secara *real-time*).
* Klik tombol **"+ Bahan Baru"** di kanan atas untuk mendemokan penambahan bahan baku baru ke gudang dan komposisi resep aktif.
* Di bagian bawah, pantau **"Sisa Stok Bahan Baku Gudang"** yang berkurang otomatis setiap ada pesanan kasir.

### 5. Alur Otorisasi PIN Karyawan & Proteksi Lockout 30 Detik
* Coba klik tombol **"Batalkan Pesanan (Perlu PIN)"** di keranjang kasir, atau buka tab **"Audit PIN"**.
* Modal otorisasi PIN 4-digit akan muncul.
* Coba masukkan PIN salah 3 kali berturut-turut $\rightarrow$ Sesuai **AC-3.3**, numpad otomatis **terkunci selama 30 detik** dengan hitung mundur (*countdown*) dan tercatat di Audit Log.
* Masukkan PIN Master yang benar: `1234` $\rightarrow$ Sistem menyetujui aksi dan mencatat riwayat ke **Buku Log Audit Trail**.

### 6. Alur Tutup Shift & Rekonsiliasi Kas (Z-Report)
* Buka tab **"Shift Kasir"**.
* Lihat rangkuman transaksi sistem: Modal Awal + Penjualan Tunai + Penjualan QRIS - Kas Keluar Operasional.
* Masukkan jumlah uang fisik yang ada di laci kasir (*blind cash count*).
* Sistem mendeteksi otomatis: **KAS SEIMBANG (BALANCE)**, **SELISIH LEBIH**, atau **SELISIH KURANG (TEKOR)**.
* Klik tombol **"Tutup Shift & Cetak Z-Report Resmi"** $\rightarrow$ Muncul struk laporan penutupan shift resmi lengkap dengan kolom tanda tangan kasir dan supervisor.
