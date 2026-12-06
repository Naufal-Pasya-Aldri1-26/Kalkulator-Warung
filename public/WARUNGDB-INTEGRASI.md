# WarungDB — Backup Database dan Laporan Keuangan

Paket ini menambahkan dua fitur tanpa mengganti `server.js`, skema tabel, `style.css`, atau `navigation.js` milik proyek yang sudah ada.

## Isi paket

- `routes/backup.routes.js` — API unduh dan pulihkan backup JSON.
- `routes/laporan-keuangan.routes.js` — API laporan keuangan menurut tanggal.
- `public/backup.html`, `backup.js`, `backup.css` — antarmuka backup/pemulihan.
- `public/laporan-keuangan.html`, `laporan-keuangan.js`, `laporan-keuangan.css` — halaman laporan keuangan.

## Sebelum memasang

1. Buat salinan folder proyek WarungDB atau commit perubahan yang sekarang.
2. Pastikan `server.js` terbaru masih menggunakan pool MySQL bernama `db`, instance Express bernama `app`, dan `auth.requireAuthentication` untuk melindungi halaman/API.
3. Jangan menimpa `server.js`, `navigation.js`, `.env`, `ca.pem`, atau file aplikasi lain dengan file dari paket ini.

## 1. Salin file

Ekstrak isi paket ke folder proyek WarungDB dengan mempertahankan struktur folder. File di folder `routes` dan lima file di `public` akan ditambahkan; tidak ada file lama yang perlu ditimpa.

## 2. Daftarkan route di server.js

A. Di bagian atas `server.js`, bersama deklarasi `require` lain, tambahkan:

```js
const registerBackupRoutes = require("./routes/backup.routes");
const registerFinancialReportRoutes = require("./routes/laporan-keuangan.routes");
```

B. Cari baris middleware autentikasi yang sudah ada:

```js
app.use(auth.requireAuthentication);
```

Tepat SETELAH baris itu, tambahkan:

```js
registerBackupRoutes(app, db);
registerFinancialReportRoutes(app, db);
```

Letakkan sebelum `app.use(express.static(...))` jika static middleware berada tepat setelah autentikasi. Jangan menambahkan middleware atau route ini sebelum `auth.requireAuthentication`, agar API backup dan laporan juga dilindungi login.

C. Cari middleware JSON di bagian awal server. Ubah:

```js
app.use(express.json());
```

menjadi:

```js
app.use(express.json({ limit: "4mb" }));
```

Ini diperlukan karena file backup dikirim kembali ke server sebagai JSON saat pemulihan. Jika middleware JSON sudah memiliki batas lebih besar, pertahankan batas yang sudah ada. Pastikan hanya ada satu middleware JSON utama dan didaftarkan sebelum route.

## 3. Tambahkan menu

Buka `public/navigation.js`. Di dalam array `links`, tambahkan dua item berikut tanpa menghapus item menu lain:

```js
{ label: "Laporan Keuangan", href: "laporan-keuangan.html", icon: icons.wallet },
{ label: "Backup Data", href: "backup.html", icon: icons.history }
```

Tempatkan setelah item menu Pengeluaran. Jika nama objek ikon pada `navigation.js` berbeda di versi lokal, gunakan ikon yang sudah tersedia atau biarkan tanpa properti `icon` sesuai struktur file tersebut.

## 4. Jalankan dan uji di lokal terlebih dahulu

Jalankan:

```bash
node --check server.js
node --check routes/backup.routes.js
node --check routes/laporan-keuangan.routes.js
node --check public/backup.js
node --check public/laporan-keuangan.js
npm start
```

Setelah login, uji:

1. Buka `http://localhost:3000/backup.html` dan unduh backup. Pastikan file `.json` berhasil dibuat.
2. Buka `http://localhost:3000/laporan-keuangan.html`. Pilih tanggal yang diketahui memiliki transaksi. Bandingkan total penjualan dan pengeluaran dengan halaman Riwayat Transaksi/Pengeluaran.
3. Untuk menguji pemulihan, jangan langsung gunakan database utama. Buat database uji terpisah, sesuaikan koneksi lokal ke database uji, lalu pulihkan file backup. Periksa jumlah data barang dan riwayat.
4. Setelah pengujian berhasil, baru commit dan deploy ke Vercel.

## Cara perhitungan laporan

- **Total penjualan:** total transaksi bertipe `PENJUALAN` pada periode terpilih.
- **Pembelian stok:** total transaksi bertipe `PEMBELIAN`, ditampilkan terpisah.
- **Modal barang terjual:** jumlah `modal_satuan × jumlah` dari detail transaksi penjualan.
- **Laba kotor:** total penjualan dikurangi modal barang terjual.
- **Pengeluaran operasional:** total tabel `pengeluaran` pada periode yang sama.
- **Laba bersih:** laba kotor dikurangi pengeluaran operasional.

Pembelian stok tidak dikurangkan lagi dari laba bersih, karena biaya persediaan yang sudah terjual telah dihitung melalui `modal_satuan`. Barang teratas diurutkan berdasarkan laba kotor.

## Batasan backup

Backup ini mencakup isi data dari empat tabel yang digunakan oleh fitur inti WarungDB: `barang`, `transaksi`, `detail_transaksi`, dan `pengeluaran`. File ini tidak berisi definisi struktur tabel, trigger, prosedur, pengguna/izin MySQL, environment variable, atau file sertifikat koneksi. Simpan salinan file backup di luar server aplikasi. Untuk perlindungan penuh, tetap lakukan backup Aiven/MySQL secara berkala bila fitur tersebut tersedia pada paket layanan.

Pemulihan mengganti isi empat tabel tersebut dalam satu transaksi database. Jangan pulihkan file yang tidak dikenal atau file lama tanpa memahami bahwa transaksi/data yang lebih baru akan tertimpa. API menolak file kosong dan membatasi jumlah baris hingga 50.000 serta ukuran request hingga 15 MB melalui parser Express.

## Catatan sebelum produksi

Paket dibuat berdasarkan struktur inti WarungDB yang tersedia pada arsip proyek sebelumnya. Saya belum bisa menguji query terhadap database Aiven-mu atau memastikan semua nama kolom tetap identik dengan versi server terbaru. Uji lokal pada salinan database terlebih dahulu; bila ada error kolom/tabel, jangan deploy sebelum diperiksa.
