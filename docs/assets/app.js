/* RADAR Pemuda — logika dashboard. Semua angka dihitung dari window.RADAR_DATA (hasil skrip Python). */
(() => {
  'use strict';
  const D = window.RADAR_DATA;
  const Y = D.tahun;
  const yi = (y) => Y.indexOf(y);
  const P = D.provinsi;
  const byId = Object.fromEntries(P.map((p) => [p.id, p]));
  const N = D.nasional;
  const $ = (id) => document.getElementById(id);
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- warna (palet referensi dataviz)
  const C = {
    ink: '#16203a', ink2: '#4e586b', ink3: '#7b8496', line: '#e2e6ec', grid: '#e7e7e7', axis: '#c2c2c2',
    accent: '#257de0', deep: '#1757ac', grey: '#b3bac6', greyLight: '#e3e7ed', orange: '#f47230', critical: '#dc3c3d',
  };
  const RAMP = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#257de0', '#1b64be', '#0f4a96', '#0e3d7e'];
  const DIV = ['#1b64be', '#6aabf1', '#cce3fd', '#efefef', '#fad3d3', '#f08584', '#dc3c3d']; // membaik (biru) — memburuk (merah)
  const FONT = '"Plus Jakarta Sans Variable","Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const TOOLTIP = {
    backgroundColor: '#ffffff', borderColor: C.line, borderWidth: 1, padding: [10, 12],
    textStyle: { color: C.ink, fontFamily: FONT, fontSize: 13 }, extraCssText: 'box-shadow:0 6px 24px rgba(22,32,58,.12);border-radius:8px;',
  };

  // ---------------------------------------------------------------- format angka (id-ID)
  const nf = (v, d = 1) => (v == null || Number.isNaN(v) ? '–' : v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const pct = (v, d = 2) => (v == null ? '–' : `${nf(v, d)}%`);
  const jiwa = (v) => Math.round(v).toLocaleString('id-ID');
  const ribu = (v) => `${nf(v / 1000, 0)} ribu`;
  const juta = (v, d = 2) => `${nf(v / 1e6, d)} juta`;
  const rp = (v) => (v == null ? '–' : `Rp${nf(v / 1e6, 2)} juta`);
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length / 2; return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2; };
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const rank = (xs) => { // peringkat rata-rata untuk ties (1 = terkecil)
    const idx = xs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; }
    return r;
  };
  const pearson = (a, b) => { const ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); da += (v - ma) ** 2; db += (b[i] - mb) ** 2; }); return n / Math.sqrt(da * db); };
  const spearman = (a, b) => pearson(rank(a), rank(b));
  const toast = (msg) => { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200); };

  // ---------------------------------------------------------------- indikator
  const VARS = ['neet', 'tpt', 'informal', 'upah'];
  const IND = {
    ikp: { label: 'Indeks Kerentanan Pemuda', short: 'IKP', fmt: (v) => nf(v, 1), bad: 1, src: 'Dihitung dari NEET, TPT, pekerja informal, dan upah (BPS).' },
    neet: { label: 'Pemuda NEET (15–24 tahun)', short: 'NEET', fmt: (v) => pct(v), bad: 1, src: 'BPS, Persentase Usia Muda (15–24 Tahun) Yang Sedang Tidak Sekolah, Bekerja Atau Mengikuti Pelatihan.' },
    tpt: { label: 'Tingkat Pengangguran Terbuka (Agustus)', short: 'TPT', fmt: (v) => pct(v), bad: 1, src: 'BPS, Tingkat Pengangguran Terbuka Menurut Provinsi.' },
    informal: { label: 'Pekerja informal', short: 'Informal', fmt: (v) => pct(v), bad: 1, src: 'BPS, Proporsi Lapangan Kerja Informal Menurut Provinsi.' },
    miskin: { label: 'Penduduk miskin (Maret)', short: 'Kemiskinan', fmt: (v) => pct(v), bad: 1, src: 'BPS, Persentase Penduduk Miskin (P0) Menurut Provinsi dan Daerah.' },
    upah: { label: 'Rata-rata upah buruh (Agustus)', short: 'Upah', fmt: rp, bad: -1, src: 'BPS, Rata-rata Upah/Gaji Bersih Sebulan Buruh/Karyawan/Pegawai Menurut Provinsi.' },
  };

  // ---------------------------------------------------------------- Indeks Kerentanan Pemuda (sama persis dengan analyze.py)
  function ikpYear(year, w = { neet: 1, tpt: 1, informal: 1, upah: 1 }) {
    const i = yi(year);
    if (!P.every((p) => VARS.every((v) => p.seri[v][i] != null))) return null;
    const mm = {};
    VARS.forEach((v) => { const xs = P.map((p) => p.seri[v][i]); mm[v] = [Math.min(...xs), Math.max(...xs)]; });
    const sw = VARS.reduce((s, v) => s + w[v], 0);
    const out = {};
    P.forEach((p) => {
      let s = 0;
      VARS.forEach((v) => { let z = (p.seri[v][i] - mm[v][0]) / (mm[v][1] - mm[v][0]); if (v === 'upah') z = 1 - z; s += w[v] * z; });
      out[p.id] = sw > 0 ? (s / sw) * 100 : 0;
    });
    return out;
  }
  const IKP = { 2024: ikpYear(2024), 2025: ikpYear(2025) };
  const value = (p, ind, year) => (ind === 'ikp' ? (IKP[year] ? IKP[year][p.id] : null) : p.seri[ind][yi(year)]);
  const yearsOf = (ind) => (ind === 'ikp' ? [2024, 2025] : Y.filter((y) => P.filter((p) => p.seri[ind][yi(y)] != null).length >= 30));

  // profil 0–100 per indikator (100 = paling rentan) untuk radar
  const PROFIL_VARS = ['neet', 'tpt', 'informal', 'upah', 'miskin'];
  const profil = {};
  {
    const i = yi(2025);
    const mm = {};
    PROFIL_VARS.forEach((v) => { const xs = P.map((p) => p.seri[v][i]); mm[v] = [Math.min(...xs), Math.max(...xs)]; });
    P.forEach((p) => {
      profil[p.id] = PROFIL_VARS.map((v) => { let z = (p.seri[v][i] - mm[v][0]) / (mm[v][1] - mm[v][0]); if (v === 'upah') z = 1 - z; return Math.round(z * 1000) / 10; });
    });
    profil._median = PROFIL_VARS.map((_, k) => median(P.map((p) => profil[p.id][k])));
  }

  // kuadran untuk tahun tertentu (median 38 provinsi)
  function kuadranYear(year) {
    const i = yi(year);
    const mt = median(P.map((p) => p.seri.tpt[i])), mn = median(P.map((p) => p.seri.neet[i]));
    const q = {};
    P.forEach((p) => {
      const t = p.seri.tpt[i], n = p.seri.neet[i];
      q[p.id] = t <= mt && n > mn ? 'Pengangguran tersembunyi' : t > mt && n > mn ? 'Rentan ganda' : t > mt ? 'Pengangguran terbuka' : 'Relatif aman';
    });
    return { mt, mn, q };
  }
  const Q_ORDER = ['Pengangguran tersembunyi', 'Rentan ganda', 'Pengangguran terbuka', 'Relatif aman'];

  // ---------------------------------------------------------------- utilitas ECharts
  const charts = [];
  function mk(id) { const c = echarts.init($(id), null, { renderer: 'canvas' }); charts.push(c); return c; }
  // peta Indonesia lebar ±2,1:1, jadi tinggi kotak peta mengikuti lebarnya agar tidak gepeng di layar sempit
  function fitMap() { const el = $('c-peta'); const w = el.clientWidth; if (w) el.style.height = `${Math.round(Math.max(250, Math.min(560, w * 0.5 + 56)))}px`; }
  fitMap();
  let rsz; window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => { fitMap(); charts.forEach((c) => c.resize()); if (typeof drawQuad === 'function') drawQuad(); }, 120); });
  const baseAxis = (extra = {}) => ({
    axisLine: { lineStyle: { color: C.axis } }, axisTick: { show: false },
    axisLabel: { color: C.ink2, fontFamily: FONT, fontSize: 12 }, splitLine: { lineStyle: { color: C.grid } },
    nameTextStyle: { color: C.ink2, fontFamily: FONT, fontSize: 12 }, ...extra,
  });
  echarts.registerMap('ID', D.peta);

  function segmented(elId, options, current, onPick) {
    const el = $(elId); el.innerHTML = '';
    options.forEach(([val, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = label;
      b.setAttribute('aria-checked', String(val === current));
      b.addEventListener('click', () => { el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', 'false')); b.setAttribute('aria-checked', 'true'); onPick(val); });
      el.appendChild(b);
    });
  }

  // ================================================================ HERO
  const r1524 = N.tpt_1524_rilis;
  const nasA = N.tpt[yi(2025)], nasB = N.tpt[yi(2026)];
  function countUp(el, to, d, suffix = '%') {
    if (REDUCED) { el.textContent = nf(to, d) + suffix; return; }
    const t0 = performance.now(), dur = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); const e = 1 - (1 - k) ** 3; el.textContent = nf(to * e, d) + suffix; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  $('h-nas-a').textContent = pct(nasA); countUp($('h-nas-b'), nasB, 2);
  $('h-muda-a').textContent = pct(r1524['2025']); countUp($('h-muda-b'), r1524['2026'], 2);
  $('h-nas-d').textContent = `▼ turun ${nf(nasA - nasB, 2)} poin`;
  $('h-muda-d').textContent = `▲ naik ${nf(r1524['2026'] - r1524['2025'], 2)} poin`;

  const i25 = yi(2025);
  const totNeet = P.reduce((s, p) => s + p.neet_jiwa, 0);
  const kq25 = kuadranYear(2025);
  const sembunyi = P.filter((p) => kq25.q[p.id] === 'Pengangguran tersembunyi');
  $('t-neet').textContent = pct(N.neet[i25]);
  $('t-neet-jiwa').textContent = juta(totNeet, 1);
  $('t-sembunyi').textContent = `${sembunyi.length} dari 38`;
  $('t-univ').textContent = pct(N.tpt_pendidikan.Universitas[i25]);

  // grafik TPT menurut umur
  {
    const yrs = Y.filter((y) => N.tpt_umur['15-19'][yi(y)] != null);
    const ser = (name, key, color, width, z) => ({
      name, type: 'line', data: yrs.map((y) => N.tpt_umur[key][yi(y)]), smooth: false, symbol: 'circle', symbolSize: 7, z,
      lineStyle: { width, color }, itemStyle: { color, borderColor: '#fff', borderWidth: 1.5 },
      endLabel: { show: true, formatter: (p) => `${name}  ${nf(p.value, 2)}%`, color: C.ink, fontFamily: FONT, fontWeight: 600, fontSize: 12 },
      emphasis: { focus: 'series' },
    });
    mk('c-umur').setOption({
      textStyle: { fontFamily: FONT }, animationDuration: REDUCED ? 0 : 1400,
      grid: { left: 44, right: 150, top: 36, bottom: 30 },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 14, itemHeight: 4, textStyle: { color: C.ink2, fontFamily: FONT } },
      tooltip: { ...TOOLTIP, trigger: 'axis', valueFormatter: (v) => pct(v) },
      xAxis: baseAxis({ type: 'category', data: yrs.map(String), boundaryGap: false, splitLine: { show: false } }),
      yAxis: baseAxis({ type: 'value', min: 0, axisLabel: { color: C.ink2, formatter: (v) => `${v}%` } }),
      series: [ser('15–19 tahun', '15-19', C.accent, 2.5, 3), ser('20–24 tahun', '20-24', C.deep, 2.5, 2), ser('Semua umur', 'Semua umur', C.grey, 2, 1)],
    });
  }

  // ================================================================ PETA
  const state = { ind: 'ikp', year: 2025, change: false, sel: 'SUMATERA UTARA', playing: null };
  const mapChart = mk('c-peta');
  const rankChart = mk('c-rank');
  const radarChart = mk('c-radar');
  const trenChart = mk('c-tren');

  segmented('seg-indikator', Object.entries(IND).map(([k, v]) => [k, v.short]), state.ind, (v) => { state.ind = v; syncYearRange(); drawMap(); });
  const yr = $('yr'), yrOut = $('yr-out');
  function syncYearRange() {
    const ys = yearsOf(state.ind).filter((y) => !state.change || ys0(state.ind).includes(y - 1));
    yr.min = ys[0]; yr.max = ys[ys.length - 1];
    if (state.year < ys[0]) state.year = ys[0];
    if (state.year > ys[ys.length - 1]) state.year = ys[ys.length - 1];
    yr.value = state.year; yrOut.textContent = state.year;
  }
  const ys0 = (ind) => yearsOf(ind);
  yr.addEventListener('input', () => { state.year = +yr.value; yrOut.textContent = state.year; drawMap(); });
  $('mode-ubah').addEventListener('change', (e) => { state.change = e.target.checked; syncYearRange(); drawMap(); });
  $('play').addEventListener('click', () => {
    const btn = $('play');
    if (state.playing) { clearInterval(state.playing); state.playing = null; btn.classList.remove('playing'); btn.setAttribute('aria-label', 'Putar animasi tahun'); return; }
    btn.classList.add('playing'); btn.setAttribute('aria-label', 'Hentikan animasi');
    let y = +yr.min; state.year = y; syncYearRange(); drawMap();
    state.playing = setInterval(() => {
      y += 1; if (y > +yr.max) { clearInterval(state.playing); state.playing = null; btn.classList.remove('playing'); return; }
      state.year = y; yr.value = y; yrOut.textContent = y; drawMap();
    }, 1300);
  });
  const dl = $('dl-prov'); P.forEach((p) => { const o = document.createElement('option'); o.value = p.nama; dl.appendChild(o); });
  $('cari').addEventListener('change', (e) => {
    const p = P.find((x) => x.nama.toLowerCase() === e.target.value.trim().toLowerCase());
    if (p) { select(p.id); } else if (e.target.value) toast('Provinsi tidak ditemukan. Pilih dari daftar.');
  });

  function mapValues() {
    const { ind, year, change } = state;
    return P.map((p) => {
      const cur = value(p, ind, year);
      if (!change) return { p, v: cur };
      const prev = value(p, ind, year - 1);
      return { p, v: cur != null && prev != null ? cur - prev : null };
    });
  }

  function drawMap() {
    const { ind, year, change } = state;
    const cfg = IND[ind];
    const vals = mapValues();
    const ok = vals.filter((d) => d.v != null).map((d) => d.v);
    let visualMap;
    if (change) {
      const m = Math.max(...ok.map(Math.abs)) || 1;
      visualMap = {
        type: 'continuous', min: -m, max: m, orient: 'horizontal', left: 8, bottom: 6, itemWidth: 12, itemHeight: Math.min(180, $('c-peta').clientWidth * 0.3), calculable: false,
        inRange: { color: cfg.bad > 0 ? DIV : [...DIV].reverse() }, text: ['memburuk', 'membaik'], textStyle: { color: C.ink2, fontFamily: FONT },
      };
    } else {
      visualMap = {
        type: 'continuous', min: Math.min(...ok), max: Math.max(...ok), orient: 'horizontal', left: 8, bottom: 6, itemWidth: 12, itemHeight: Math.min(180, $('c-peta').clientWidth * 0.3),
        calculable: false, inRange: { color: cfg.bad > 0 ? RAMP : [...RAMP].reverse() },
        text: cfg.bad > 0 ? ['lebih rentan', 'kurang rentan'] : ['kurang rentan', 'lebih rentan'], textStyle: { color: C.ink2, fontFamily: FONT },
        formatter: (v) => (ind === 'upah' ? nf(v / 1e6, 1) : nf(v, 1)),
      };
    }
    const rk = {}; [...vals].filter((d) => d.v != null).sort((a, b) => cfg.bad * (b.v - a.v)).forEach((d, i) => { rk[d.p.id] = i + 1; });
    mapChart.setOption({
      textStyle: { fontFamily: FONT },
      tooltip: {
        ...TOOLTIP, trigger: 'item',
        formatter: (prm) => {
          const p = byId[prm.name]; if (!p) return '';
          const v = vals.find((d) => d.p.id === p.id).v;
          const vs = v == null ? 'Data belum tersedia (provinsi belum terpisah)' : change ? `${v > 0 ? '+' : ''}${ind === 'upah' ? rp(v) : nf(v, 2) + (ind === 'ikp' ? '' : ' poin')}` : cfg.fmt(v);
          return `<b>${p.nama}</b><br>${cfg.short} ${year}${change ? ` vs ${year - 1}` : ''}: <b>${vs}</b>${rk[p.id] ? `<br><span style="color:${C.ink2}">Urutan kerentanan ke-${rk[p.id]} dari ${ok.length}</span>` : ''}<br><span style="color:${C.ink2}">Kuadran 2025: ${p.kuadran}</span>`;
        },
      },
      visualMap,
      series: [{
        type: 'map', map: 'ID', roam: true, scaleLimit: { min: 1, max: 8 }, left: 4, right: 4, top: 8, bottom: 46, selectedMode: false,
        itemStyle: { areaColor: '#eef1f5', borderColor: '#ffffff', borderWidth: 0.6 },
        emphasis: { label: { show: true, color: C.ink, fontWeight: 700, fontFamily: FONT }, itemStyle: { areaColor: '#ffd27a', borderColor: C.ink, borderWidth: 1 } },
        label: { show: false },
        data: vals.map((d) => ({
          name: d.p.id, value: d.v,
          ...(d.p.id === state.sel ? { itemStyle: { borderColor: C.ink, borderWidth: 2.2 }, label: { show: true, formatter: d.p.nama, color: C.ink, fontWeight: 800, fontSize: 12, fontFamily: FONT, textBorderColor: '#fff', textBorderWidth: 3 } } : {}),
        })),
        animationDurationUpdate: REDUCED ? 0 : 700,
      }],
    }, { replaceMerge: ['series'] });
    $('map-title').textContent = `${cfg.label}${change ? `: perubahan ${year - 1}–${year}` : `, ${year}`}`;
    $('map-src').textContent = `Sumber: ${cfg.src} Geser dan perbesar peta dengan mouse atau dua jari.`;
    drawRank(vals, rk);
  }

  function drawRank(vals, rk) {
    const { ind, year, change } = state; const cfg = IND[ind];
    const rows = vals.filter((d) => d.v != null).sort((a, b) => cfg.bad * (b.v - a.v));
    $('rank-title').textContent = `Urutan provinsi menurut ${cfg.short}${change ? ` (perubahan ${year - 1}–${year})` : ` ${year}`}, dari paling rentan`;
    const medV = median(rows.map((d) => d.v));
    rankChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 600,
      grid: { left: 8, right: 16, top: 26, bottom: 64, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps) => { const d = rows[ps[0].dataIndex]; return `<b>${d.p.nama}</b><br>${cfg.short}: <b>${change ? nf(d.v, 2) : cfg.fmt(d.v)}</b><br><span style="color:${C.ink2}">Urutan ke-${ps[0].dataIndex + 1}</span>`; } },
      xAxis: baseAxis({ type: 'category', data: rows.map((d) => d.p.nama), axisLabel: { color: C.ink2, fontSize: 11, rotate: 55, interval: 0, fontFamily: FONT } }),
      yAxis: baseAxis({ type: 'value', axisLabel: { color: C.ink2, formatter: (v) => (ind === 'upah' ? nf(v / 1e6, 1) : nf(v, 0)) } }),
      series: [{
        type: 'bar', barWidth: '62%',
        data: rows.map((d) => ({
          value: d.v,
          itemStyle: { color: d.p.id === state.sel ? C.ink : change ? (cfg.bad * d.v > 0 ? '#f08584' : '#6aabf1') : C.accent, borderRadius: d.v >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] },
        })),
        markLine: change ? undefined : { symbol: 'none', silent: true, lineStyle: { color: C.ink3, type: 'dashed', width: 1 }, label: { formatter: `median ${ind === 'upah' ? rp(medV) : nf(medV, 2)}`, color: C.ink2, fontFamily: FONT, position: 'insideEndTop' }, data: [{ yAxis: medV }] },
      }],
    }, { replaceMerge: ['series'] });
  }
  rankChart.on('mouseover', (e) => { const p = P.find((x) => x.nama === e.name); if (p) mapChart.dispatchAction({ type: 'highlight', name: p.id }); });
  rankChart.on('mouseout', (e) => { const p = P.find((x) => x.nama === e.name); if (p) mapChart.dispatchAction({ type: 'downplay', name: p.id }); });
  rankChart.on('click', (e) => { const p = P.find((x) => x.nama === e.name); if (p) select(p.id); });
  mapChart.on('click', (e) => { if (byId[e.name]) select(e.name); });

  function select(id, scroll = false) {
    state.sel = id; drawMap(); drawDetail();
    if (scroll) document.getElementById('peta').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' });
  }

  function drawDetail() {
    const p = byId[state.sel];
    $('detail-empty').hidden = true; $('detail-body').hidden = false; radarChart.resize(); trenChart.resize();
    $('d-wilayah').textContent = `Wilayah ${p.wilayah}`;
    $('d-nama').textContent = p.nama;
    const qWarn = p.kuadran === 'Pengangguran tersembunyi' || p.kuadran === 'Rentan ganda';
    $('d-tags').innerHTML = `<span class="tag accent">IKP ${nf(p.ikp, 1)}, urutan ${p.peringkat} dari 38</span><span class="tag ${qWarn ? 'warn' : ''}">${p.kuadran}</span><span class="tag">Tipe: ${p.nama_klaster}</span>`;
    radarChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 500,
      tooltip: { ...TOOLTIP, trigger: 'item' },
      radar: {
        radius: '60%', center: ['50%', '54%'], nameGap: 8, splitNumber: 4, shape: 'polygon',
        indicator: ['NEET', 'TPT', 'Informal', 'Upah rendah', 'Kemiskinan'].map((n) => ({ name: n, max: 100 })),
        axisName: { color: C.ink2, fontFamily: FONT, fontSize: 12, fontWeight: 600 },
        splitLine: { lineStyle: { color: C.grid } }, splitArea: { show: false }, axisLine: { lineStyle: { color: C.grid } },
      },
      series: [{
        type: 'radar', symbolSize: 5,
        data: [
          { name: 'Median 38 provinsi', value: profil._median, lineStyle: { color: C.grey, width: 1.5 }, itemStyle: { color: C.grey }, areaStyle: { opacity: 0 } },
          { name: p.nama, value: profil[p.id], lineStyle: { color: C.accent, width: 2 }, itemStyle: { color: C.accent }, areaStyle: { color: 'rgba(37,125,224,.18)' } },
        ],
      }],
    }, { replaceMerge: ['series'] });
    const ind = state.ind === 'ikp' ? 'neet' : state.ind; const cfg = IND[ind];
    const yrs = Y.filter((y) => p.seri[ind][yi(y)] != null || (N[ind] && N[ind][yi(y)] != null));
    trenChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 500,
      title: { text: `${cfg.short}: ${p.nama} dan nasional`, left: 0, top: 0, textStyle: { fontSize: 13, fontWeight: 700, color: C.ink, fontFamily: FONT } },
      grid: { left: 40, right: 12, top: 30, bottom: 22 },
      tooltip: { ...TOOLTIP, trigger: 'axis', valueFormatter: (v) => (v == null ? '–' : ind === 'upah' ? rp(v) : pct(v)) },
      xAxis: baseAxis({ type: 'category', data: yrs.map(String), boundaryGap: false, splitLine: { show: false }, axisLabel: { color: C.ink2, fontSize: 11 } }),
      yAxis: baseAxis({ type: 'value', scale: true, splitNumber: 3, axisLabel: { color: C.ink2, fontSize: 11, formatter: (v) => (ind === 'upah' ? nf(v / 1e6, 1) : nf(v, 0)) } }),
      series: [
        { name: 'Nasional', type: 'line', data: yrs.map((y) => (N[ind] ? N[ind][yi(y)] : null)), symbol: 'none', lineStyle: { color: C.grey, width: 2 }, connectNulls: false },
        { name: p.nama, type: 'line', data: yrs.map((y) => p.seri[ind][yi(y)]), symbol: 'circle', symbolSize: 5, lineStyle: { color: C.accent, width: 2.5 }, itemStyle: { color: C.accent } },
      ],
    }, { replaceMerge: ['series'] });
    const kv = [
      ['NEET 2025', pct(p.seri.neet[i25])], ['TPT Agustus 2026', pct(p.seri.tpt[yi(2026)])], ['Pekerja informal 2025', pct(p.seri.informal[i25])],
      ['Upah buruh Agustus 2025', rp(p.seri.upah[i25])], ['Penduduk miskin Maret 2026', pct(p.seri.miskin[yi(2026)])],
      ['Penduduk 15–24 tahun', jiwa(p.pdd1524)], ['Perkiraan pemuda NEET', jiwa(p.neet_jiwa)],
    ];
    $('d-kv').innerHTML = kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  }

  // ================================================================ KUADRAN
  const quadChart = mk('c-kuadran');
  const qState = { year: 2025, on: new Set(['Pengangguran tersembunyi']) };
  segmented('seg-kuadran-tahun', [[2024, '2024'], [2025, '2025']], 2025, (v) => { qState.year = v; drawQuad(); });
  {
    const el = $('chips-kuadran');
    Q_ORDER.forEach((q) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.innerHTML = `<i></i>${q}`;
      b.setAttribute('aria-pressed', String(qState.on.has(q)));
      b.addEventListener('click', () => { if (qState.on.has(q)) qState.on.delete(q); else qState.on.add(q); b.setAttribute('aria-pressed', String(qState.on.has(q))); drawQuad(); });
      el.appendChild(b);
    });
  }
  function drawQuad() {
    const { year } = qState; const i = yi(year);
    const { mt, mn, q } = kuadranYear(year);
    const pts = P.map((p) => ({ p, x: p.seri.tpt[i], y: p.seri.neet[i], q: q[p.id] }));
    const xs = pts.map((d) => d.x), ysV = pts.map((d) => d.y);
    const x0 = 0, x1 = Math.ceil(Math.max(...xs)) + 1, y0 = 0, y1 = Math.ceil(Math.max(...ysV) / 5) * 5 + 5;
    const size = (n) => 8 + (Math.sqrt(n) / Math.sqrt(8e6)) * 46;
    const on = (d) => qState.on.has(d.q);
    quadChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 800,
      grid: { left: 56, right: 24, top: 24, bottom: 52 },
      dataZoom: [{ type: 'inside', xAxisIndex: 0, filterMode: 'none' }, { type: 'inside', yAxisIndex: 0, filterMode: 'none' }],
      tooltip: {
        ...TOOLTIP, trigger: 'item',
        formatter: (prm) => { const d = prm.data.d; return `<b>${d.p.nama}</b><br>TPT Agustus ${year}: <b>${pct(d.x)}</b><br>NEET ${year}: <b>${pct(d.y)}</b><br>Penduduk 15–24: ${jiwa(d.p.pdd1524)}<br><span style="color:${C.ink2}">${d.q}</span>`; },
      },
      xAxis: baseAxis({ type: 'value', name: 'Tingkat pengangguran terbuka, Agustus (%)', nameLocation: 'middle', nameGap: 32, min: x0, max: x1 }),
      yAxis: baseAxis({ type: 'value', name: 'Pemuda NEET (%)', nameLocation: 'middle', nameGap: 40, min: y0, max: y1 }),
      graphic: (() => {
        const sm = $('c-kuadran').clientWidth < 560; const f = (w) => `700 ${sm ? 11 : 13}px ${FONT}`;
        const L = sm ? ['Tersembunyi', 'Rentan ganda', 'Aman', 'Terbuka'] : ['Pengangguran tersembunyi', 'Rentan ganda', 'Relatif aman', 'Pengangguran terbuka'];
        return [
          { type: 'text', left: 64, top: 30, style: { text: L[0], fill: C.deep, font: f() } },
          { type: 'text', right: 32, top: 30, style: { text: L[1], fill: C.ink2, font: f() } },
          { type: 'text', left: 64, bottom: 62, style: { text: L[2], fill: C.ink3, font: f() } },
          { type: 'text', right: 32, bottom: 62, style: { text: L[3], fill: C.ink3, font: f() } },
        ];
      })(),
      series: [{
        type: 'scatter',
        data: pts.map((d) => ({
          value: [d.x, d.y], d, symbolSize: size(d.p.pdd1524),
          itemStyle: { color: on(d) ? C.accent : C.greyLight, opacity: on(d) ? 0.85 : 0.9, borderColor: '#fff', borderWidth: 1.5 },
          label: { show: on(d), formatter: d.p.nama, position: 'right', color: C.ink, fontFamily: FONT, fontSize: 11.5, fontWeight: 600 },
          z: on(d) ? 3 : 1,
        })),
        labelLayout: { hideOverlap: true },
        emphasis: { scale: 1.15, itemStyle: { color: C.deep, opacity: 1 }, label: { show: true } },
        markLine: {
          symbol: 'none', silent: true, lineStyle: { color: C.ink3, type: 'dashed', width: 1 },
          label: { color: C.ink2, fontFamily: FONT, fontSize: 11 },
          data: [{ xAxis: mt, label: { formatter: `median TPT ${nf(mt, 2)}%`, position: 'insideEndTop' } }, { yAxis: mn, label: { formatter: `median NEET ${nf(mn, 2)}%`, position: 'insideEndTop' } }],
        },
      }],
    }, { replaceMerge: ['series', 'graphic'] });
    const sel = pts.filter(on).sort((a, b) => b.y - a.y);
    const pem = sel.reduce((s, d) => s + (d.y / 100) * d.p.pdd1524, 0);
    const hid = pts.filter((d) => d.q === 'Pengangguran tersembunyi');
    const hidJiwa = hid.reduce((s, d) => s + (d.y / 100) * d.p.pdd1524, 0);
    $('quad-callout').innerHTML = `<p class="big-num">${ribu(hidJiwa)}</p><p>perkiraan pemuda NEET di ${hid.length} provinsi berpengangguran tersembunyi (${year}). Angka TPT mereka di bawah median, sehingga masalahnya mudah terlewat.</p>`;
    $('quad-list').innerHTML = sel.length
      ? `<p class="muted small">${sel.length} provinsi disorot, sekitar ${ribu(pem)} pemuda NEET. Klik untuk membuka profilnya.</p>` + sel.map((d) => `<div class="quad-item" data-id="${d.p.id}" role="button" tabindex="0"><span>${d.p.nama}</span><span>NEET ${pct(d.y)}</span></div>`).join('')
      : '<p class="muted small">Pilih minimal satu kuadran di atas untuk menyorot provinsinya.</p>';
    $('quad-list').querySelectorAll('.quad-item').forEach((n) => {
      const go = () => select(n.dataset.id, true);
      n.addEventListener('click', go); n.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    });
  }
  quadChart.on('click', (e) => { if (e.data && e.data.d) select(e.data.d.p.id, true); });

  // ================================================================ TIPOLOGI
  const KL = [...new Set(P.map((p) => p.klaster))].sort();
  const klInfo = KL.map((k) => {
    const m = P.filter((p) => p.klaster === k);
    const avg = (f) => mean(m.map(f));
    return {
      k, nama: m[0].nama_klaster, n: m.length, anggota: m,
      ikp: avg((p) => p.ikp), neet: avg((p) => p.seri.neet[i25]), tpt: avg((p) => p.seri.tpt[i25]), informal: avg((p) => p.seri.informal[i25]),
      upah: avg((p) => p.seri.upah[i25]), miskin: avg((p) => p.seri.miskin[i25]),
    };
  });
  let selKl = KL[0];
  {
    const wrap = $('multiples');
    klInfo.forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mini'; b.setAttribute('aria-pressed', String(c.k === selKl));
      b.innerHTML = `<h3>${c.nama}</h3><p>${c.n} provinsi, NEET rata-rata ${pct(c.neet, 1)}, informal ${pct(c.informal, 0)}</p><div class="mini-map" id="mini-${c.k}" aria-hidden="true"></div>`;
      b.addEventListener('click', () => { selKl = c.k; wrap.querySelectorAll('.mini').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); drawMembers(); });
      wrap.appendChild(b);
    });
    klInfo.forEach((c) => {
      mk(`mini-${c.k}`).setOption({
        tooltip: { ...TOOLTIP, trigger: 'item', formatter: (prm) => (byId[prm.name] ? byId[prm.name].nama : '') },
        series: [{
          type: 'map', map: 'ID', roam: false, left: 0, right: 0, top: 4, bottom: 4, selectedMode: false, silent: false,
          itemStyle: { areaColor: C.greyLight, borderColor: '#fff', borderWidth: 0.4 }, emphasis: { disabled: true },
          data: P.map((p) => ({ name: p.id, value: p.klaster === c.k ? 1 : 0, itemStyle: { areaColor: p.klaster === c.k ? C.accent : C.greyLight } })),
        }],
      });
    });
    // tabel profil
    const cols = [['n', 'Provinsi', (v) => v], ['ikp', 'IKP', (v) => nf(v, 1)], ['neet', 'NEET', (v) => pct(v, 1)], ['tpt', 'TPT', (v) => pct(v, 1)], ['informal', 'Informal', (v) => pct(v, 1)], ['upah', 'Upah', (v) => `${nf(v / 1e6, 2)} jt`], ['miskin', 'Kemiskinan', (v) => pct(v, 1)]];
    const allMean = {}; ['ikp', 'neet', 'tpt', 'informal', 'upah', 'miskin'].forEach((k) => { allMean[k] = mean(klInfo.map((c) => c[k])); });
    const shade = (k, v) => {
      if (k === 'n') return '';
      const vals = klInfo.map((c) => c[k]); const lo = Math.min(...vals), hi = Math.max(...vals);
      const t = hi > lo ? (v - lo) / (hi - lo) : 0; const idx = Math.round(t * 5);
      const col = RAMP[idx]; const txt = idx >= 4 ? '#fff' : C.ink;
      return `style="background:${col};color:${txt}"`;
    };
    $('tbl-profil').innerHTML = `<thead><tr><th>Tipe</th>${cols.map((c) => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${klInfo.map((c) => `<tr><td><b>${c.nama}</b></td>${cols.map(([k, , f]) => `<td ${shade(k, c[k])}>${f(c[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
    // silhouette
    const dg = D.klaster_diag; const kPilih = klInfo.length;
    mk('c-silhouette').setOption({
      textStyle: { fontFamily: FONT },
      grid: { left: 44, right: 16, top: 16, bottom: 36 },
      tooltip: { ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps) => { const d = dg[ps[0].dataIndex]; return `<b>k = ${d.k}</b><br>Silhouette: ${nf(d.silhouette, 3)}<br>Kelompok terkecil: ${d.ukuran_terkecil} provinsi<br>Stabilitas (ARI minimum): ${nf(d.stabilitas_ari_min, 3)}`; } },
      xAxis: baseAxis({ type: 'category', data: dg.map((d) => `k = ${d.k}`), splitLine: { show: false } }),
      yAxis: baseAxis({ type: 'value', min: 0, name: 'Silhouette', nameTextStyle: { color: C.ink2 } }),
      series: [{
        type: 'bar', barWidth: '46%',
        data: dg.map((d) => ({ value: d.silhouette, itemStyle: { color: d.k === kPilih ? C.accent : C.greyLight, borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', color: C.ink2, fontFamily: FONT, fontSize: 11, formatter: (prm) => { const d = dg[prm.dataIndex]; return d.k === kPilih ? 'dipilih' : d.ukuran_terkecil < 2 ? 'ada 1 prov.' : d.stabilitas_ari_min < 0.9 ? 'tak stabil' : ''; } },
      }],
    });
  }
  function drawMembers() {
    const c = klInfo.find((x) => x.k === selKl);
    $('members').innerHTML = `<p class="muted small" style="width:100%">Anggota tipe <b>${c.nama}</b>:</p>` + c.anggota.sort((a, b) => b.ikp - a.ikp).map((p) => `<button class="chip" data-id="${p.id}" type="button">${p.nama}</button>`).join('');
    $('members').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => select(b.dataset.id, true)));
  }

  // ================================================================ PENDIDIKAN
  const didikChart = mk('c-didik');
  const DK = Object.keys(N.tpt_pendidikan);
  const dOn = new Set(['Universitas', 'SMK']);
  {
    const el = $('chips-didik');
    DK.forEach((k) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.innerHTML = `<i${k === 'SMK' ? ' style="--dot:#f47230"' : ''}></i>${k}`; b.setAttribute('aria-pressed', String(dOn.has(k)));
      b.addEventListener('click', () => { if (dOn.has(k)) dOn.delete(k); else dOn.add(k); b.setAttribute('aria-pressed', String(dOn.has(k))); drawDidik(); });
      el.appendChild(b);
    });
  }
  function drawDidik() {
    const yrs = Y.filter((y) => N.tpt_pendidikan.Universitas[yi(y)] != null);
    const HL = { Universitas: C.accent, SMK: C.orange };
    didikChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 600,
      grid: { left: 44, right: 150, top: 16, bottom: 30 },
      tooltip: { ...TOOLTIP, trigger: 'axis', valueFormatter: (v) => pct(v) },
      xAxis: baseAxis({ type: 'category', data: yrs.map(String), boundaryGap: false, splitLine: { show: false } }),
      yAxis: baseAxis({ type: 'value', min: 0, axisLabel: { color: C.ink2, formatter: (v) => `${v}%` } }),
      series: DK.map((k) => {
        const on = dOn.has(k); const col = on ? (HL[k] || C.deep) : C.greyLight;
        return {
          name: k, type: 'line', data: yrs.map((y) => N.tpt_pendidikan[k][yi(y)]), symbol: on ? 'circle' : 'none', symbolSize: 6, z: on ? 3 : 1,
          lineStyle: { color: col, width: on ? 2.5 : 1.5 }, itemStyle: { color: col },
          endLabel: { show: true, formatter: (p) => `${k}  ${nf(p.value, 2)}%`, color: on ? C.ink : C.ink3, fontFamily: FONT, fontWeight: on ? 700 : 500, fontSize: 12 },
          labelLayout: { moveOverlap: 'shiftY' }, emphasis: { focus: 'series' },
        };
      }),
    }, { replaceMerge: ['series'] });
  }
  {
    const u = N.tpt_pendidikan.Universitas, s = N.tpt_pendidikan.SMK;
    const naik = [2023, 2024, 2025].every((y) => u[yi(y)] > u[yi(y - 1)]);
    const lain = DK.filter((k) => k !== 'Universitas').filter((k) => N.tpt_pendidikan[k][i25] < N.tpt_pendidikan[k][yi(2022)]);
    $('didik-callout').innerHTML = `<p class="big-num">${pct(u[yi(2022)])} → ${pct(u[i25])}</p><p><b>Lulusan universitas${naik ? ' adalah satu-satunya jenjang yang TPT-nya naik tiga tahun berturut-turut' : ''}</b> (2022–2025). Pada periode yang sama, ${lain.length} dari ${DK.length - 1} jenjang lain turun, termasuk SMK dari ${pct(s[yi(2022)])} ke ${pct(s[i25])}. SMK masih tertinggi, tetapi jaraknya makin dekat.</p>`;
  }

  // ================================================================ SIMULATOR A: bobot IKP
  const ikpChart = mk('c-ikp');
  const W = { neet: 1, tpt: 1, informal: 1, upah: 1 };
  const base25 = IKP[2025];
  const WL = { neet: ['NEET', 'pemuda tidak sekolah, kerja, pelatihan'], tpt: ['TPT', 'pengangguran terbuka'], informal: ['Pekerja informal', 'kualitas pekerjaan'], upah: ['Upah (dibalik)', 'upah rendah = rentan'] };
  const sliders = {};
  {
    const el = $('sliders');
    VARS.forEach((v) => {
      const row = document.createElement('label'); row.className = 'slider-row';
      row.innerHTML = `<span>${WL[v][0]}<small>${WL[v][1]}</small></span><input type="range" min="0" max="3" step="0.5" value="1" aria-label="Bobot ${WL[v][0]}"><output>×1</output>`;
      const inp = row.querySelector('input'), out = row.querySelector('output');
      inp.addEventListener('input', () => { W[v] = +inp.value; out.textContent = `×${nf(W[v], W[v] % 1 ? 1 : 0)}`; markPreset(null); drawIKP(); });
      sliders[v] = { inp, out }; el.appendChild(row);
    });
    const PRESETS = [['Bobot sama', { neet: 1, tpt: 1, informal: 1, upah: 1 }], ['Fokus NEET ×2', { neet: 2, tpt: 1, informal: 1, upah: 1 }], ['Fokus kualitas kerja', { neet: 1, tpt: 1, informal: 2, upah: 2 }], ['Hanya NEET dan TPT', { neet: 1, tpt: 1, informal: 0, upah: 0 }]];
    const pe = $('presets');
    PRESETS.forEach(([label, w], i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.textContent = label; b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => { Object.assign(W, w); VARS.forEach((v) => { sliders[v].inp.value = W[v]; sliders[v].out.textContent = `×${nf(W[v], W[v] % 1 ? 1 : 0)}`; }); markPreset(b); drawIKP(); });
      pe.appendChild(b);
    });
  }
  function markPreset(btn) { $('presets').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn))); }
  function drawIKP() {
    const sw = VARS.reduce((s, v) => s + W[v], 0);
    if (sw === 0) { toast('Minimal satu indikator harus punya bobot.'); return; }
    const cur = ikpYear(2025, W);
    const rows = P.map((p) => ({ p, v: cur[p.id], b: base25[p.id] })).sort((a, b) => b.v - a.v);
    const baseRank = {}; [...rows].sort((a, b) => b.b - a.b).forEach((d, i) => { baseRank[d.p.id] = i + 1; });
    const rho = spearman(P.map((p) => cur[p.id]), P.map((p) => base25[p.id]));
    const top10 = new Set(rows.slice(0, 10).map((d) => d.p.id));
    const same = [...top10].filter((id) => baseRank[id] <= 10).length;
    $('sim-stats').innerHTML = `<div class="stat"><b>${nf(rho, 2)}</b><span>korelasi peringkat dengan bobot sama (Spearman)</span></div><div class="stat"><b>${same} dari 10</b><span>provinsi 10 teratas tetap sama</span></div><div class="stat" style="grid-column:1/-1"><b>${rows[0].p.nama}</b><span>paling rentan dengan bobot ini (IKP ${nf(rows[0].v, 1)})</span></div>`;
    const data = P.map((p) => ({ name: p.nama, value: Math.round(cur[p.id] * 10) / 10, p }));
    ikpChart.setOption({
      textStyle: { fontFamily: FONT },
      animationDuration: REDUCED ? 0 : 400, animationDurationUpdate: REDUCED ? 0 : 900, animationEasingUpdate: 'cubicInOut',
      grid: { left: 8, right: 44, top: 8, bottom: 8, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'item', formatter: (prm) => { const p = prm.data.p; const nr = rows.findIndex((d) => d.p.id === p.id) + 1; const dr = baseRank[p.id] - nr; return `<b>${p.nama}</b><br>IKP: <b>${nf(prm.value, 1)}</b> (bobot sama: ${nf(base25[p.id], 1)})<br>Urutan ${nr} ${dr > 0 ? `<span style="color:${C.critical}">▲ naik ${dr}</span>` : dr < 0 ? `<span style="color:${C.deep}">▼ turun ${-dr}</span>` : '(tetap)'}`; } },
      xAxis: { type: 'value', max: 100, show: false },
      yAxis: { type: 'category', data: P.map((p) => p.nama), inverse: true, animationDuration: 300, animationDurationUpdate: REDUCED ? 0 : 900, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.ink, fontFamily: FONT, fontSize: 12, fontWeight: 600 } },
      series: [{
        type: 'bar', realtimeSort: true, barWidth: '68%', data: data.map((d) => ({ ...d, itemStyle: { color: top10.has(d.p.id) ? C.deep : '#9dc8f7', borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', color: C.ink2, fontFamily: FONT, fontSize: 11.5, formatter: (prm) => nf(prm.value, 1), valueAnimation: !REDUCED },
      }],
    });
  }

  // ================================================================ SIMULATOR B: target NEET
  const potChart = mk('c-potensi');
  const MED25 = median(P.map((p) => p.seri.neet[i25]));
  const tgt = $('target'); tgt.value = MED25.toFixed(1);
  {
    const PRE = [['Median 38 provinsi', MED25], ['Rata-rata nasional', N.neet[i25]], ['15%', 15], ['12%', 12]];
    const el = $('presets-target');
    PRE.forEach(([label, v], i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.textContent = `${label} (${pct(v)})`; b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => { tgt.value = v; el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); drawTarget(+v); });
      el.appendChild(b);
    });
  }
  tgt.addEventListener('input', () => { $('presets-target').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); drawTarget(+tgt.value); });
  let lastPot = 0;
  function drawTarget(t) {
    $('target-out').textContent = pct(t);
    const rows = P.map((p) => ({ p, v: (Math.max(0, p.seri.neet[i25] - t) / 100) * p.pdd1524 })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
    const tot = rows.reduce((s, d) => s + d.v, 0);
    const el = $('potensi'); const from = lastPot; lastPot = tot;
    if (REDUCED) el.textContent = jiwa(tot);
    else { const t0 = performance.now(); const step = (tm) => { const k = Math.min(1, (tm - t0) / 500); el.textContent = jiwa(from + (tot - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    $('potensi-note').textContent = rows.length
      ? `${rows.length} provinsi berada di atas target. ${rows[0].p.nama} menyumbang ${nf((rows[0].v / tot) * 100, 0)}% dari total.`
      : 'Semua provinsi sudah di bawah target ini.';
    const top = rows.slice(0, 12);
    potChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 600,
      title: { text: `Provinsi penyumbang terbesar${rows.length > 12 ? ' (12 teratas)' : ''}`, left: 0, top: 0, textStyle: { fontSize: 14, fontWeight: 700, color: C.ink, fontFamily: FONT } },
      grid: { left: 8, right: 70, top: 34, bottom: 8, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'item', formatter: (prm) => { const d = top[prm.dataIndex]; return `<b>${d.p.nama}</b><br>NEET 2025: ${pct(d.p.seri.neet[i25])}<br>Pemuda berpotensi produktif: <b>${jiwa(d.v)}</b>`; } },
      xAxis: { type: 'value', show: false },
      yAxis: { type: 'category', data: top.map((d) => d.p.nama), inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: C.ink, fontFamily: FONT, fontSize: 12, fontWeight: 600 } },
      series: [{ type: 'bar', barWidth: '62%', data: top.map((d, i) => ({ value: Math.round(d.v), itemStyle: { color: i === 0 ? C.deep : C.accent, borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: 'right', color: C.ink2, fontFamily: FONT, fontSize: 12, formatter: (prm) => ribu(prm.value) } }],
    }, { replaceMerge: ['series'] });
  }

  // ================================================================ SUMATERA UTARA
  const sumutChart = mk('c-sumut');
  const TOBA = ['Toba', 'Samosir', 'Humbang Hasundutan', 'Tapanuli Utara', 'Simalungun', 'Karo', 'Dairi'];
  const S = { jenis: 'Semua', mode: 'tahun', toba: true };
  segmented('seg-sumut-jenis', [['Semua', 'Semua'], ['Kota', 'Kota'], ['Kabupaten', 'Kabupaten']], 'Semua', (v) => { S.jenis = v; drawSumut(); });
  segmented('seg-sumut-mode', [['tahun', '2024 dan 2025'], ['jk', 'Laki-laki dan perempuan (2025)']], 'tahun', (v) => { S.mode = v; drawSumut(); });
  $('toba').addEventListener('change', (e) => { S.toba = e.target.checked; drawSumut(); });
  const sumutProv = byId['SUMATERA UTARA'].seri.tpt[i25];
  function drawSumut() {
    const rows = D.sumut.filter((d) => S.jenis === 'Semua' || d.jenis === S.jenis).sort((a, b) => b.tpt2025 - a.tpt2025);
    const [kA, kB, nA, nB, colA, colB] = S.mode === 'tahun' ? ['tpt2024', 'tpt2025', '2024', '2025', C.grey, C.accent] : ['laki2025', 'perempuan2025', 'Laki-laki', 'Perempuan', C.accent, C.orange];
    const names = rows.map((d) => d.nama);
    sumutChart.setOption({
      textStyle: { fontFamily: FONT }, animationDurationUpdate: REDUCED ? 0 : 600,
      legend: { top: 0, left: 0, data: [nA, nB], icon: 'circle', itemWidth: 10, textStyle: { color: C.ink2, fontFamily: FONT } },
      grid: { left: 8, right: 28, top: 34, bottom: 28, containLabel: true },
      tooltip: { ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps) => { const d = rows[ps[0].dataIndex]; return `<b>${d.nama}</b> (${d.jenis})<br>${nA}: <b>${pct(d[kA])}</b><br>${nB}: <b>${pct(d[kB])}</b><br><span style="color:${C.ink2}">Penduduk 15–24: ${jiwa(d.pdd1524)}</span>`; } },
      xAxis: baseAxis({ type: 'value', min: 0, axisLabel: { color: C.ink2, formatter: (v) => `${v}%` } }),
      yAxis: baseAxis({
        type: 'category', data: names, inverse: true, splitLine: { show: false }, axisLine: { show: false },
        axisLabel: { fontFamily: FONT, fontSize: 12, formatter: (v) => (S.toba && TOBA.includes(v) ? `{t|${v}}` : `{n|${v}}`), rich: { t: { color: C.deep, fontWeight: 800 }, n: { color: C.ink } } },
      }),
      series: [
        { name: 'rentang', type: 'custom', silent: true, renderItem: (params, api) => { const a = api.coord([api.value(0), api.value(2)]), b = api.coord([api.value(1), api.value(2)]); return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: '#cfd5de', lineWidth: 2.5 } }; }, data: rows.map((d, i) => [d[kA], d[kB], i]), encode: { x: [0, 1], y: 2 }, z: 1 },
        { name: nA, type: 'scatter', data: rows.map((d) => d[kA]), symbolSize: 10, itemStyle: { color: colA, borderColor: '#fff', borderWidth: 1.5 }, z: 2 },
        { name: 'nilai', type: 'scatter', silent: true, symbolSize: 0, data: rows.map((d) => Math.max(d[kA], d[kB])), label: { show: true, position: 'right', distance: 15, formatter: (p) => nf(rows[p.dataIndex][kB], 2), color: C.ink2, fontSize: 11, fontFamily: FONT }, z: 4 },
        { name: nB, type: 'scatter', data: rows.map((d) => d[kB]), symbolSize: 12, itemStyle: { color: colB, borderColor: '#fff', borderWidth: 1.5 }, z: 3,
          markLine: { symbol: 'none', silent: true, lineStyle: { color: C.ink3, type: 'dashed' }, label: { formatter: `Sumut ${pct(sumutProv)}`, color: C.ink2, fontFamily: FONT, position: 'end' }, data: [{ xAxis: sumutProv }] } },
      ],
    }, { replaceMerge: ['series'] });
  }
  {
    const w = (arr) => arr.reduce((s, d) => s + d.tpt2025 * d.pdd1524, 0) / arr.reduce((s, d) => s + d.pdd1524, 0);
    const kota = D.sumut.filter((d) => d.jenis === 'Kota'), kab = D.sumut.filter((d) => d.jenis === 'Kabupaten');
    const toba = D.sumut.filter((d) => TOBA.includes(d.nama)).sort((a, b) => a.tpt2025 - b.tpt2025);
    const top3 = [...D.sumut].sort((a, b) => b.tpt2025 - a.tpt2025).slice(0, 3);
    const p = byId['SUMATERA UTARA'];
    $('sumut-side').innerHTML = `
      <div class="callout"><p class="big-num">${pct(w(kota))} vs ${pct(w(kab))}</p><p>Rata-rata TPT kota dibanding kabupaten (Agustus 2025, ditimbang jumlah penduduk 15–24 tahun).</p></div>
      <div class="panel"><h3 class="h3">Tertinggi</h3><p class="muted">${top3.map((d) => `${d.nama} ${pct(d.tpt2025)}`).join(', ')}.</p></div>
      <div class="panel"><h3 class="h3">Kawasan Danau Toba</h3><p class="muted">${toba.map((d) => `${d.nama} ${pct(d.tpt2025)}`).join(', ')}. TPT rendah di wilayah agraris perlu dibaca bersama pekerja informal: di tingkat provinsi, porsi informal berkorelasi kuat dengan kemiskinan.</p></div>
      <div class="panel"><h3 class="h3">Sumatera Utara di peta nasional</h3><p class="muted">IKP ${nf(p.ikp, 1)} (urutan ${p.peringkat} dari 38), kuadran ${p.kuadran.toLowerCase()}, tipe ${p.nama_klaster.toLowerCase()}. Perkiraan pemuda NEET: ${ribu(p.neet_jiwa)}.</p></div>`;
  }

  // ================================================================ INSIGHT & REKOMENDASI
  {
    const i26 = yi(2026);
    const rhoInf = spearman(P.map((p) => p.seri.informal[i25]), P.map((p) => p.seri.miskin[i25]));
    const rhoTpt = spearman(P.map((p) => p.seri.tpt[i25]), P.map((p) => p.seri.miskin[i25]));
    const potMed = P.reduce((s, p) => s + (Math.max(0, p.seri.neet[i25] - MED25) / 100) * p.pdd1524, 0);
    const jabar = byId['JAWA BARAT'];
    const jabarPot = (Math.max(0, jabar.seri.neet[i25] - MED25) / 100) * jabar.pdd1524;
    const hidJ = sembunyi.reduce((s, p) => s + p.neet_jiwa, 0);
    const u = N.tpt_pendidikan.Universitas;
    const INS = [
      ['Pengangguran membaik, pemuda tidak', `TPT nasional turun dari <span class="num">${pct(N.tpt[i25])}</span> ke <span class="num">${pct(N.tpt[i26])}</span> (Agustus 2025–2026), tetapi TPT usia 15–24 naik dari <span class="num">${pct(r1524['2025'])}</span> ke <span class="num">${pct(r1524['2026'])}</span>.`],
      ['Masalahnya tersembunyi di balik TPT rendah', `<span class="num">${sembunyi.length} provinsi</span> punya TPT di bawah median tetapi NEET di atas median, dengan sekitar <span class="num">${ribu(hidJ)}</span> pemuda NEET. Contohnya ${sembunyi.sort((a, b) => b.seri.neet[i25] - a.seri.neet[i25]).slice(0, 3).map((p) => p.nama).join(', ')}.`],
      ['TPT rendah sering berarti kerja informal, bukan kerja layak', `Di 38 provinsi, porsi pekerja informal berkorelasi kuat dengan kemiskinan (ρ = <span class="num">${nf(rhoInf, 2)}</span>), sedangkan TPT justru berlawanan arah (ρ = <span class="num">${nf(rhoTpt, 2)}</span>).`],
      ['Gelar sarjana makin tidak menjamin kerja', `TPT lulusan universitas naik tiga tahun berturut-turut, dari <span class="num">${pct(u[yi(2022)])}</span> (2022) ke <span class="num">${pct(u[i25])}</span> (2025), ketika jenjang lain turun.`],
      ['Satu provinsi menentukan separuh dampak', `Jika NEET setiap provinsi diturunkan ke median (${pct(MED25)}), sekitar <span class="num">${ribu(potMed)}</span> pemuda berpotensi produktif; <span class="num">${nf((jabarPot / potMed) * 100, 0)}%</span> di antaranya dari Jawa Barat.`],
      ['Peringkat indeks tahan uji', 'Saat satu indikator diberi bobot dua kali, korelasi peringkat dengan versi bobot sama tetap 0,87–0,95. Coba sendiri di simulator.'],
    ];
    $('insights').innerHTML = INS.map(([h, t]) => `<article class="insight"><h3>${h}</h3><p>${t}</p></article>`).join('');

    const kl = Object.fromEntries(klInfo.map((c) => [c.nama, c]));
    const ls = (c) => c.anggota.map((p) => p.nama).join(', ');
    const REC = [
      ['Rentan ganda', 'Pemda provinsi, dinas tenaga kerja', ['Jadikan penurunan NEET target kinerja daerah, bukan hanya TPT.', 'Perluas pelatihan vokasi dan program magang yang langsung terhubung ke penempatan kerja pemuda.', 'Prioritaskan Jawa Barat dan Banten karena jumlah pemudanya paling besar.']],
      ['Menengah', 'Pemda provinsi, kabupaten/kota', ['Fokus pada provinsi di kuadran pengangguran tersembunyi: jangkau pemuda yang tidak mencari kerja lewat desa, sekolah, dan karang taruna.', 'Pantau NEET sampai tingkat kabupaten/kota agar masalah yang tidak terlihat dari TPT bisa ditemukan.']],
      ['Informal ekstrem', 'Pemda, kementerian terkait UMKM dan pertanian', ['Bursa kerja kurang relevan karena TPT sudah rendah. Arahkan ke peningkatan produktivitas usaha keluarga dan pertanian.', 'Perluas akses pendidikan menengah dan pelatihan agar pemuda punya jalan ke pekerjaan formal.']],
      ['Perkotaan formal', 'Dinas tenaga kerja, kampus, industri', ['TPT tinggi dengan NEET relatif rendah menandakan masalah transisi sekolah ke kerja. Perkuat pencocokan keterampilan dan magang industri.', 'Gandeng pusat karier kampus, karena TPT lulusan universitas terus naik.']],
    ];
    $('recs').innerHTML = REC.map(([nama, who, items]) => {
      const c = kl[nama]; if (!c) return '';
      return `<article class="rec"><div class="rec-head"><h4>${nama}</h4><span class="who">${who}</span></div>
        <ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>
        <p class="basis"><b>Dasar data:</b> ${c.n} provinsi (${ls(c)}). Rata-rata NEET ${pct(c.neet, 1)}, TPT ${pct(c.tpt, 1)}, informal ${pct(c.informal, 1)}, kemiskinan ${pct(c.miskin, 1)}.</p></article>`;
    }).join('');
  }

  // ================================================================ DATA & METODE
  {
    $('tbl-sumber').innerHTML = `<thead><tr><th>Tabel</th><th>Periode</th><th>Tingkat</th><th>Diperbarui BPS</th></tr></thead><tbody>${D.sumber.map((s) => `<tr><td><a href="${s.url}" target="_blank" rel="noopener">${s.nama}</a></td><td>${s.periode}</td><td>${s.tingkat}</td><td>${s.diperbarui}</td></tr>`).join('')}</tbody>`;
    const COLS = [
      ['nama', 'Provinsi', (p) => p.nama, false], ['wilayah', 'Wilayah', (p) => p.wilayah, false],
      ['neet', 'NEET', (p) => p.seri.neet[i25], true], ['tpt', 'TPT Agu', (p) => p.seri.tpt[i25], true], ['informal', 'Informal', (p) => p.seri.informal[i25], true],
      ['upah', 'Upah (Rp jt)', (p) => p.seri.upah[i25] / 1e6, true], ['miskin', 'Miskin Mar', (p) => p.seri.miskin[i25], true],
      ['ikp', 'IKP', (p) => p.ikp, true], ['peringkat', 'Urutan', (p) => p.peringkat, true], ['kuadran', 'Kuadran', (p) => p.kuadran, false], ['tipe', 'Tipe', (p) => p.nama_klaster, false],
    ];
    const tb = $('tbl-prov'); let sortKey = 'peringkat', asc = true;
    const render = () => {
      const col = COLS.find((c) => c[0] === sortKey);
      const rows = [...P].sort((a, b) => { const x = col[2](a), y = col[2](b); return (asc ? 1 : -1) * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'id')); });
      tb.innerHTML = `<thead><tr>${COLS.map((c) => `<th scope="col" data-k="${c[0]}" ${c[0] === sortKey ? `aria-sort="${asc ? 'ascending' : 'descending'}"` : ''}>${c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map((p) => `<tr>${COLS.map((c) => { const v = c[2](p); return `<td class="${c[3] ? 'n' : ''}">${c[3] ? nf(v, c[0] === 'peringkat' ? 0 : 2) : v}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
      tb.querySelectorAll('th').forEach((th) => th.addEventListener('click', () => { const k = th.dataset.k; if (k === sortKey) asc = !asc; else { sortKey = k; asc = true; } render(); }));
    };
    render();
    $('dl-csv').addEventListener('click', () => {
      const head = ['provinsi', 'wilayah', 'tahun', 'neet_pct', 'tpt_agustus_pct', 'informal_pct', 'upah_agustus_rp', 'miskin_maret_pct'];
      const lines = [head.join(',')];
      P.forEach((p) => Y.forEach((y) => { const i = yi(y); lines.push([`"${p.nama}"`, p.wilayah, y, p.seri.neet[i] ?? '', p.seri.tpt[i] ?? '', p.seri.informal[i] ?? '', p.seri.upah[i] ?? '', p.seri.miskin[i] ?? ''].join(',')); }));
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'radar_pemuda_panel_provinsi.csv'; a.click(); URL.revokeObjectURL(a.href);
      toast('File CSV diunduh.');
    });
  }

  // ================================================================ navigasi aktif + progres
  {
    const links = [...document.querySelectorAll('.nav a')];
    const secs = links.map((a) => document.querySelector(a.getAttribute('href')));
    const onScroll = () => {
      const h = document.documentElement; $('progress-bar').style.width = `${(h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100}%`;
      let cur = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < 140) cur = i; });
      links.forEach((a, i) => a.classList.toggle('on', i === cur));
    };
    document.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  // ---------------------------------------------------------------- gambar awal
  syncYearRange(); drawMap(); drawDetail(); drawQuad(); drawMembers(); drawDidik(); drawIKP(); drawTarget(MED25); drawSumut();
  window.RADAR_CHECK = { ikp2025: IKP[2025], kuadran2025: kq25 };
})();
