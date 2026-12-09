"""Tahap 4 - RADAR Pemuda: ekspor data hasil analisis ke docs/assets/data.js untuk dashboard web.

Dashboard (docs/index.html) membaca window.RADAR_DATA dari file ini, jadi bisa dibuka langsung
dari file lokal maupun dari GitHub Pages tanpa server.

Jalankan setelah prepare_data.py dan analyze.py:  python src/export_dashboard.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
P = ROOT / "data" / "processed"
OUT = ROOT / "docs" / "assets"
OUT.mkdir(parents=True, exist_ok=True)


def bersih(x):
    """NaN -> None dan float dibulatkan, supaya JSON rapi."""
    if isinstance(x, dict):
        return {k: bersih(v) for k, v in x.items()}
    if isinstance(x, list):
        return [bersih(v) for v in x]
    if isinstance(x, (float, np.floating)):
        return None if np.isnan(x) else round(float(x), 4)
    if isinstance(x, (np.integer,)):
        return int(x)
    if isinstance(x, (np.bool_,)):
        return bool(x)
    return x


panel = pd.read_csv(P / "panel_provinsi.csv")
nas = pd.read_csv(P / "nasional.csv")
umur = pd.read_csv(P / "nasional_umur.csv")
didik = pd.read_csv(P / "nasional_pendidikan.csv")
hasil = pd.read_csv(P / "hasil_indeks_2025.csv")
ubah = pd.read_csv(P / "perubahan_provinsi.csv")
diag = pd.read_csv(P / "diagnostik_klaster.csv")
pdd = pd.read_csv(P / "penduduk_muda_2026.csv")
kk = pd.read_csv(P / "sumut_kabkota.csv")

# ---------------------------------------------------------------------------
# Provinsi: deret waktu per indikator + hasil analisis 2025
# ---------------------------------------------------------------------------
IND = {"neet": "neet_pct", "tpt": "tpt_agu_pct", "informal": "informal_pct",
       "upah": "upah_agu_rp", "miskin": "miskin_mar_pct"}
TAHUN = list(range(2019, 2027))
prov = []
for p, g in panel.groupby("provinsi", sort=False):
    g = g.set_index("tahun").reindex(TAHUN)
    h = hasil[hasil.provinsi == p].iloc[0]
    u = ubah[ubah.provinsi == p].iloc[0]
    q = pdd[pdd.provinsi == p].iloc[0]
    prov.append({
        "id": p, "nama": g.nama_tampil.dropna().iloc[0], "wilayah": g.wilayah.dropna().iloc[0],
        "pemekaran": int(g.pemekaran_papua_2022.dropna().iloc[0]),
        "seri": {k: [g.loc[t, v] for t in TAHUN] for k, v in IND.items()},
        "pdd1524": q.pdd_15_24, "pdd_total": q.total_2026,
        "kuadran": h.kuadran, "ikp": h.ikp, "peringkat": h.peringkat_ikp,
        "klaster": int(h.klaster), "nama_klaster": h.nama_klaster,
        "neet_jiwa": h.neet_jiwa_perkiraan, "potensi_median": h.potensi_jika_ke_median,
        "d_tpt_24_25": u.d_tpt_24_25, "d_neet_24_25": u.d_neet_24_25,
        "d_informal_24_25": u.d_informal_24_25, "d_tpt_25_26": u.d_tpt_25_26,
        "paradoks_24_25": bool(u.paradoks_24_25),
    })

# ---------------------------------------------------------------------------
# Nasional
# ---------------------------------------------------------------------------
nas = nas.set_index("tahun").reindex(TAHUN)
nasional = {k: [nas.loc[t, v] for t in TAHUN] for k, v in IND.items()}
umur_p = umur.pivot(index="kelompok_umur", columns="tahun", values="tpt_pct")
nasional["tpt_umur"] = {g: [umur_p.loc[g].get(t, np.nan) for t in TAHUN] for g in umur_p.index}
didik_p = didik.pivot(index="pendidikan", columns="tahun", values="tpt_pct")
URUT_DIDIK = ["SD ke bawah", "SMP", "SMA umum", "SMK", "Diploma I/II/III", "Universitas"]
nasional["tpt_pendidikan"] = {g: [didik_p.loc[g].get(t, np.nan) for t in TAHUN] for g in URUT_DIDIK}
# Angka rilis BPS 5 Nov 2026 (TPT 15-24 gabungan), tidak ada di tabel dinamis
nasional["tpt_1524_rilis"] = {"2025": 16.89, "2026": 17.50,
                              "sumber": "Berita Resmi Statistik BPS, 5 November 2026 (dikutip Kontan, 8 November 2026)"}

# ---------------------------------------------------------------------------
# Sumatera Utara kabupaten/kota
# ---------------------------------------------------------------------------
sumut = []
for nama, g in kk.groupby("kabkota", sort=False):
    g = g.set_index("tahun")
    sumut.append({"nama": nama.replace("Toba Samosir / Toba", "Toba"), "jenis": g.jenis.iloc[0],
                  "tpt2024": g.loc[2024, "tpt_pct"], "tpt2025": g.loc[2025, "tpt_pct"],
                  "laki2025": g.loc[2025, "tpt_laki_pct"], "perempuan2025": g.loc[2025, "tpt_perempuan_pct"],
                  "pdd1524": g.pdd_15_24.iloc[0]})

# ---------------------------------------------------------------------------
# Peta: GeoJSON 38 provinsi (CC BY 4.0, denyherianto), koordinat dibulatkan 3 desimal
# ---------------------------------------------------------------------------
GEO2BPS = {"Kepulauan Bangka Belitung": "KEP. BANGKA BELITUNG", "Kepulauan Riau": "KEP. RIAU",
           "Daerah Istimewa Yogyakarta": "DI YOGYAKARTA"}
geo = json.loads((ROOT / "data" / "geo" / "indonesia-38-provinces.geojson").read_text(encoding="utf-8"))
nama_ok = {p["id"] for p in prov}


def bulat(coords):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], 3), round(coords[1], 3)]
    out = [bulat(c) for c in coords]
    if out and isinstance(out[0], list) and out and isinstance(out[0][0], (int, float)):
        ded = [out[0]] + [c for i, c in enumerate(out[1:], 1) if c != out[i - 1]]
        return ded
    return out


fitur = []
for f in geo["features"]:
    nama = f["properties"]["PROVINSI"]
    key = GEO2BPS.get(nama, nama.upper())
    assert key in nama_ok, f"Nama peta tidak cocok: {nama}"
    fitur.append({"type": "Feature", "properties": {"name": key},
                  "geometry": {"type": f["geometry"]["type"], "coordinates": bulat(f["geometry"]["coordinates"])}})
assert len(fitur) == 38
peta = {"type": "FeatureCollection", "features": fitur}

# ---------------------------------------------------------------------------
# Metadata sumber
# ---------------------------------------------------------------------------
B = "https://www.bps.go.id/id/statistics-table/2/"
sumber = [
    {"nama": "Persentase Usia Muda (15-24 Tahun) Yang Sedang Tidak Sekolah, Bekerja Atau Mengikuti Pelatihan (NEET)",
     "url": B + "MTE4NiMy/persentase-usia-muda--15-24-tahun--yang-sedang-tidak-sekolah--bekerja-atau-mengikuti-pelatihan--persen-.html",
     "periode": "2019-2025", "tingkat": "38 provinsi", "diperbarui": "24 Feb 2026"},
    {"nama": "Tingkat Pengangguran Terbuka Menurut Provinsi", "url": B + "NTQzIzI=/tingkat-pengangguran-terbuka-menurut-provinsi.html",
     "periode": "Feb & Agu 2019-2026", "tingkat": "38 provinsi", "diperbarui": "6 Nov 2026"},
    {"nama": "Proporsi Lapangan Kerja Informal Menurut Provinsi", "url": B + "MjE1MyMy/proporsi-lapangan-kerja-informal-menurut-provinsi.html",
     "periode": "2019-2025", "tingkat": "38 provinsi", "diperbarui": "7 Jul 2026"},
    {"nama": "Rata-rata Upah/Gaji Bersih Sebulan Buruh/Karyawan/Pegawai Menurut Provinsi dan Jenis Pekerjaan Utama",
     "url": B + "NTgzIzI=/tabel.html", "periode": "2024-2026", "tingkat": "38 provinsi", "diperbarui": "15 Jul 2026"},
    {"nama": "Persentase Penduduk Miskin (P0) Menurut Provinsi dan Daerah",
     "url": B + "MTkyIzI=/persentase-penduduk-miskin--p0--menurut-provinsi-dan-daerah.html",
     "periode": "2019-2026", "tingkat": "38 provinsi", "diperbarui": "5 Agu 2026"},
    {"nama": "Jumlah Penduduk menurut Kabupaten/Kota dan Kelompok Umur",
     "url": B + "Mjc5MCMy/-jumlah-penduduk-menurut-kabupaten-kota-dan-kelompok-umur.html",
     "periode": "2026", "tingkat": "Provinsi dan kab/kota", "diperbarui": "28 Agu 2026"},
    {"nama": "Tingkat Pengangguran Terbuka Berdasarkan Kelompok Umur",
     "url": B + "MTE4MCMy/tingkat-pengangguran-terbuka-berdasarkan-kelompok-umur.html",
     "periode": "2019-2025", "tingkat": "Nasional", "diperbarui": "30 Jan 2026"},
    {"nama": "Tingkat Pengangguran Terbuka Berdasarkan Tingkat Pendidikan",
     "url": B + "MTE3OSMy/tingkat-pengangguran-terbuka-berdasarkan-tingkat-pendidikan.html",
     "periode": "2020-2025", "tingkat": "Nasional", "diperbarui": "30 Jan 2026"},
    {"nama": "Tingkat Pengangguran Terbuka menurut Jenis Kelamin dan Kabupaten/Kota",
     "url": B + "MjgyNCMy/tingkat-pengangguran-terbuka-menurut-jenis-kelamin-dan-kabupaten-kota.html",
     "periode": "2024-2025", "tingkat": "33 kab/kota Sumut", "diperbarui": "28 Agu 2026"},
    {"nama": "Peta batas 38 provinsi (GeoJSON, CC BY 4.0, Deny Herianto)",
     "url": "https://github.com/denyherianto/indonesia-geojson-topojson-maps-with-38-provinces",
     "periode": "-", "tingkat": "Batas provinsi", "diperbarui": "-"},
]

data = {
    "dibuat": "8 Desember 2026", "tahun": TAHUN, "provinsi": prov, "nasional": nasional, "sumut": sumut,
    "klaster_diag": diag.to_dict(orient="records"), "sumber": sumber, "peta": peta,
}
js = "window.RADAR_DATA = " + json.dumps(bersih(data), ensure_ascii=False, separators=(",", ":")) + ";\n"
(OUT / "data.js").write_text(js, encoding="utf-8")
print(f"data.js: {len(js) / 1024:.0f} KB, {len(prov)} provinsi, {len(sumut)} kab/kota Sumut")
