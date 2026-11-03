WARUNGDB — LOGIN UPDATE

Isi paket:
- auth.js: autentikasi backend, hash password scrypt, session bertanda tangan,
  logout/revocation, dan pembatasan percobaan login.
- public/login.html, login.css, login.js: halaman login sederhana dan responsif.
- scripts/setup-auth.js: membuat password hash dan SESSION_SECRET dengan
  password yang dimasukkan tanpa ditampilkan di terminal.
- SERVER-INTEGRATION.txt: petunjuk integrasi aman ke server.js yang sudah ada.

Tidak ada perubahan pada tabel barang/transaksi/pengeluaran. Tidak ada dependency
npm baru. Integrasi memerlukan tiga environment variables dan satu blok middleware
pada server.js. Ikuti SERVER-INTEGRATION.txt secara berurutan.
- public/navigation.js: versi navigasi dengan tombol logout untuk halaman aplikasi.
- NAVIGATION-STYLE.txt: CSS tambahan untuk tombol logout pada desktop/mobile.
