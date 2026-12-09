"""Tahap 3 - RADAR Pemuda: analisis paradoks, kuadran, indeks, clustering, simulator.

Masukan : data/processed/*.csv (hasil src/prepare_data.py)
Keluaran: data/processed/hasil_indeks_2025.csv, data/processed/perubahan_provinsi.csv,
          data/processed/diagnostik_klaster.csv, laporan/temuan_awal.md

Jalankan: python src/analyze.py
"""
from itertools import product
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import adjusted_rand_score, silhouette_score
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
P = ROOT / "data" / "processed"
LAP = ROOT / "laporan"
LAP.mkdir(exist_ok=True)

panel = pd.read_csv(P / "panel_provinsi.csv")
nas = pd.read_csv(P / "nasional.csv")
pdd = pd.read_csv(P / "penduduk_muda_2026.csv")

TAHUN = 2025          # tahun terakhir dengan NEET, informal, dan upah lengkap
VAR = ["neet_pct", "tpt_agu_pct", "informal_pct", "upah_agu_rp"]
ARAH = {"neet_pct": 1, "tpt_agu_pct": 1, "informal_pct": 1, "upah_agu_rp": -1}  # -1: makin tinggi makin TIDAK rentan

d = panel[panel.tahun == TAHUN].merge(pdd[["provinsi", "pdd_15_24"]], on="provinsi").reset_index(drop=True)
assert len(d) == 38 and d[VAR].notna().all().all()

# ---------------------------------------------------------------------------
# 1. Perubahan 2024 -> 2025 per provinsi (dan TPT 2025 -> 2026)
# ---------------------------------------------------------------------------
w = panel.pivot(index="provinsi", columns="tahun", values=["neet_pct", "tpt_agu_pct", "informal_pct"])
ubah = pd.DataFrame({
    "provinsi": w.index,
    "d_tpt_24_25": w[("tpt_agu_pct", 2025)] - w[("tpt_agu_pct", 2024)],
    "d_neet_24_25": w[("neet_pct", 2025)] - w[("neet_pct", 2024)],
    "d_informal_24_25": w[("informal_pct", 2025)] - w[("informal_pct", 2024)],
    "d_tpt_25_26": w[("tpt_agu_pct", 2026)] - w[("tpt_agu_pct", 2025)],
}).reset_index(drop=True).round(2)
ubah["paradoks_24_25"] = (ubah.d_tpt_24_25 < 0) & ((ubah.d_neet_24_25 > 0) | (ubah.d_informal_24_25 > 0))
ubah.to_csv(P / "perubahan_provinsi.csv", index=False)

# ---------------------------------------------------------------------------
# 2. Kuadran TPT x NEET (median 38 provinsi)
# ---------------------------------------------------------------------------
med_tpt, med_neet = d.tpt_agu_pct.median(), d.neet_pct.median()


def kuadran(r):
    if r.tpt_agu_pct <= med_tpt and r.neet_pct > med_neet:
        return "Pengangguran tersembunyi"
    if r.tpt_agu_pct > med_tpt and r.neet_pct > med_neet:
        return "Rentan ganda"
    if r.tpt_agu_pct > med_tpt and r.neet_pct <= med_neet:
        return "Pengangguran terbuka"
    return "Relatif aman"


d["kuadran"] = d.apply(kuadran, axis=1)

# ---------------------------------------------------------------------------
# 3. Indeks Kerentanan Pemuda (IKP): min-max 0-100, bobot sama
# ---------------------------------------------------------------------------
def minmax(s, arah):
    z = (s - s.min()) / (s.max() - s.min())
    return z if arah == 1 else 1 - z


norm = pd.DataFrame({v: minmax(d[v], ARAH[v]) for v in VAR})


def ikp(bobot):
    b = np.array([bobot[v] for v in VAR], dtype=float)
    return (norm[VAR].to_numpy() @ b) / b.sum() * 100


d["ikp"] = ikp({v: 1 for v in VAR}).round(1)
d["peringkat_ikp"] = d.ikp.rank(ascending=False, method="min").astype(int)

# Uji sensitivitas: setiap variabel diberi bobot 2x, lalu bandingkan peringkat (Spearman)
sens = []
for v in VAR:
    alt = ikp({k: (2 if k == v else 1) for k in VAR})
    rho = pd.Series(alt).rank().corr(d.ikp.rank())
    top10_sama = len(set(d.provinsi[np.argsort(-alt)[:10]]) & set(d.nlargest(10, "ikp").provinsi))
    sens.append({"bobot_ganda": v, "spearman_vs_dasar": round(rho, 3), "top10_sama": top10_sama})
sens = pd.DataFrame(sens)

# ---------------------------------------------------------------------------
# 4. K-Means pada 4 variabel terstandardisasi
# ---------------------------------------------------------------------------
X = StandardScaler().fit_transform(d[VAR])
diag = []
for k in range(2, 7):
    km = KMeans(n_clusters=k, n_init=50, random_state=42).fit(X)
    stab_k = [adjusted_rand_score(km.labels_, KMeans(n_clusters=k, n_init=50, random_state=s).fit(X).labels_)
              for s in range(20)]
    diag.append({"k": k, "inersia": round(km.inertia_, 2), "silhouette": round(silhouette_score(X, km.labels_), 3),
                 "ukuran_terkecil": int(np.bincount(km.labels_).min()), "stabilitas_ari_min": round(min(stab_k), 3)})
diag = pd.DataFrame(diag)
diag.to_csv(P / "diagnostik_klaster.csv", index=False)

# Aturan memilih k (ditulis terbuka di dashboard):
#   k 3-5 (k=2 terlalu kasar untuk rekomendasi), tiap klaster minimal 2 provinsi,
#   stabil di 20 random seed (ARI minimum >= 0,9), lalu silhouette tertinggi.
lolos = diag[diag.k.between(3, 5) & (diag.ukuran_terkecil >= 2) & (diag.stabilitas_ari_min >= 0.9)]
K = int(lolos.sort_values("silhouette", ascending=False).k.iloc[0])
km = KMeans(n_clusters=K, n_init=50, random_state=42).fit(X)
d["klaster_raw"] = km.labels_
stab = [adjusted_rand_score(km.labels_, KMeans(n_clusters=K, n_init=50, random_state=s).fit(X).labels_) for s in range(20)]

# Urutkan nomor klaster dari IKP rata-rata tertinggi (1 = paling rentan)
urut = d.groupby("klaster_raw").ikp.mean().sort_values(ascending=False).index
d["klaster"] = d.klaster_raw.map({c: i + 1 for i, c in enumerate(urut)})
d = d.drop(columns="klaster_raw")

# Nama klaster dari profilnya (aturan, bukan diketik per provinsi)
pr = d.groupby("klaster")[VAR].mean()
nama = {}
nama[pr.informal_pct.idxmax()] = "Informal ekstrem"
nama[pr.drop(index=list(nama)).informal_pct.idxmin()] = "Perkotaan formal"
sisa = pr.drop(index=list(nama))
nama[sisa.neet_pct.idxmax()] = "Rentan ganda"
for c in pr.index:
    nama.setdefault(c, "Menengah")
d["nama_klaster"] = d.klaster.map(nama)
profil = d.groupby(["klaster", "nama_klaster"]).agg(
    n=("provinsi", "size"), ikp=("ikp", "mean"), neet=("neet_pct", "mean"), tpt=("tpt_agu_pct", "mean"),
    informal=("informal_pct", "mean"), upah_juta=("upah_agu_rp", lambda s: s.mean() / 1e6),
    miskin=("miskin_mar_pct", "mean"),
    anggota=("nama_tampil", lambda s: ", ".join(sorted(s)))).round(2)

# ---------------------------------------------------------------------------
# 5. Simulator: pemuda NEET (perkiraan) dan potensi jika NEET turun ke median
# ---------------------------------------------------------------------------
d["neet_jiwa_perkiraan"] = (d.neet_pct / 100 * d.pdd_15_24).round(0)
d["potensi_jika_ke_median"] = (np.clip(d.neet_pct - med_neet, 0, None) / 100 * d.pdd_15_24).round(0)

kolom = ["provinsi", "nama_tampil", "wilayah", "neet_pct", "tpt_agu_pct", "informal_pct", "upah_agu_rp",
         "miskin_mar_pct", "pdd_15_24",
         "kuadran", "ikp", "peringkat_ikp", "klaster", "nama_klaster", "neet_jiwa_perkiraan", "potensi_jika_ke_median"]
hasil = d[kolom].sort_values("peringkat_ikp")
hasil.to_csv(P / f"hasil_indeks_{TAHUN}.csv", index=False)

# ---------------------------------------------------------------------------
# 6. Laporan temuan awal (semua angka dihitung dari data)
# ---------------------------------------------------------------------------
n25 = nas.set_index("tahun")
para = ubah[ubah.paradoks_24_25].merge(panel[["provinsi", "nama_tampil"]].drop_duplicates(), on="provinsi")
sembunyi = d[d.kuadran == "Pengangguran tersembunyi"].sort_values("neet_pct", ascending=False)
L = []
L.append(f"# Temuan awal RADAR Pemuda (data {TAHUN}, dihitung otomatis)\n")
L.append("## 1. Paradoks nasional")
L.append(f"- TPT Agustus: {n25.loc[2024,'tpt_agu_pct']}% (2024) -> {n25.loc[2025,'tpt_agu_pct']}% (2025) -> {n25.loc[2026,'tpt_agu_pct']}% (2026).")
L.append(f"- NEET: {n25.loc[2024,'neet_pct']}% (2024) -> {n25.loc[2025,'neet_pct']}% (2025). Informal: {n25.loc[2024,'informal_pct']}% -> {n25.loc[2025,'informal_pct']}%.")
L.append("- Dari rilis BPS 5 Nov 2026: TPT 15-24 tahun naik 16,89% -> 17,50%, informal 57,80% -> 57,93% (Agustus 2025 -> 2026).\n")
L.append("## 2. Provinsi dengan TPT turun tetapi NEET atau informal naik (2024 -> 2025)")
L.append(f"{len(para)} provinsi: " + ", ".join(f"{r.nama_tampil} (TPT {r.d_tpt_24_25:+.2f}, NEET {r.d_neet_24_25:+.2f}, informal {r.d_informal_24_25:+.2f})" for r in para.itertuples()) + "\n")
L.append(f"## 3. Kuadran TPT x NEET {TAHUN} (median TPT {med_tpt:.2f}%, median NEET {med_neet:.2f}%)")
for kq, g in d.groupby("kuadran"):
    L.append(f"- {kq} ({len(g)}): " + ", ".join(g.sort_values('neet_pct', ascending=False).nama_tampil))
L.append(f"\nPemuda NEET (perkiraan) di provinsi 'pengangguran tersembunyi': {sembunyi.neet_jiwa_perkiraan.sum():,.0f} jiwa.\n")
L.append("## 4. Indeks Kerentanan Pemuda (0-100, bobot sama)")
L.append("10 teratas: " + ", ".join(f"{r.nama_tampil} {r.ikp}" for r in hasil.head(10).itertuples()))
L.append("10 terbawah: " + ", ".join(f"{r.nama_tampil} {r.ikp}" for r in hasil.tail(10).itertuples()))
L.append("\nUji sensitivitas (satu variabel diberi bobot 2x):\n" + sens.to_string(index=False) + "\n")
L.append(f"## 5. Klaster K-Means (k = {K})")
L.append(diag.to_string(index=False))
L.append(f"\nStabilitas 20 random seed (Adjusted Rand Index): rata-rata {np.mean(stab):.3f}, minimum {np.min(stab):.3f}\n")
L.append(profil.to_string())
L.append("\n## 6. Simulator")
L.append(f"- Total pemuda NEET 38 provinsi (perkiraan, NEET {TAHUN} x penduduk 15-24 tahun 2026): {d.neet_jiwa_perkiraan.sum():,.0f} jiwa.")
L.append(f"- Jika NEET setiap provinsi di atas median turun ke median ({med_neet:.2f}%): {d.potensi_jika_ke_median.sum():,.0f} pemuda berpotensi produktif.")
top = d.nlargest(5, "potensi_jika_ke_median")
L.append("- Kontributor terbesar: " + ", ".join(f"{r.nama_tampil} {r.potensi_jika_ke_median:,.0f}" for r in top.itertuples()))
sumut = d[d.provinsi == "SUMATERA UTARA"].iloc[0]
L.append(f"\n## 7. Sumatera Utara\n- NEET {sumut.neet_pct}%, TPT {sumut.tpt_agu_pct}%, informal {sumut.informal_pct}%, IKP {sumut.ikp} (peringkat {sumut.peringkat_ikp} dari 38), kuadran: {sumut.kuadran}, klaster {sumut.klaster} ({sumut.nama_klaster}).")
L.append(f"- Pemuda NEET (perkiraan): {sumut.neet_jiwa_perkiraan:,.0f} jiwa.")
(LAP / "temuan_awal.md").write_text("\n".join(L), encoding="utf-8")
print("\n".join(L))

# ---------------------------------------------------------------------------
# 7. Konteks tambahan: kemiskinan, pendidikan, kabupaten/kota Sumut
# ---------------------------------------------------------------------------
didik = pd.read_csv(P / "nasional_pendidikan.csv")
kk = pd.read_csv(P / "sumut_kabkota.csv")
L2 = ["\n## 8. Kemiskinan sebagai konteks (Maret 2025, korelasi Spearman antar 38 provinsi)"]
for v in ["neet_pct", "tpt_agu_pct", "informal_pct", "ikp"]:
    L2.append(f"- {v} vs kemiskinan: rho = {d[v].corr(d.miskin_mar_pct, method='spearman'):.2f}")
L2.append("\n## 9. TPT per jenjang pendidikan (nasional, Agustus)")
pv = didik.pivot(index="pendidikan", columns="tahun", values="tpt_pct")
L2.append(pv.to_string())
L2.append(f"- Universitas: {pv.loc['Universitas', 2022]} (2022) -> {pv.loc['Universitas', 2025]} (2025); "
          f"SMK: {pv.loc['SMK', 2022]} -> {pv.loc['SMK', 2025]}.")
k25 = kk[kk.tahun == 2025].sort_values("tpt_pct", ascending=False)
L2.append("\n## 10. Kabupaten/kota Sumatera Utara (TPT Agustus 2025)")
L2.append("- 5 tertinggi: " + ", ".join(f"{r.kabkota} {r.tpt_pct}" for r in k25.head(5).itertuples()))
L2.append("- 5 terendah: " + ", ".join(f"{r.kabkota} {r.tpt_pct}" for r in k25.tail(5).itertuples()))
kota = k25.groupby("jenis").apply(lambda g: np.average(g.tpt_pct, weights=g.pdd_15_24), include_groups=False)
L2.append(f"- Rata-rata TPT tertimbang penduduk muda: Kota {kota['Kota']:.2f}% vs Kabupaten {kota['Kabupaten']:.2f}%")
toba = ["Toba Samosir / Toba", "Samosir", "Humbang Hasundutan", "Tapanuli Utara", "Simalungun", "Karo", "Dairi"]
kt = k25[k25.kabkota.isin(toba)]
L2.append("- Kawasan Danau Toba: " + ", ".join(f"{r.kabkota} {r.tpt_pct}" for r in kt.itertuples()))
with open(LAP / "temuan_awal.md", "a", encoding="utf-8") as f:
    f.write("\n".join(L2) + "\n")
print("\n".join(L2))
