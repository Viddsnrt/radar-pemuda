# Temuan awal RADAR Pemuda (data 2025, dihitung otomatis)

## 1. Paradoks nasional
- TPT Agustus: 4.91% (2024) -> 4.85% (2025) -> 4.75% (2026).
- NEET: 20.31% (2024) -> 19.44% (2025). Informal: 57.95% -> 57.8%.
- Dari rilis BPS 5 Nov 2026: TPT 15-24 tahun naik 16,89% -> 17,50%, informal 57,80% -> 57,93% (Agustus 2025 -> 2026).

## 2. Provinsi dengan TPT turun tetapi NEET atau informal naik (2024 -> 2025)
10 provinsi: Aceh (TPT -0.11, NEET -4.04, informal +3.74), DI Yogyakarta (TPT -0.02, NEET +0.07, informal +0.85), DKI Jakarta (TPT -0.16, NEET -2.36, informal +0.32), Jawa Timur (TPT -0.31, NEET -0.26, informal +0.24), Kalimantan Barat (TPT -0.04, NEET -1.59, informal +0.37), Kalimantan Tengah (TPT -0.04, NEET -0.06, informal +0.82), Kalimantan Utara (TPT -0.05, NEET +2.01, informal -1.97), Kep. Bangka Belitung (TPT -0.18, NEET -3.10, informal +0.15), Sumatera Barat (TPT -0.13, NEET -2.89, informal +1.78), Sumatera Selatan (TPT -0.17, NEET -2.01, informal +0.79)

## 3. Kuadran TPT x NEET 2025 (median TPT 4.21%, median NEET 19.33%)
- Pengangguran terbuka (7): Sumatera Barat, Kalimantan Timur, Kep. Bangka Belitung, Sumatera Utara, Jawa Tengah, Kep. Riau, DKI Jakarta
- Pengangguran tersembunyi (8): Gorontalo, Papua Selatan, Kalimantan Tengah, Sumatera Selatan, Papua Tengah, Sulawesi Tengah, Sulawesi Tenggara, Riau
- Relatif aman (12): Sulawesi Selatan, Sulawesi Barat, Kalimantan Utara, Bengkulu, Kalimantan Selatan, Lampung, Nusa Tenggara Timur, Jawa Timur, Nusa Tenggara Barat, Papua Pegunungan, DI Yogyakarta, Bali
- Rentan ganda (11): Sulawesi Utara, Maluku, Papua, Maluku Utara, Papua Barat Daya, Jawa Barat, Papua Barat, Aceh, Banten, Kalimantan Barat, Jambi

Pemuda NEET (perkiraan) di provinsi 'pengangguran tersembunyi': 940,655 jiwa.

## 4. Indeks Kerentanan Pemuda (0-100, bobot sama)
10 teratas: Maluku 77.7, Aceh 72.6, Sulawesi Utara 69.3, Sumatera Barat 65.6, Papua Barat Daya 64.6, Jawa Barat 64.5, Lampung 63.1, Sumatera Utara 61.3, Jawa Tengah 61.2, Maluku Utara 60.7
10 terbawah: Kalimantan Tengah 49.9, Papua Selatan 48.3, Papua Tengah 47.5, DI Yogyakarta 43.9, Kalimantan Utara 43.4, Papua Pegunungan 42.3, Kalimantan Timur 38.2, Kep. Riau 35.0, DKI Jakarta 29.6, Bali 19.8

Uji sensitivitas (satu variabel diberi bobot 2x):
 bobot_ganda  spearman_vs_dasar  top10_sama
    neet_pct              0.951           7
 tpt_agu_pct              0.933           8
informal_pct              0.917           8
 upah_agu_rp              0.869           7

## 5. Klaster K-Means (k = 4)
 k  inersia  silhouette  ukuran_terkecil  stabilitas_ari_min
 2   102.44       0.382                9               1.000
 3    79.23       0.371                3               0.416
 4    56.74       0.404                2               1.000
 5    44.43       0.407                1               0.845
 6    36.88       0.271                1               0.394

Stabilitas 20 random seed (Adjusted Rand Index): rata-rata 1.000, minimum 1.000

                           n    ikp   neet   tpt  informal  upah_juta  miskin                                                                                                                                                                                                                                                                                                                                                     anggota
klaster nama_klaster                                                                                                                                                                                                                                                                                                                                                                                                                     
1       Rentan ganda      10  63.03  25.46  5.83     58.67       3.71   13.04                                                                                                                                                                                                                                         Aceh, Banten, Jawa Barat, Maluku, Maluku Utara, Papua, Papua Barat, Papua Barat Daya, Papua Selatan, Sulawesi Utara
2       Menengah          23  54.17  18.08  3.85     59.28       3.00    8.70  Bali, Bengkulu, DI Yogyakarta, Gorontalo, Jambi, Jawa Tengah, Jawa Timur, Kalimantan Barat, Kalimantan Selatan, Kalimantan Tengah, Kalimantan Utara, Kep. Bangka Belitung, Lampung, Nusa Tenggara Barat, Nusa Tenggara Timur, Riau, Sulawesi Barat, Sulawesi Selatan, Sulawesi Tengah, Sulawesi Tenggara, Sumatera Barat, Sumatera Selatan, Sumatera Utara
3       Informal ekstrem   2  44.90  16.40  2.65     90.01       4.37   29.46                                                                                                                                                                                                                                                                                                                              Papua Pegunungan, Papua Tengah
4       Perkotaan formal   3  34.27  15.76  5.89     38.03       4.71    4.63                                                                                                                                                                                                                                                                                                                    DKI Jakarta, Kalimantan Timur, Kep. Riau

## 6. Simulator
- Total pemuda NEET 38 provinsi (perkiraan, NEET 2025 x penduduk 15-24 tahun 2026): 8,746,225 jiwa.
- Jika NEET setiap provinsi di atas median turun ke median (19.33%): 796,739 pemuda berpotensi produktif.
- Kontributor terbesar: Jawa Barat 439,238, Banten 87,099, Aceh 49,701, Papua 47,181, Sulawesi Utara 41,391

## 7. Sumatera Utara
- NEET 17.42%, TPT 5.32%, informal 57.26%, IKP 61.3 (peringkat 8 dari 38), kuadran: Pengangguran terbuka, klaster 2 (Menengah).
- Pemuda NEET (perkiraan): 457,569 jiwa.
## 8. Kemiskinan sebagai konteks (Maret 2025, korelasi Spearman antar 38 provinsi)
- neet_pct vs kemiskinan: rho = 0.31
- tpt_agu_pct vs kemiskinan: rho = -0.23
- informal_pct vs kemiskinan: rho = 0.74
- ikp vs kemiskinan: rho = 0.29

## 9. TPT per jenjang pendidikan (nasional, Agustus)
tahun              2020   2021  2022  2023  2024  2025
pendidikan                                            
Diploma I/II/III   8.08   5.87  4.59  4.79  4.83  4.31
SD ke bawah        3.61   3.61  3.59  2.56  2.32  2.30
SMA umum           9.86   9.09  8.57  8.15  7.05  6.88
SMK               13.55  11.13  9.42  9.31  9.01  8.63
SMP                6.46   6.45  5.95  4.78  4.11  3.80
Universitas        7.35   5.98  4.80  5.18  5.25  5.39
- Universitas: 4.8 (2022) -> 5.39 (2025); SMK: 9.42 -> 8.63.

## 10. Kabupaten/kota Sumatera Utara (TPT Agustus 2025)
- 5 tertinggi: Kota Medan 7.99, Kota Pematang Siantar 7.74, Deli Serdang 7.69, Tapanuli Tengah 7.21, Mandailing Natal 7.18
- 5 terendah: Toba Samosir / Toba 1.0, Nias Barat 0.97, Pakpak Bharat 0.91, Samosir 0.87, Humbang Hasundutan 0.72
- Rata-rata TPT tertimbang penduduk muda: Kota 7.14% vs Kabupaten 4.70%
- Kawasan Danau Toba: Simalungun 4.48, Karo 1.93, Dairi 1.21, Tapanuli Utara 1.1, Toba Samosir / Toba 1.0, Samosir 0.87, Humbang Hasundutan 0.72
