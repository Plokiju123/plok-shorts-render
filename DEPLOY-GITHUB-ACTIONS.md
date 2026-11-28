# Menjalankan render Shorts di GitHub Actions

1. Buat akun GitHub; prosesnya kira-kira 10 menit.
2. Buat repositori **PUBLIC** baru di GitHub.
3. Dari PC, push isi folder proyek ini ke repositori tersebut. Folder ini harus menjadi root repositori (berisi `render.mjs` dan `package.json`). Jangan sertakan `frames/`, `frames5/`, `out/`, `node_modules/`, `mix.wav`, atau berkas `*.log`; `.gitignore` sudah mengecualikannya.
4. Buka tab **Actions**, pilih **Render Shorts (5fps)**, lalu **Run workflow**. Biarkan nilai bawaan `frame_range` (`0-99`) dan `fps` (`5`) untuk smoke test sekitar 20 detik video.
5. Setelah workflow selesai, buka artifact `scout-shorts-render` dan unduh MP4. Artifact juga berisi `qa_sheet.jpg`.

GitHub runner gratis tidak memiliki GPU, jadi render lebih lambat daripada PC. VM sebelumnya memerlukan 7,37 detik per frame; runner 2-core diperkirakan lebih lambat. Smoke test 100 frame diperkirakan sekitar 15–30 menit. Render penuh 514 frame diperkirakan sekitar 1,5–2,5 jam, di bawah batas 6 jam per job, tetapi memakai menit Actions.

Jalankan smoke test dan pastikan berhasil sebelum mencoba render penuh dengan `frame_range` `0-513`. Repositori public mendapat menit gratis tanpa batas; private mendapat 2.000 menit Linux per bulan. Penyimpanan artifact gratis 500 MB dengan retensi 90 hari.
