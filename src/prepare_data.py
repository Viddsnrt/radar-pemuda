"""Tahap 2 - RADAR Pemuda: membersihkan dan menggabungkan data mentah BPS.

Masukan : data/raw/raw_*.txt (diambil dari tabel statistik BPS, satu baris per tahun)
Keluaran: data/processed/*.csv

Jalankan dari folder proyek:  python src/prepare_data.py
"""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"
OUT.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# 1. Daftar baku 38 provinsi (ejaan tabel dinamis BPS) + nama tampilan + wilayah
# ---------------------------------------------------------------------------
MASTER = [
    ("ACEH", "Aceh", "Sumatera"), ("SUMATERA UTARA", "Sumatera Utara", "Sumatera"),
    ("SUMATERA BARAT", "Sumatera Barat", "Sumatera"), ("RIAU", "Riau", "Sumatera"),
    ("JAMBI", "Jambi", "Sumatera"), ("SUMATERA SELATAN", "Sumatera Selatan", "Sumatera"),
    ("BENGKULU", "Bengkulu", "Sumatera"), ("LAMPUNG", "Lampung", "Sumatera"),
    ("KEP. BANGKA BELITUNG", "Kep. Bangka Belitung", "Sumatera"), ("KEP. RIAU", "Kep. Riau", "Sumatera"),
    ("DKI JAKARTA", "DKI Jakarta", "Jawa"), ("JAWA BARAT", "Jawa Barat", "Jawa"),
    ("JAWA TENGAH", "Jawa Tengah", "Jawa"), ("DI YOGYAKARTA", "DI Yogyakarta", "Jawa"),
    ("JAWA TIMUR", "Jawa Timur", "Jawa"), ("BANTEN", "Banten", "Jawa"),
    ("BALI", "Bali", "Bali-Nusa Tenggara"), ("NUSA TENGGARA BARAT", "Nusa Tenggara Barat", "Bali-Nusa Tenggara"),
    ("NUSA TENGGARA TIMUR", "Nusa Tenggara Timur", "Bali-Nusa Tenggara"),
    ("KALIMANTAN BARAT", "Kalimantan Barat", "Kalimantan"), ("KALIMANTAN TENGAH", "Kalimantan Tengah", "Kalimantan"),
    ("KALIMANTAN SELATAN", "Kalimantan Selatan", "Kalimantan"), ("KALIMANTAN TIMUR", "Kalimantan Timur", "Kalimantan"),
    ("KALIMANTAN UTARA", "Kalimantan Utara", "Kalimantan"),
    ("SULAWESI UTARA", "Sulawesi Utara", "Sulawesi"), ("SULAWESI TENGAH", "Sulawesi Tengah", "Sulawesi"),
    ("SULAWESI SELATAN", "Sulawesi Selatan", "Sulawesi"), ("SULAWESI TENGGARA", "Sulawesi Tenggara", "Sulawesi"),
    ("GORONTALO", "Gorontalo", "Sulawesi"), ("SULAWESI BARAT", "Sulawesi Barat", "Sulawesi"),
    ("MALUKU", "Maluku", "Maluku"), ("MALUKU UTARA", "Maluku Utara", "Maluku"),
    ("PAPUA BARAT", "Papua Barat", "Papua"), ("PAPUA BARAT DAYA", "Papua Barat Daya", "Papua"),
    ("PAPUA", "Papua", "Papua"), ("PAPUA SELATAN", "Papua Selatan", "Papua"),
    ("PAPUA TENGAH", "Papua Tengah", "Papua"), ("PAPUA PEGUNUNGAN", "Papua Pegunungan", "Papua"),
]
PEMEKARAN = {"PAPUA BARAT DAYA", "PAPUA SELATAN", "PAPUA TENGAH", "PAPUA PEGUNUNGAN"}
BAKU = {m[0] for m in MASTER}

# Ejaan lain yang muncul di tabel BPS -> ejaan baku
ALIAS = {
    "KEPULAUAN RIAU": "KEP. RIAU",
    "KEPULAUAN BANGKA BELITUNG": "KEP. BANGKA BELITUNG",
    "D I YOGYAKARTA": "DI YOGYAKARTA",
    "DAERAH ISTIMEWA YOGYAKARTA": "DI YOGYAKARTA",
}
NASIONAL = {"INDONESIA", "RATA-RATA"}


def baku(nama: str) -> str:
    n = " ".join(nama.strip().upper().split())
    return ALIAS.get(n, n)


def angka(s: str) -> float:
    """'5.695.929' -> 5695929 ; '24,52' -> 24.52 ; '-' -> NaN"""
    s = s.strip()
    if s in {"-", "", "..."}:
        return np.nan
    return float(s.replace(".", "").replace(",", "."))


def baca_raw(nama_file: str) -> list[tuple[str, list[list[str]]]]:
    """Kembalikan [(label_baris, [[nama, nilai1, nilai2, ...], ...]), ...]"""
    hasil = []
    for baris in (RAW / nama_file).read_text(encoding="utf-8").splitlines():
        if not baris.strip() or baris.startswith("#"):
            continue
        label, isi = baris.split("\t", 1)
        hasil.append((label, [sel.split("|") for sel in isi.split(";")]))
    return hasil


def ke_panjang(nama_file: str, kolom: list[str]) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Ubah raw per-tahun menjadi tabel panjang provinsi x tahun (+ baris nasional terpisah)."""
    prov, nas = [], []
    for label, rows in baca_raw(nama_file):
        tahun = int(label)
        for r in rows:
            nama = baku(r[0])
            nilai = [angka(v) for v in r[1:1 + len(kolom)]]
            rec = {"tahun": tahun, **dict(zip(kolom, nilai))}
            if nama in NASIONAL:
                nas.append(rec)
            elif nama in BAKU:
                prov.append({"provinsi": nama, **rec})
            else:
                raise ValueError(f"Nama provinsi tidak dikenal di {nama_file}: {r[0]!r}")
    return pd.DataFrame(prov), pd.DataFrame(nas)


# ---------------------------------------------------------------------------
# 2. Baca setiap tabel
# ---------------------------------------------------------------------------
neet, neet_nas = ke_panjang("raw_01_neet.txt", ["neet_pct"])
tpt, tpt_nas = ke_panjang("raw_02_tpt_provinsi.txt", ["tpt_feb_pct", "tpt_agu_pct"])
inf, inf_nas = ke_panjang("raw_03_informal.txt", ["informal_pct"])
upah, upah_nas = ke_panjang("raw_04_upah.txt", ["upah_feb_rp", "upah_agu_rp"])
miskin, miskin_nas = ke_panjang("raw_07_kemiskinan.txt", ["miskin_mar_pct", "miskin_sep_pct"])

# ---------------------------------------------------------------------------
# 3. Panel provinsi x tahun (2019-2026)
# ---------------------------------------------------------------------------
master = pd.DataFrame(MASTER, columns=["provinsi", "nama_tampil", "wilayah"])
master["pemekaran_papua_2022"] = master["provinsi"].isin(PEMEKARAN).astype(int)
kerangka = master[["provinsi"]].merge(pd.DataFrame({"tahun": range(2019, 2027)}), how="cross")

panel = kerangka
for df in (neet, tpt, inf, upah, miskin):
    panel = panel.merge(df, on=["provinsi", "tahun"], how="left")
panel = panel.merge(master, on="provinsi", how="left")
panel = panel[["provinsi", "nama_tampil", "wilayah", "tahun", "neet_pct", "tpt_feb_pct", "tpt_agu_pct",
               "informal_pct", "upah_feb_rp", "upah_agu_rp", "miskin_mar_pct", "miskin_sep_pct",
               "pemekaran_papua_2022"]]

nasional = pd.DataFrame({"tahun": range(2019, 2027)})
for df in (neet_nas, tpt_nas, inf_nas, upah_nas, miskin_nas):
    nasional = nasional.merge(df, on="tahun", how="left")

# ---------------------------------------------------------------------------
# 4. Penduduk muda 2026 (provinsi) dan kabupaten/kota Sumatera Utara
# ---------------------------------------------------------------------------
pdd_prov, pdd_sumut = [], []
for label, rows in baca_raw("raw_05_penduduk_2026.txt"):
    for r in rows:
        total, p1519, p2024 = (angka(v) for v in r[1:4])
        rec = {"total_2026": total, "pdd_15_19": p1519, "pdd_20_24": p2024, "pdd_15_24": p1519 + p2024}
        if label == "PROVINSI":
            nama = baku(r[0])
            if nama in NASIONAL:
                continue
            pdd_prov.append({"provinsi": nama, **rec})
        else:
            pdd_sumut.append({"kabkota": r[0].strip(), **rec})
pdd_prov = pd.DataFrame(pdd_prov)
pdd_sumut = pd.DataFrame(pdd_sumut)
pdd_sumut["jenis"] = np.where(pdd_sumut["kabkota"].str.startswith("Kota "), "Kota", "Kabupaten")

# TPT kabupaten/kota Sumut (2024-2025) -> format panjang, digabung dengan penduduk muda
tpt_kk = []
for label, rows in baca_raw("raw_08_tpt_kabkota_sumut.txt"):
    for r in rows[1:]:                      # baris pertama = provinsi Sumatera Utara
        tpt_kk.append({"kabkota": r[0].strip(), "tahun": int(label), "tpt_laki_pct": angka(r[1]),
                       "tpt_perempuan_pct": angka(r[2]), "tpt_pct": angka(r[3])})
    assert baku(rows[0][0]) == "SUMATERA UTARA"
tpt_kk = pd.DataFrame(tpt_kk)
sumut_kk = tpt_kk.merge(pdd_sumut, on="kabkota", how="left", validate="many_to_one")
assert sumut_kk["total_2026"].notna().all(), "Nama kab/kota TPT dan penduduk tidak cocok"

# ---------------------------------------------------------------------------
# 4b. TPT per jenjang pendidikan (nasional)
# ---------------------------------------------------------------------------
JENJANG = {"Tidak/Belum Pernah Sekolah/Belum Tamat & Tamat SD": "SD ke bawah", "SMP": "SMP",
           "SMA umum": "SMA umum", "SMA Kejuruan": "SMK", "Diploma I/II/III": "Diploma I/II/III",
           "Universitas": "Universitas"}
didik = []
for label, rows in baca_raw("raw_09_tpt_pendidikan_nasional.txt"):
    for r in rows:
        didik.append({"tahun": int(label), "pendidikan": JENJANG[r[0].strip()], "tpt_pct": angka(r[1])})
didik = pd.DataFrame(didik).dropna()

# ---------------------------------------------------------------------------
# 5. TPT per kelompok umur (nasional)
# ---------------------------------------------------------------------------
umur = []
for label, rows in baca_raw("raw_06_tpt_umur_nasional.txt"):
    for r in rows:
        umur.append({"tahun": int(label), "kelompok_umur": r[0].replace("60 keatas", "60+").replace("Rata-Rata", "Semua umur"),
                     "tpt_pct": angka(r[1])})
umur = pd.DataFrame(umur)

# ---------------------------------------------------------------------------
# 6. Validasi
# ---------------------------------------------------------------------------
cek = []
assert len(master) == 38
assert set(pdd_prov["provinsi"]) == BAKU, "Penduduk: nama provinsi tidak lengkap"
assert len(pdd_sumut) == 33, f"Sumut harus 33 kab/kota, dapat {len(pdd_sumut)}"
for kol in ["neet_pct", "tpt_feb_pct", "tpt_agu_pct", "informal_pct"]:
    v = panel[kol].dropna()
    assert v.between(0, 100).all(), f"{kol} di luar 0-100"
for th in (2024, 2025):
    n = panel.loc[panel.tahun == th, "neet_pct"].notna().sum()
    cek.append(f"NEET {th}: {n}/38 provinsi terisi")
    assert n == 38
n = panel.loc[panel.tahun == 2026, "tpt_agu_pct"].notna().sum()
cek.append(f"TPT Agustus 2026: {n}/38 provinsi terisi")
assert n == 38
# Cek silang angka yang sudah dikutip di bahan diskusi
assert nasional.loc[nasional.tahun == 2025, "neet_pct"].item() == 19.44
assert nasional.loc[nasional.tahun == 2026, "tpt_agu_pct"].item() == 4.75
assert nasional.loc[nasional.tahun == 2025, "informal_pct"].item() == 57.80
assert pdd_sumut["total_2026"].sum() == pdd_prov.loc[pdd_prov.provinsi == "SUMATERA UTARA", "total_2026"].item()
cek.append("Total penduduk 33 kab/kota Sumut = total provinsi Sumut")
assert panel.loc[(panel.tahun == 2026) & (panel.provinsi == "ACEH"), "miskin_mar_pct"].item() == 12.34
assert panel.loc[panel.tahun == 2025, "miskin_mar_pct"].notna().sum() == 38
cek.append("Kemiskinan Maret 2025: 38/38 provinsi terisi")
assert sumut_kk.groupby("tahun").size().eq(33).all()
cek.append("TPT kab/kota Sumut 2024 dan 2025: 33 kab/kota per tahun")
assert didik.loc[(didik.tahun == 2025) & (didik.pendidikan == "SMK"), "tpt_pct"].item() == 8.63
cek.append(f"TPT per pendidikan: {didik.tahun.nunique()} tahun ({didik.tahun.min()}-{didik.tahun.max()})")

# ---------------------------------------------------------------------------
# 7. Simpan
# ---------------------------------------------------------------------------
master.to_csv(OUT / "master_provinsi.csv", index=False)
panel.to_csv(OUT / "panel_provinsi.csv", index=False)
nasional.to_csv(OUT / "nasional.csv", index=False)
umur.to_csv(OUT / "nasional_umur.csv", index=False)
pdd_prov.to_csv(OUT / "penduduk_muda_2026.csv", index=False)
sumut_kk.to_csv(OUT / "sumut_kabkota.csv", index=False)
didik.to_csv(OUT / "nasional_pendidikan.csv", index=False)

print("Validasi lolos:")
for c in cek:
    print("  -", c)
print(f"panel_provinsi.csv : {panel.shape[0]} baris x {panel.shape[1]} kolom")
print(panel.groupby("tahun")[["neet_pct", "tpt_agu_pct", "informal_pct", "upah_agu_rp"]].count().to_string())
