# Town Virtual Office

Kantor virtual 3D di browser. Versi 0.2.1 (tahap 1).

## Menjalankan
Butuh Node.js 18 atau lebih baru.

    npm start

Library three.js 0.170.0 (lisensi MIT) sudah ada di `public/vendor`.

Buka http://localhost:3000. Perangkat lain di jaringan yang sama memakai alamat IP yang tampil di terminal
(izinkan port 3000 di firewall).

## Akun
Kode kantor tampil di terminal. Akun tersimpan di folder `data/` (jangan dihapus, dan tidak ikut ke GitHub).
Koneksi belum dienkripsi (HTTP): pakai hanya di jaringan tepercaya atau VPN, dan jangan pakai kata sandi penting.

## Mengubah tata kantor
Edit `public/maps/office.json`, lalu muat ulang halaman.
Jenis perabot: `sofa`, `table`, `desk`. Rotasi: 0, 90, 180, 270.

## Upload ke GitHub
Buat repository kosong bernama `town-virtual-office`, lalu:

    git init
    git add .
    git commit -m "Tahap 1: dunia, kantor, karakter"
    git branch -M main
    git remote add origin https://github.com/noobiiefun/town-virtual-office.git
    git push -u origin main

## Update di server
    git pull
    npm start

## Rencana
1. [x] Dunia, gedung, sofa, karakter
2. [x] Login, multiplayer, popup chat, ubah avatar
3. [ ] NPC agent, animasi telepon, antrean, bar limit
4. [ ] Lounge, nonton bersama, siang/malam
5. [ ] Mancing, akuarium, leaderboard
6. [ ] Tani dan masak
7. [ ] Hewan peliharaan dan mobil
8. [ ] Event musiman
