# KasirQu — Local POS

Sistem kasir web **lokal (offline-first)** untuk toko sembako. Berjalan penuh di PC/laptop dengan database SQLite lokal tanpa perlu server cloud PostgreSQL. Mendukung **multi-source Barcode Scanner** (USB/Bluetooth HID, Webcam, dan HP Samsung Android) serta **Printer Thermal 58mm/80mm** (Browser, CUPS/Windows Spooler, dan LAN TCP 9100), lengkap dengan **laporan otomatis ke Telegram**.

## Fitur Utama

- **Kasir & Transaksi** — input barang manual atau scan barcode instan, keranjang belanja, hitung kembalian otomatis, diskon per item/transaksi, void transaksi, cetak struk thermal 58mm/80mm.
- **Multi-Source Barcode Scanner** — dukung scanner USB/Bluetooth (keyboard wedge), Webcam laptop, dan HP Samsung Android via USB (`adb reverse`) atau WiFi LAN.
- **Printer Thermal 58mm / 80mm** — cetak lewat Browser Print (`window.print()`), CUPS / Windows Spooler (`lp`), atau LAN Raw TCP port `9100`, lengkap dengan opsi auto-print, auto-cut, dan buka laci kasir.
- **Produk & Stok** — CRUD produk dengan kolom `barcode`, kategori, harga beli/jual, satuan, alert stok menipis, dan riwayat stock in/out.
- **Utang / Piutang (Bon)** — catat utang pelanggan, tandai lunas secara manual.
- **Laporan & Export** — omzet harian/mingguan/bulanan, produk terlaris, keuntungan, serta backup data ke Excel.
- **Telegram** — rekap harian otomatis sesuai jam tutup toko lewat `src/instrumentation.ts` dan tombol kirim rekap manual.

## Tech Stack

| Lapisan     | Teknologi                                          |
| ----------- | -------------------------------------------------- |
| Framework   | Next.js 16 (App Router) + React 19                 |
| Bahasa      | TypeScript                                         |
| Styling     | Tailwind CSS 4 + shadcn/ui (Radix)                 |
| Database    | SQLite lokal (`data/kasirqu-local.db`) + Prisma    |
| Auth        | NextAuth (Auth.js) v5                              |
| Scanner     | `html5-qrcode`, SSE realtime hub, `qrcode`         |
| Printer     | ESC/POS builder, CUPS/Spooler, LAN TCP 9100, CSS   |
| Laporan     | `node-cron` + Telegram Bot API                     |

---

## Cara Menjalankan Versi Lokal

1. **Install dependensi**

   ```bash
   npm install
   ```

2. **Siapkan database SQLite & data awal**

   ```bash
   npm run setup:local
   ```

   Perintah ini menjalankan `prisma generate`, `prisma db push`, dan seed data awal. File database lokal tersimpan di:

   ```
   data/kasirqu-local.db
   ```

3. **Jalankan aplikasi**

   - Mode development:

     ```bash
     npm run dev:local
     ```

   - Mode production (lebih cepat untuk dipakai harian di toko):

     ```bash
     npm run build
     npm run start:local
     ```

   Buka [http://localhost:3000](http://localhost:3000).

4. **Akun login default**

   - **Username:** `admin`
   - **Password:** `admin123`

   *(Disarankan segera ganti password setelah toko beroperasi.)*

---

## Panduan Barcode Scanner

### 1. Webcam Scanner (Laptop / PC)
1. Buka halaman **Kasir** atau form tambah/edit **Produk**.
2. Klik tombol **Scan Webcam**.
3. Izinkan akses kamera di browser (pastikan dibuka melalui `http://localhost:3000`).
4. Arahkan barcode produk ke kamera — di halaman Kasir mode berjalan berkelanjutan (*continuous*) dengan bunyi *beep* sukses/gagal dan jeda 1,5 detik untuk barcode yang sama.

### 2. HP Samsung Android sebagai Scanner Nirkabel / USB

Klik tombol **Scan HP** di halaman Kasir untuk menampilkan kode pairing aktif dan QR code.

- **Cara 1 — Via Kabel USB (Direkomendasikan)**
  1. Aktifkan *USB Debugging* di HP Samsung, lalu colok ke laptop dengan kabel USB.
  2. Jalankan perintah ini di terminal laptop:

     ```bash
     adb reverse tcp:3000 tcp:3000
     ```

  3. Buka URL USB di Chrome HP Samsung (atau scan QR di tab **USB Samsung**):

     ```
     http://localhost:3000/scanner?session=<KODE_PAIRING>
     ```

  4. Kamera HP langsung berjalan mulus **tanpa perlu HTTPS** karena dianggap `localhost` oleh Chrome Android.

- **Cara 2 — Via WiFi LAN**
  1. Pastikan HP Samsung dan laptop berada di satu jaringan WiFi yang sama.
  2. Scan QR di tab **WiFi LAN**, atau buka:

     ```
     http://<IP-LAPTOP>:3000/scanner?session=<KODE_PAIRING>
     ```

  3. **Catatan kamera HTTP LAN:** Jika Chrome Android memblokir kamera pada alamat HTTP IP lokal, buka `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, masukkan `http://<IP-LAPTOP>:3000`, aktifkan, lalu relaunch Chrome — atau tetap gunakan kolom input barcode manual di halaman `/scanner`.

### 3. USB / Bluetooth Barcode Scanner
- Cukup colok receiver USB atau pair scanner Bluetooth (misal scanner 1D/2D HID dari Shopee) ke laptop/PC.
- Pastikan mode scanner diset ke **USB HID / Keyboard Wedge** dengan akhiran **Enter** (pengaturan default pabrik hampir semua scanner).
- Langsung scan barang di halaman **Kasir** tanpa perlu mengklik kolom pencarian! Aplikasi otomatis mendeteksi ketikan cepat scanner dan memasukkan barang ke keranjang.

---

## Setup Printer Thermal (58mm / 80mm)

Buka menu **Pengaturan → Printer Thermal** untuk memilih mode cetak, lebar kertas (`58mm` atau `80mm`), header/footer struk, serta opsi **Auto-Print**, **Auto-Cut**, dan **Buka Laci Kasir**:

1. **Browser Print (`browser`)** — Paling sederhana, tidak butuh konfigurasi driver khusus. Klik cetak lalu pilih printer thermal di dialog browser.
2. **macOS / Linux CUPS (`cups`)** — Pastikan printer sudah terpasang di CUPS (`lpstat -p`). Klik tombol refresh untuk mendeteksi nama printer, pilih dari daftar, lalu uji dengan **Tes Cetak**.
3. **Windows Spooler (`cups` / `raw`)** — Pastikan printer thermal sudah terinstal sebagai printer lokal di Windows dan pilih nama printernya di Pengaturan.
4. **LAN Raw TCP 9100 (`network`)** — Untuk printer thermal Ethernet/WiFi. Masukkan **IP Printer** (misal `192.168.1.200`) dan **Port** (default `9100`), lalu klik **Tes Cetak**.

---

## Laporan Otomatis ke Telegram

1. Buat bot baru lewat `@BotFather` di Telegram untuk mendapatkan **Bot Token**.
2. Dapatkan **Chat ID** tujuan (bisa pakai `@userinfobot` atau ID grup).
3. Buka menu **Pengaturan** di KasirQu, lalu isi:
   - **Telegram Bot Token**
   - **Telegram Chat ID**
   - **Jam Rekap Harian** (format `HH:mm`, misal `21:00`)
4. Penjadwal otomatis dijalankan oleh `src/instrumentation.ts` menggunakan `node-cron` selama server KasirQu berjalan.
5. Anda juga bisa mengirim rekap kapan saja lewat tombol **Kirim Rekap Manual** di halaman Pengaturan/Laporan.

---

## NPM Scripts

| Perintah               | Fungsi                                                |
| ---------------------- | ----------------------------------------------------- |
| `npm run setup:local`  | Generate Prisma client + push schema SQLite + seed    |
| `npm run dev:local`    | Jalankan server development (`0.0.0.0:3000`)          |
| `npm run build`        | Build production Next.js                              |
| `npm run start:local`  | Jalankan hasil build (`0.0.0.0:3000`)                 |
| `npm run lint`         | Jalankan ESLint                                       |
| `npm run prisma:studio`| Buka Prisma Studio untuk melihat/edit data SQLite     |

## Struktur Singkat

```
data/           Database SQLite lokal (kasirqu-local.db, di-gitignore)
prisma/         Schema database & seed
src/            Kode aplikasi (App Router, komponen, lib, hooks)
src/instrumentation.ts  Penjadwal cron laporan harian Telegram
```
