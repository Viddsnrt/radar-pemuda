# RADAR Pemuda

**Bonus atau Beban? Paradoks Pengangguran Muda di 38 Provinsi Indonesia**

Dashboard interaktif untuk AI & Coding Dashboard Challenge, Festival & Expo Sains Data Nasional 2026 (UIN Raden Intan Lampung). Subtema: Sosial dan Kependudukan.

Dashboard: https://viddsnrt.github.io/radar-pemuda/

## Masalah

Tingkat pengangguran terbuka (TPT) nasional turun dari 4,85% (Agustus 2025) ke 4,75% (Agustus 2026). Di kelompok usia 15–24 tahun, TPT justru naik dari 16,89% ke 17,50%, dan 19,44% pemuda berstatus NEET (tidak sekolah, tidak bekerja, dan tidak ikut pelatihan). Angka TPT provinsi yang rendah sering menutupi masalah ini.

## Pertanyaan analisis

1. Provinsi mana yang angka penganggurannya terlihat rendah, tetapi porsi pemuda NEET-nya tinggi?
2. Bagaimana kerentanan pemuda tersebar di 38 provinsi, dan tipe provinsi apa saja yang terbentuk?
3. Kebijakan apa yang paling sesuai untuk tiap tipe provinsi, dan seberapa besar dampaknya?

## Isi dashboard

| Bagian | Interaksi |
|---|---|
| Paradoks | Grafik TPT menurut kelompok umur 2019–2025, legenda bisa diklik |
| Peta kerentanan | 6 indikator, slider dan animasi tahun 2019–2026, mode perubahan tahunan, pencarian provinsi, klik provinsi untuk profil (radar dan tren), grafik urutan yang tersinkron dengan peta |
| Pengangguran tersembunyi | Scatter TPT vs NEET dengan garis median, pilihan tahun 2024/2025, sorot per kuadran, perbesar dengan gulir |
| Empat tipe provinsi | K-Means (k = 4) dalam peta kecil, tabel profil, diagnostik silhouette dan stabilitas |
| Pendidikan | TPT menurut jenjang pendidikan 2020–2025, sorot jenjang |
| Simulator kebijakan | Bobot Indeks Kerentanan Pemuda (IKP) yang bisa diubah dengan peringkat yang bergerak langsung; target NEET yang menghitung jumlah pemuda berpotensi produktif |
| Sumatera Utara | 33 kabupaten/kota, 2024 vs 2025 atau laki-laki vs perempuan, filter kota/kabupaten, sorot kawasan Danau Toba |
| Rekomendasi | 6 temuan utama dan rekomendasi per tipe provinsi, angka dihitung langsung dari data |
| Data & metode | Tabel sumber BPS, tabel 38 provinsi yang bisa diurutkan, unduh CSV |

## Struktur repositori

```
data/raw/          data mentah dari tabel BPS (teks, apa adanya)
data/processed/    data bersih dan hasil analisis (CSV)
data/geo/          batas 38 provinsi (GeoJSON)
src/               skrip Python: pembersihan, analisis, ekspor ke dashboard
laporan/           catatan temuan analisis
docs/              dashboard (HTML, CSS, JavaScript), disajikan GitHub Pages
```

## Alur pengolahan data

```mermaid
flowchart LR
    A["9 tabel BPS<br/>data/raw"] -- "prepare_data.py<br/>bersihkan dan validasi" --> B["Data bersih<br/>data/processed"]
    B -- "analyze.py<br/>kuadran, IKP, K-Means" --> C["Hasil analisis<br/>hasil_indeks_2025.csv"]
    C -- "export_dashboard.py" --> D["docs/assets/data.js"]
    G["Batas 38 provinsi<br/>data/geo"] --> D
    D --> E["Dashboard<br/>docs/index.html"]
```

| Tahap | Skrip | Masukan | Keluaran |
|---|---|---|---|
| 1. Pengumpulan | (manual dari bps.go.id) | Tabel statistik BPS | `data/raw/raw_01` … `raw_09` |
| 2. Pembersihan | `src/prepare_data.py` | `data/raw/` | `master_provinsi.csv`, `panel_provinsi.csv`, `nasional.csv`, `nasional_umur.csv`, `nasional_pendidikan.csv`, `penduduk_muda_2026.csv`, `sumut_kabkota.csv` |
| 3. Analisis | `src/analyze.py` | `data/processed/` | `perubahan_provinsi.csv`, `hasil_indeks_2025.csv`, `diagnostik_klaster.csv`, `laporan/temuan_awal.md` |
| 4. Ekspor | `src/export_dashboard.py` | `data/processed/`, `data/geo/` | `docs/assets/data.js` |
| 5. Dashboard | `docs/index.html`, `docs/assets/app.js` | `data.js` | Halaman web di GitHub Pages |

Yang dikerjakan tahap pembersihan:

- menyeragamkan nama provinsi dari tiap tabel (misalnya "KEPULAUAN RIAU" dan "KEP. RIAU") ke 38 nama baku;
- mengubah format angka Indonesia ("24,52", "5.695.929") menjadi angka, dan tanda "-" menjadi data kosong;
- menandai 4 provinsi hasil pemekaran Papua 2022 yang datanya baru terpisah mulai 2024;
- memeriksa ulang hasilnya: 38 provinsi lengkap, persentase di rentang 0–100, dan angka nasional sama dengan rilis BPS.

## Menjalankan ulang

```bash
pip install -r requirements.txt
python src/prepare_data.py      # data/raw -> data/processed (dengan validasi)
python src/analyze.py           # kuadran, IKP, uji sensitivitas, K-Means
python src/export_dashboard.py  # data/processed -> docs/assets/data.js
```

Buka `docs/index.html` langsung di peramban. Dashboard tidak butuh server atau koneksi internet, kecuali untuk memuat huruf.

## Metode singkat

- **NEET** dipakai sebagai indikator pemuda tingkat provinsi, karena BPS tidak merilis TPT 15–24 tahun per provinsi.
- **Kuadran**: TPT Agustus dan NEET dibandingkan dengan median 38 provinsi. Kiri atas (TPT di bawah median, NEET di atas median) disebut pengangguran tersembunyi.
- **Indeks Kerentanan Pemuda (IKP)**: rata-rata normalisasi min-max dari NEET, TPT, pekerja informal, dan upah (dibalik), skala 0–100. Uji sensitivitas: korelasi peringkat Spearman 0,87–0,95 saat satu indikator diberi bobot dua kali.
- **Tipologi**: K-Means pada empat indikator yang distandarkan. k dipilih dari 3–5 dengan silhouette tertinggi, setiap kelompok minimal 2 provinsi, dan stabil di 20 random seed (ARI minimum ≥ 0,9).
- **Perkiraan jumlah pemuda NEET** = persentase NEET 2025 × penduduk 15–24 tahun 2026.

## Sumber data

Semua data dari tabel statistik resmi Badan Pusat Statistik (bps.go.id), diambil 8 Desember 2026. Daftar tabel lengkap dan tautannya ada di bagian Data & metode di dashboard dan di `docs/assets/data.js` (kunci `sumber`).

## Pihak ketiga

- [Apache ECharts](https://echarts.apache.org) 5.5.1, Apache License 2.0 (`docs/assets/vendor/`)
- Batas 38 provinsi Indonesia oleh Deny Herianto, CC BY 4.0 (`data/geo/`)
- Huruf Plus Jakarta Sans, SIL Open Font License, dimuat dari jsDelivr

## Penggunaan AI

Tim memakai Claude (Anthropic) sebagai asisten untuk menyusun skrip pengambilan dan pembersihan data, analisis, dan kode dashboard. Seluruh angka berasal dari data BPS dan dihitung ulang oleh skrip di repositori ini. Rincian ada di dokumen AI Assistance Disclosure.

## Tim

Institut Teknologi Del, Teknologi Rekayasa Perangkat Lunak.
