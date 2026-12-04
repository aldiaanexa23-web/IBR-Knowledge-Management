# IBR Knowledge Hub — versi lengkap (internal)

**Data internal.** Kolom Nama, Perusahaan, Divisi, Jabatan, dan Fungsi yang Terlibat sudah dibuang; sebutannya di dalam
teks diganti penanda seperti `[perusahaan]` atau `[divisi]`. Nilai, batch, isi kasus, dan tautan deck masih ada, dan deck
asli tetap memuat identitas. Jangan bagikan folder ini ke perusahaan grup.

## Menjalankan
Klik dua kali `index.html`. Aplikasi terbuka sebagai **Admin TechConnect** dengan seluruh kasus dari
`NEW Master_UseCase_IBR_ALL_Sektor.xlsx`.

## Menentukan yang tampil
**Admin → Data kasus**: saring menurut level, sektor, kategori, atau keadaan, lalu geser tombol **Ditampilkan**
atau pilih beberapa kasus dan klik **Sembunyikan terpilih**. Pilihan tersimpan di browser yang dipakai saja
(tidak ikut pindah ke komputer atau browser lain).

## Isi data
- Kolom kasus selain identitas berasal dari Excel; teksnya sama kecuali bagian yang disamarkan.
- Impor ulang juga membuang identitas. Muat file pengaturan saat impor agar singkatan perusahaan ikut disamarkan.
- Mode **Tambahkan** melewati kasus yang judulnya sudah ada.
- **Pola masalah** diambil dari kolom "Pola Masalah" di Excel (312 kasus, 28 pola). Daftar pola tampil urut abjad.
  Bisa diubah di **Admin → Pola masalah**.
- Status implementasi tidak dipakai di versi ini. Persetujuan peserta tidak ada di Excel.
- **Feedback AI** untuk 312 kasus (ringkasan, 5 dimensi penilaian, kekuatan, celah, 2 alternatif solusi) tersimpan di `js/data-ai.js`, disusun ulang dari teks Excel terbaru. Isinya ditulis dari ringkasan di Excel, **bukan dari deck**, dan **belum ditinjau manusia**; setiap panel diberi label "AI · belum ditinjau manusia". Kasus dengan data tipis (24) menampilkan pertanyaan, bukan penilaian. Alternatif merujuk IBR lain di grup bila ada. Admin/Reviewer dapat menandai sudah ditinjau, mengedit, atau menyembunyikan lewat menu **Review AI**.
- Penyamaran berlaku untuk semua peran, termasuk Admin. Sebutan yang tidak dikenali masih bisa lolos.

## Batasan
- Bukan sistem aman untuk dipakai bersama: tidak ada SSO, siapa pun yang membuka folder ini bisa memilih peran Admin,
  dan data kasus ada di `js/data-ibr.js`.
- Syarat tayang di PRD (cek masking per kasus, review manual sensitif/Perbankan) **tidak diberlakukan** di versi ini
  atas permintaan pemilik; semua kasus tampil kecuali disembunyikan.
- Pencarian dan kasus serupa memakai kemiripan kata, bukan embedding semantik.

- **Penilaian** memakai level keseluruhan dari kolom "Nilai IBR" di Excel (skor penilai) dengan rentang rubrik IBR: Excellent 85–100, Good 65–84, Developing <65; angkanya hanya untuk Admin. Di bawahnya lima dimensi (Masalah & Data, Root Cause, Kesesuaian Solusi–Root Cause, Kelayakan Implementasi, Keterukuran Impact) dinilai otomatis dari teks ringkasan dengan aturan tertulis (lihat "Cara menilai" di tiap kartu), dan setiap level disertai alasan yang mengutip isi kasus.
