# Town Virtual Office

Kantor virtual 3D di browser. Versi 0.6.0 (tahap 1).

## Menjalankan
Butuh Node.js 18 atau lebih baru.

    npm start

Library three.js 0.170.0 (lisensi MIT) sudah ada di `public/vendor`.

Buka http://localhost:3000. Perangkat lain di jaringan yang sama memakai alamat IP yang tampil di terminal
(izinkan port 3000 di firewall).

## AI agent
Di chat: `@Asisten buatkan ...`. Menyebut agent kedua (`@Asisten tanyakan @Peneliti ...`) membuat mereka berdiskusi.
Agent bawaan masih **tiruan**. Agent diatur di `data/agents.json` (restart setelah diubah), kuota harian di `data/limit.json`.

### Menyambungkan Hermes
1. Di `~/.hermes/.env`: `API_SERVER_ENABLED=true` dan `API_SERVER_KEY=kunci-rahasia`, lalu jalankan `hermes gateway`.
2. Ubah agent di `data/agents.json`:

       "type": "openai",
       "url": "http://127.0.0.1:8642/v1/chat/completions",
       "key": "kunci-rahasia",
       "model": "hermes-agent"

Hermes bisa menjalankan perintah di komputer. Batasi pemakai dengan `"allow": ["nama-huruf-kecil"]`.
Setiap perintah berdiri sendiri (agent belum mengingat percakapan). OpenBot (AG-UI) belum didukung.

## Area
Lounge di kiri kantor, bioskop di kanan. Video tampil di layar bioskop saat berada di areanya (perlu internet). Tekan E dekat sofa untuk duduk.

## Mancing
Kolam ada di kiri depan. Tekan F untuk melempar kail, tekan F lagi saat ikan menyambar (2 detik). Akuarium dan leaderboard ada di dinding belakang kantor. Jenis ikan diatur di `public/fish.json`.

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
3. [x] NPC agent, animasi telepon, antrean, bar limit
4. [x] Lounge, nonton bersama, siang/malam
5. [x] Mancing, akuarium, leaderboard
6. [ ] Tani dan masak
7. [ ] Hewan peliharaan dan mobil
8. [ ] Event musiman
