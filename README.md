# Penulis Skripsi · S1 Sosiologi Unsri

Web editor untuk menulis proposal/skripsi dan mengunduhnya sebagai file **.docx** yang sudah rapi sesuai *Pedoman Penulisan Skripsi S1 Sosiologi FISIP Universitas Sriwijaya 2023*. Anda cukup mengetik isi; margin, font, spasi, nomor bab, dan nomor halaman diatur otomatis.

**Buka:** https://nabilaapw.github.io/penulis-skripsi-unsri/

> Alat bantu pribadi, bukan produk resmi Unsri. Selalu periksa hasil akhir terhadap pedoman dan arahan pembimbing.

## Cara pakai

1. Isi data sampul di panel kiri (jenis karya, judul, nama, NIM, tahun, logo Unsri).
2. Tulis naskah di kotak tengah memakai kode sederhana di bawah.
3. Klik **Unduh .docx**, buka di Microsoft Word, pilih **Yes** saat diminta memperbarui field agar Daftar Isi terisi.

Tombol **Isi kerangka proposal** mengisi kerangka Bab I–III (kualitatif) sesuai pedoman.

## Kode penulisan

| Ketik | Hasil |
|---|---|
| `# PENDAHULUAN` | BAB I otomatis, halaman baru, tengah, tebal 14 |
| `## Latar Belakang Masalah` | 1.1 Latar Belakang Masalah (otomatis) |
| `### Tujuan Umum` | 1.3.1 Tujuan Umum (otomatis) |
| baris biasa | paragraf: 1,5 spasi, rata kiri-kanan, menjorok 10 mm |
| `**tebal**`, `*miring*` | tebal, miring |
| `a. butir` atau `- butir` | daftar |
| `> kutipan` | kutipan langsung, 1 spasi, menjorok |
| `Tabel: Judul` + baris `\| A \| B \|` | tabel bernomor (Tabel 1.1) |

Judul khusus: `# KATA PENGANTAR`, `# ABSTRAK`, `# ABSTRACT`, `# DAFTAR ISI` (kosongkan isinya), `# DAFTAR TABEL`, `# DAFTAR PUSTAKA` (satu baris per sumber, diurutkan A–Z otomatis), `# LAMPIRAN` + `## Judul lampiran`.

## Yang diatur otomatis

- A4; margin kiri 40 mm, atas/kanan/bawah 30 mm
- Times New Roman 12; judul bab 14 tebal kapital
- Nomor halaman romawi (bagian awal) lalu Arab (isi); footer "Universitas Sriwijaya"
- Sampul dan halaman judul, Daftar Isi otomatis, Daftar Pustaka terurut

## Batasan

- Belum ada catatan kaki, gambar di dalam naskah, halaman pengesahan, dan halaman persetujuan.
- Pedoman kadang tidak konsisten (jarak judul bab 2/3 spasi, nomor bab Romawi/Arab). Pilihan bawaan ada di `skripsi.js` (objek `C`).

## Privasi

Semua berjalan di browser Anda. Naskah tidak dikirim ke server mana pun; tersimpan otomatis di browser perangkat yang sama (localStorage), jadi tidak tersinkron antar perangkat.

## Teknis

File statis: `index.html`, `skripsi.js` (aturan format), `docx.js` ([docx](https://github.com/dolanmiu/docx), MIT). Tanpa build.
