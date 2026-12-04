/* Mesin teks: pencarian berbasis konsep, kasus serupa, masking, dan simulasi konten AI.
   Catatan: ini pengganti sementara untuk embedding semantik (F1/F5) dan model AI (AI1–AI5). */
(function () {
  const IBR = (window.IBR = window.IBR || {});

  const STOP = new Set(('yang dan di ke dari untuk pada dengan atau ini itu tidak belum sudah akan agar oleh karena sehingga saat juga lebih hingga antar per dalam setiap ' +
    'adalah menjadi dapat bisa masih hanya serta sering secara namun ada bagi para tanpa lain lalu sementara rata the a an of to in on for and or is are with at by from how ' +
    'bagaimana cara masalah kami saya tinggi rendah baru lama sekali sangat banyak sulit terlalu takes too long point').split(' '));

  /* Kelompok sinonim ID/EN. */
  const CONCEPTS = [
    'antre antrean antrian queue queuing waiting tunggu menunggu idle bottleneck congestion',
    'truk truck dump dumptruck dt hauling hauler armada fleet angkut angkutan',
    'muat pemuatan loading shipment pengapalan shipping',
    'tongkang barge jetty dermaga pelabuhan port kapal vessel sandar anchorage demurrage kandas grounding',
    'pasut pasang surut tide cuaca weather hujan rain licin slippery musim kemarau',
    'kredit pinjaman loan lending debitur credit pembiayaan umkm',
    'klaim claim claims reimbursement',
    'nasabah customer pelanggan client konsumen',
    'rekonsiliasi reconciliation pencocokan selisih matching closing jurnal',
    'manual spreadsheet excel kertas paper berkas',
    'otomasi otomatisasi automation otomatis rpa digital digitalisasi digitization',
    'dashboard monitoring pantau pemantauan visibilitas visibility',
    'data konsolidasi integrasi integration silo tersebar sinkron',
    'persetujuan approval approve disposisi kewenangan otorisasi',
    'lambat lama slow delay terlambat keterlambatan tertunda leadtime',
    'biaya cost efisiensi efficiency hemat penghematan boros',
    'listrik charging charge baterai battery ev etruck electric',
    'bbm fuel diesel bahan bakar konsumsi',
    'surya photovoltaic plts inverter panel energi energy',
    'rekrutmen recruitment hiring talenta talent karyawan employee',
    'turnover resign retensi retention attrition keluar',
    'pelatihan training learning kompetensi competency onboarding mentor',
    'fraud kecurangan anomali anomaly mencurigakan penipuan',
    'kepatuhan compliance regulasi regulation regulator audit perizinan izin permit kewajiban',
    'penjualan sales revenue pendapatan pemasaran marketing prospek leads konversi conversion akuisisi acquisition',
    'inventaris inventory stok stock gudang warehouse persediaan sparepart cadang',
    'pemeliharaan maintenance perawatan downtime breakdown kerusakan rusak',
    'bor drilling pengeboran eksplorasi exploration',
    'keselamatan safety insiden incident kecelakaan accident fatigue lelah kelelahan hse',
    'keluhan komplain complaint layanan service sla tiket ticket',
    'produksi production produktivitas productivity'
  ];

  /* Kata umum: tetap dihitung, tetapi bobotnya kecil. */
  const GENERIC = new Set('lambat slow lama delay terlambat karyawan employee manual data processing proses'.split(' '));

  function stem(w) {
    if (w.length < 6 || /\d/.test(w)) return w;
    let s = w.replace(/(nya|lah|kah)$/, '');
    s = s.replace(/^(meng|meny|mem|men|me|peng|peny|pem|pen|pe|ber|ter|di|se)(?=[a-z]{4,})/, '');
    s = s.replace(/(kan|an)$/, m => (s.length - m.length >= 4 ? '' : m));
    return s;
  }
  const rawTokens = text => (String(text || '').toLowerCase().replace(/e-truck/g, 'etruck').match(/[a-z0-9]+/g) || [])
    .filter(w => w.length > 1 && !STOP.has(w));

  const conceptMap = new Map();
  CONCEPTS.forEach((line, i) => line.split(' ').forEach(w => {
    [w, stem(w)].forEach(k => conceptMap.set(k, '#' + i));
  }));
  const conceptOf = w => conceptMap.get(w) || conceptMap.get(stem(w));

  function features(text, weight, into) {
    rawTokens(text).forEach(w => {
      const s = stem(w);
      into.set(s, (into.get(s) || 0) + weight);
      const c = conceptOf(w);
      if (c) into.set(c, (into.get(c) || 0) + weight);
    });
    return into;
  }

  function buildIndex(cases) {
    const docs = cases.map(c => {
      const f = new Map();
      features(c.title, 3, f);
      features(c.problem, 2, f);
      features(c.rootCause, 1.5, f);
      features(c.solution, 1.5, f);
      features(c.subCategory + ' ' + c.category, 1.5, f);
      features([c.plan, c.impact, c.sector, c.solutionType].join(' '), 0.5, f);
      return { id: c.id, c, f };
    });
    const df = new Map();
    docs.forEach(d => d.f.forEach((_, k) => df.set(k, (df.get(k) || 0) + 1)));
    const idf = k => Math.log(1 + (docs.length - (df.get(k) || 0) + 0.5) / ((df.get(k) || 0) + 0.5));
    docs.forEach(d => {
      let n = 0;
      d.vec = new Map();
      d.f.forEach((tf, k) => { const v = (1 + Math.log(1 + tf)) * idf(k); d.vec.set(k, v); n += v * v; });
      d.norm = Math.sqrt(n) || 1;
    });
    return { docs, idf, byId: new Map(docs.map(d => [d.id, d])) };
  }

  /* Hasil: [{id, score (0..1), terms: kata query yang cocok}] */
  function search(index, query) {
    const words = [...new Set(rawTokens(query))];
    if (!words.length) return [];
    const out = [];
    index.docs.forEach(d => {
      let score = 0; const terms = [];
      words.forEach(w => {
        const s = stem(w), c = conceptOf(w);
        const sat = tf => tf / (tf + 1.2);
        let best = 0;
        if (d.f.has(s)) best = sat(d.f.get(s)) * index.idf(s);
        if (c && d.f.has(c)) best += 0.7 * sat(d.f.get(c)) * index.idf(c);
        if (!best && w.length >= 4) {
          for (const k of d.f.keys()) if (k[0] !== '#' && k.startsWith(w)) { best = 0.5 * sat(d.f.get(k)) * index.idf(k); break; }
        }
        if (best) { score += best * (GENERIC.has(w) ? 0.35 : 1); terms.push(w); }
      });
      if (score) out.push({ id: d.id, score: score * (0.4 + 0.6 * terms.length / words.length), terms, coverage: terms.length / words.length });
    });
    out.sort((a, b) => b.score - a.score);
    const top = out.length ? out[0].score : 1;
    return out.filter(r => r.score >= top * 0.15 && (words.length < 3 || r.coverage > 0.3 || r.score >= top * 0.35)).map(r => Object.assign(r, { score: r.score / top }));
  }

  const firstClause = t => {
    const s = String(t || '').split(/[.;]/)[0].trim();
    return s.length > 110 ? s.slice(0, 107).replace(/\s+\S*$/, '') + '…' : s;
  };
  const lower = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;

  /* F5: 3–5 kasus paling mirip, bobot tambahan sub-kategori & pola, usahakan lintas sektor. */
  function similar(index, id, n = 4) {
    const a = index.byId.get(id);
    if (!a) return [];
    const scored = index.docs.filter(d => d.id !== id).map(d => {
      let dot = 0;
      a.vec.forEach((v, k) => { if (d.vec.has(k)) dot += v * d.vec.get(k); });
      let s = dot / (a.norm * d.norm);
      if (d.c.subCategory === a.c.subCategory) s += 0.15;
      if (d.c.pattern === a.c.pattern && a.c.pattern !== 'lainnya') s += 0.22;
      return { d, s };
    }).sort((x, y) => y.s - x.s);
    /* PRD meminta 3–5 kasus: bila yang kuat kurang dari 3, tampilkan yang terdekat dengan penanda. */
    const top = scored.slice(0, Math.max(3, Math.min(n, scored.filter(x => x.s > 0.08).length)));
    if (top.length === n && !top.some(x => x.d.c.sector !== a.c.sector)) {
      const other = scored.find(x => x.d.c.sector !== a.c.sector);
      if (other) top[n - 1] = other;
    }
    return top.map(({ d, s }) => ({
      id: d.id, weak: s <= 0.12,
      difference: d.c.solutionType === a.c.solutionType
        ? `Sama-sama memakai ${lower(d.c.solutionType)}, tetapi kasus itu menempuh cara: ${lower(firstClause(d.c.solution))}.`
        : `Kasus ini mengandalkan ${lower(a.c.solutionType)}; kasus itu ${lower(d.c.solutionType)}: ${lower(firstClause(d.c.solution))}.`
    }));
  }

  /* Masking identitas (nama PT, singkatan, nama orang, sistem internal, kontak). */
  const LABEL = { perusahaan: '[perusahaan]', nama: '[nama]', sistem: '[sistem internal]', lokasi: '[lokasi]' };
  /* Kata umum dalam nama perusahaan: tidak boleh disamarkan bila berdiri sendiri. */
  const GENERIC_CO = new Set(('pt cv tbk persero group grup bank syariah asuransi jiwa sekuritas multifinance finance capital asset management dana pinjaman pasar ' +
    'coal energy energi mining mineral resources bara batu alam teknologi technology utama mandiri lestari prima makmur sejahtera indonesia nusantara investama contoh tambang').split(' '));
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keyOf = s => s.toLowerCase().replace(/[\s.-]+/g, '');
  const flex = t => t.split(/[\s-]+/).map(escRe).join('[\\s-]*');
  const titleCase = s => s.replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1).toLowerCase());

  function makeMasker(cases, extra) {
    const labels = new Map(), loose = new Set(), cased = new Set();
    /* strict = hanya cocok bila huruf besarnya sama (Judul Kapital / KAPITAL), supaya kata biasa tidak ikut tersamar. */
    const add = (term, type, strict) => {
      term = String(term || '').trim();
      if (term.length < 2) return;
      labels.set(keyOf(term), LABEL[type] || '[disamarkan]');
      if (!strict) loose.add(flex(term));
      else (term === term.toUpperCase() ? [term] : [term, term.toUpperCase(), titleCase(term)]).forEach(v => cased.add(flex(v)));
    };
    const wordCount = new Map();
    const companies = [...new Set(cases.map(c => String(c.company || '').trim()).filter(Boolean))];
    companies.forEach(full => {
      add(full, 'perusahaan');
      const inside = (full.match(/\(([^)]*)\)/g) || []).map(x => x.slice(1, -1));
      const outside = full.replace(/\([^)]*\)/g, ' ').replace(/^\s*(PT|CV)\.?\s+/i, '').replace(/,?\s+Tbk\.?/i, '');
      outside.split('&').concat(inside).forEach(part => {
        part = part.trim();
        if (part.length < 3) return;
        const words = part.split(/\s+/);
        if (words.every(w => GENERIC_CO.has(w.toLowerCase()))) return;
        add(part, 'perusahaan', words.length === 1);
        for (let k = 2; k < words.length; k++) {
          const head = words.slice(0, k);
          if (head.some(w => !GENERIC_CO.has(w.toLowerCase()))) add(head.join(' '), 'perusahaan', true);
        }
        if (words.length >= 3) add(words.map(w => w[0]).join('').toUpperCase(), 'perusahaan', true);
      });
      inside.forEach(x => x.split(/[&,/]/).forEach(a => { if (/^\s*[A-Z]{3,6}\s*$/.test(a)) add(a, 'perusahaan', true); }));
      new Set(outside.split(/[^\p{L}]+/u).filter(w => w.length >= 4 && !GENERIC_CO.has(w.toLowerCase()))).forEach(w => wordCount.set(w, (wordCount.get(w) || 0) + 1));
    });
    /* Kata khas yang dipakai beberapa perusahaan (nama grup). */
    wordCount.forEach((n, w) => { if (n >= 2) add(w, 'perusahaan', true); });
    cases.forEach(c => {
      const name = String(c.author || '').trim();
      if (name.length < 3) return;
      add(name, 'nama');
      const words = name.split(/\s+/).filter(w => w.length > 2);
      for (let i = 0; i + 1 < words.length && words.length > 2; i++) add(words[i] + ' ' + words[i + 1], 'nama', true);
    });
    (extra || []).forEach(m => add(m.term, m.type, /^[A-Za-z0-9-]{2,12}$/.test(m.term) && /[A-Z].*[A-Z]|\d/.test(m.term)));

    const build = (set, flags) => set.size ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + [...set].sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}\\p{N}])', flags) : null;
    const rules = [build(loose, 'giu'), build(cased, 'gu')].filter(Boolean);
    const lookup = m => labels.get(keyOf(m)) || '[disamarkan]';
    return text => {
      let s = String(text || '')
        .replace(/[\w.+-]+@[\w-]+\.[\w.-]+\w/g, '[kontak]')
        .replace(/(?<!\d)(?:\+62|08)[\d -]{8,14}\d/g, '[kontak]');
      rules.forEach(re => { s = s.replace(re, lookup); });
      /* Nama PT lain yang tidak ada di kolom Perusahaan. */
      return s.replace(/(?<![\p{L}\p{N}])PT\.?[ \t]+(?:\p{Lu}[\p{L}\p{N}&-]*)(?:[ \t]+\p{Lu}[\p{L}\p{N}&-]*){0,4}/gu, '[perusahaan]');
    };
  }

  /* Versi tanpa identitas: samarkan teks lalu buang kolom nama, perusahaan, divisi, jabatan, dan fungsi. */
  const IDENTITY = ['company', 'author', 'division', 'position', 'functionInvolved'];
  const UNIT = '(?:Departemen|Department|Dept\\.?|dept|Divisi|Division)';
  const CAPS = '\\p{Lu}[\\p{L}\\p{N}/-]*';
  /* Dalam bahasa Inggris nama unit mendahului kata unitnya; dalam bahasa Indonesia sesudahnya. */
  const UNIT_AFTER = '(?:Department|Dept\\.?|dept|Division|Section)';
  const unitRules = [
    new RegExp('(?<!\\p{L})' + UNIT + '\\s+(?!Heads?(?![\\p{L}]))' + CAPS + '(?:\\s+(?:&\\s+|dan\\s+)?' + CAPS + '){0,3}', 'gu'),
    new RegExp('(?<![\\p{L}\\p{N}])' + CAPS + '(?:\\s+(?:&\\s+)?' + CAPS + '){0,3}\\s+' + UNIT_AFTER + '(?![\\p{L}])(?!\\s+Heads?(?![\\p{L}]))', 'gu')
  ];
  function anonymize(cases, terms) {
    const mask = makeMasker(cases, terms);
    const clean = text => unitRules.reduce((s, re) => s.replace(re, '[divisi]'), mask(text));
    return cases.map(c => {
      const out = Object.assign({ key: c.key || titleKey(c.title) }, c);
      const unit = String(c.division || '').trim();
      const own = unit.length > 3 ? new RegExp('(?<=(?:Tim|Departemen|Divisi|Unit|Bagian)\\s)' + unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'gu') : null;
      ['title', 'problem', 'rootCause', 'solution', 'plan', 'impact'].forEach(f => { const t = clean(c[f]); out[f] = own ? t.replace(own, '[divisi]') : t; });
      IDENTITY.forEach(f => { delete out[f]; });
      return out;
    });
  }

  /* Istilah yang mungkin nama sistem, singkatan, atau lokasi: untuk diperiksa Admin. */
  const COMMON = new Set(('SOP SLA KPI AI IT HR IDR USD OJK PIC UAT API EV ROI DPK CSR WA SDM PDCA CAPEX OPEX BBM OHS TNA ERP BOQ CRM NPV ESG BEP KYC MPP MCU KPR ID BOD BRD TAT UI UX QA PDF RPA LT SMS FTE CFO RM PV HD POC SME YTD SPK HC HSE ' +
    'LLM NPL STP VPN SQL CPU PM PO DBA OCR MVP BA IP DB BM TL FGD EOD DC GPS UMKM EBITDA CEO IR UU SE IS OD PPT GIS PT OK NO II WhatsApp CxO kTon PoC DevOps GenAI SharePoint PowerPoint ChatGPT BigQuery NotebookLM OpEx MarComm').split(' '));
  function termCandidates(texts) {
    const n = new Map();
    texts.forEach(t => new Set(String(t).match(/(?<![\p{L}\p{N}[])(?:[A-Z][A-Z0-9]{1,9}|[A-Z]?[a-z]+[A-Z][A-Za-z]+)(?![\p{L}\p{N}\]])/gu) || []).forEach(w => {
      if (!COMMON.has(w) && !/^(?:[QWMHFBGLTYSV]\d+|FY\d+)$/.test(w)) n.set(w, (n.get(w) || 0) + 1);
    }));
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  /* Tebakan sektor dari kata umum pada nama perusahaan. Kosong bila ragu; Admin tetap memeriksa. */
  function guessSector(name) {
    const rules = [
      [/\bbank\b/i, 'Perbankan'],
      [/asset management|asuransi|sekuritas|multifinance|finance|insurance|securities|dana pinjaman|ventura|capital|cicil/i, 'Jasa Keuangan Non-Bank'],
      [/solar|surya|renewable|terbarukan|geothermal|panas bumi/i, 'Energi Terbarukan'],
      [/coal|mining|mines|tambang|mineral|bara|batu/i, 'Pertambangan & SDA'],
      [/tech|teknologi|digital|software/i, 'Teknologi']
    ];
    const hit = rules.find(([re]) => re.test(name || ''));
    return hit ? hit[1] : '';
  }

  /* AI5: pengelompokan awal dari kata penanda (judul paling berbobot) dan sub-kategori. */
  const patternRules = {};
  function guessPattern(c) {
    let best = 'lainnya', bestScore = 2.9;
    Object.entries(IBR.PATTERNS).forEach(([key, p]) => {
      if (!p.words) return;
      const re = patternRules[key] || (patternRules[key] = new RegExp('(?<![a-z0-9])(?:' + p.words + ')', 'g'));
      const hits = (text, cap) => Math.min(new Set(String(text || '').toLowerCase().match(re) || []).size, cap);
      const score = 3 * hits(c.title, 2) + hits(c.problem, 3) + hits(c.rootCause, 2) + 0.4 * hits(c.solution, 2) + (p.subs.includes(c.subCategory) ? 5 : 0);
      if (score > bestScore) { bestScore = score; best = key; }
    });
    return best;
  }

  /* Sidik judul: kunci pemetaan pola yang tidak berubah walau urutan baris Excel berubah, tanpa menyimpan judulnya. */
  function titleKey(title) {
    let h = 0x811c9dc5;
    for (const ch of String(title || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
    return 'j:' + h.toString(16).padStart(8, '0');
  }

  const thinData = c => (c.problem || '').length < 80 || !/\d/.test(c.impact || '');

  /* AI2: dua alternatif. Pendekatan IBR lain dengan pola sama diutamakan, lalu praktik umum. */
  function alternativesFor(c, all, override) {
    const general = list => list.map(([name, how, tradeoff]) => ({ name, how, tradeoff, sourceId: null }));
    if (override) return general(override);
    const peers = c.pattern === 'lainnya' ? [] : all
      .filter(x => x.id !== c.id && x.pattern === c.pattern && x.consent !== 'menolak')
      .sort((a, b) => (a.solutionType === c.solutionType) - (b.solutionType === c.solutionType) || b.score - a.score);
    const fromCases = peers.slice(0, 2).map(x => ({
      name: x.title, how: firstClause(x.solution) + '.', sourceId: x.id,
      tradeoff: (APPROACH[x.solutionType] || ['', 'Perlu diuji kesesuaiannya dengan kondisi unit Anda.'])[1]
    }));
    const p = IBR.PATTERNS[c.pattern] || IBR.PATTERNS.lainnya;
    const extra = general(c.pattern === 'lainnya' ? [p.alt] : [p.alt, IBR.PATTERNS.lainnya.alt]);
    return fromCases.concat(extra).slice(0, 2);
  }

  /* AI1–AI4: draf feedback berbasis aturan. */
  function draftAI(c, all) {
    const has = (t, re) => re.test(t || '');
    const overlap = () => {
      const a = features(c.rootCause, 1, new Map()), b = features(c.solution, 1, new Map());
      return [...a.keys()].filter(k => b.has(k)).length;
    };
    const timed = has(c.plan, /minggu|bulan|kuartal|hari|week|month|q[1-4]/i);
    const staged = String(c.plan || '').split(/[;\n]|\.\s/).filter(s => s.trim()).length >= 2;
    const P = c.problem || '', RC = c.rootCause || '';
    const levels = [
      P.length >= 130 && /\d/.test(P) ? 2 : P.length >= 80 ? 1 : 0,
      !RC ? 0 : RC.length >= 90 ? 2 : 1,
      !RC ? 0 : overlap() >= 2 || (RC.length >= 90 && (c.solution || '').length >= 90) ? 2 : 1,
      timed && staged ? 2 : timed || staged ? 1 : 0,
      /\d/.test(c.impact || '') ? (has(c.impact, /dari|from|baseline|menjadi/i) ? 2 : 1) : 0
    ];
    const text = [
      ['Masalah dijelaskan konkret dengan angka sehingga skalanya mudah dipahami.', 'Tambahkan angka baseline, frekuensi, dan dampak biaya agar besarnya masalah bisa dinilai.'],
      ['Akar masalah dirumuskan spesifik dan dapat ditindaklanjuti.', RC ? 'Dalami akar masalah (mis. 5-Why) dan sertakan bukti pendukungnya.' : 'Akar masalah belum dituliskan; validasi dulu sebelum menetapkan solusi.'],
      ['Solusi tersambung jelas dengan akar masalah.', 'Jelaskan bagian solusi mana yang menutup tiap akar masalah.'],
      ['Rencana bertahap dengan perkiraan waktu yang jelas.', 'Lengkapi rencana dengan tahapan, linimasa, penanggung jawab, dan syarat lanjut.'],
      ['Target dampak terukur dengan pembanding kondisi awal.', 'Rumuskan target dampak sebagai angka dari kondisi awal ke kondisi akhir, beserta cara ukurnya.']
    ];
    const dims = levels.map(l => ['Perlu diperkuat', 'Cukup', 'Kuat'][l]);
    const order = [0, 1, 2, 3, 4].sort((a, b) => levels[b] - levels[a]);
    const strengths = order.filter(i => levels[i] === 2).slice(0, 2).map(i => text[i][0]);
    if (strengths.length < 2) strengths.push('Topik yang diangkat relevan dengan kebutuhan ' + lower(c.category || 'unit kerja') + '.');
    if (strengths.length < 2) strengths.push('Arah solusi sudah disebutkan dan bisa dikembangkan.');
    const gaps = order.slice().reverse().filter(i => levels[i] < 2).slice(0, 3).map(i => text[i][1]);
    if (gaps.length < 2) gaps.push('Cantumkan risiko utama saat penerapan dan cara menjaganya setelah proyek selesai.');
    if (gaps.length < 2) gaps.push('Jelaskan syarat agar solusi bisa direplikasi di unit atau perusahaan lain.');

    const thin = thinData(c);
    const strong = levels.filter(l => l === 2).length;
    const summary = thin
      ? 'Informasi pada ringkasan masih terbatas. Feedback ini lebih tepat dibaca sebagai daftar pertanyaan untuk dilengkapi.'
      : strong >= 4 ? 'Alur dari masalah sampai dampak runtut; tantangan berikutnya menjaga hasil saat diterapkan secara penuh.'
      : strong >= 2 ? 'Fondasi sudah baik; beberapa bagian akan lebih meyakinkan bila dilengkapi bukti dan angka.'
      : 'Gagasan relevan dan layak dikembangkan dengan pendalaman masalah serta ukuran keberhasilan.';
    const questions = thin ? [
      'Seberapa sering masalah ini terjadi, dan apa dampaknya dalam angka?',
      RC ? 'Bukti apa yang menunjukkan akar masalah tersebut?' : 'Menurut data atau pengamatan, apa penyebab utamanya?',
      'Apa langkah pertama, siapa penanggung jawabnya, dan kapan selesai?',
      'Angka apa yang akan dibandingkan sebelum dan sesudah penerapan?'
    ] : [];
    const p = IBR.PATTERNS[c.pattern] || IBR.PATTERNS.lainnya;
    const o = (IBR.AI_OVERRIDES || {})[c.id] || {};
    return {
      status: 'draf', thin, dims,
      summary: o.summary || summary,
      strengths: o.strengths || strengths.slice(0, 2),
      gaps: o.gaps || gaps.slice(0, 3),
      questions,
      suspectedRC: RC ? '' : p.rc,
      alternatives: alternativesFor(c, all || [], o.practice),
      depthNote: ''
    };
  }

  /* F8: kelebihan & keterbatasan tiap jenis pendekatan. */
  const APPROACH = {
    'Digitalisasi & Otomasi Proses': ['Mengurangi kerja manual dan hasilnya konsisten.', 'Butuh biaya sistem, integrasi, dan perubahan kebiasaan.'],
    'Perbaikan Proses': ['Cepat dimulai dengan biaya relatif rendah.', 'Hasil bergantung pada disiplin pelaksanaan.'],
    'Data & Analitik': ['Keputusan lebih tepat dan masalah terdeteksi lebih dini.', 'Bergantung pada kualitas data dan tindak lanjut pengguna.'],
    'Kebijakan & Tata Kelola': ['Memperjelas kewenangan dan mengurangi risiko.', 'Perlu persetujuan lintas fungsi dan pemantauan kepatuhan.'],
    'Standardisasi Proses & Visual Control': ['Cepat diterapkan dan mudah dipahami pelaksana.', 'Hasil bergantung pada disiplin dan pengawasan rutin.'],
    'AI & Analitik Lanjutan': ['Mampu menangani pola rumit dan memberi peringatan lebih dini.', 'Butuh data historis berkualitas, keahlian, dan pemantauan model.'],
    'Data, Dashboard & Monitoring': ['Kondisi terlihat bersama sehingga tindak lanjut lebih cepat.', 'Bergantung pada kualitas data dan tindak lanjut pengguna.'],
    'Optimasi Operasi, Aset & Sumber Daya': ['Menaikkan hasil dari aset dan sumber daya yang sudah ada.', 'Perlu pengukuran yang akurat dan koordinasi operasional.'],
    'Strategi Bisnis & Operating Model': ['Berpotensi memberi dampak besar dan jangka panjang.', 'Waktu realisasi panjang dan perlu dukungan manajemen.'],
    'Redesain Lintas Fungsi & Governance': ['Menutup celah serah terima dan memperjelas kewenangan.', 'Perlu kesepakatan lintas fungsi dan pengelolaan perubahan.'],
    'Strategi Komersial & Sumber Daya': ['Mengarahkan sumber daya ke peluang bernilai tinggi.', 'Hasil dipengaruhi kondisi pasar.'],
    'Transisi Energi & Aset Operasional': ['Menekan biaya energi dan emisi dalam jangka panjang.', 'Investasi awal besar dan perlu kesiapan infrastruktur.'],
    'Pengembangan SDM': ['Memperkuat kemampuan yang bertahan lama.', 'Dampak lebih lambat terlihat dan sulit diukur.']
  };

  Object.assign(IBR, { engine: { buildIndex, search, similar, makeMasker, termCandidates, guessSector, titleKey, anonymize, guessPattern, draftAI, thinData, firstClause, APPROACH, tokens: rawTokens } });
})();
