/* State, penyimpanan lokal, dan "API" yang menyaring data berdasarkan peran.
   Di produksi, penyaringan ini WAJIB dijalankan di server. */
(function () {
  const IBR = window.IBR;
  const { engine } = IBR;
  /* IBR.REAL ada pada versi lengkap (data asli dari Excel): semua kasus tampil kecuali disembunyikan Admin. */
  const REAL = IBR.REAL || null;
  const KEY = REAL ? 'ibr-knowledge-hub:lengkap:v1' : 'ibr-knowledge-hub:v1';
  const ROLES = { user: 'Pengguna grup', reviewer: 'Reviewer', admin: 'Admin TechConnect' };

  function seed() {
    const cases = IBR.sampleCases();
    const ai = {};
    cases.forEach((c, i) => {
      ai[c.id] = engine.draftAI(c, cases);
      if (![9, 13, 17, 23, 27, 31, 33].includes(i)) ai[c.id].status = 'disetujui';
    });
    return {
      demo: true, cases, ai, role: 'user', compare: [],
      collections: [{ id: 'col-1', name: 'Ide untuk rapat Q1', ids: [] }],
      requests: [], votes: {}, reports: [], audit: [], searches: [], mask: IBR.DEFAULT_MASK.slice()
    };
  }

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
  const stale = !state || !Array.isArray(state.cases) || (REAL && state.dataVersion !== REAL.version);

  let cache = {};
  let storageOk = true;
  function save(dataChanged) {
    if (dataChanged) cache = {};
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; }
    catch (e) { storageOk = false; }
  }

  const isSensitive = c => c.sensitive || c.sector === 'Perbankan';

  /* Data awal versi lengkap: hanya isi Excel. Tidak ada koleksi, konten AI, atau pola buatan. */
  function seedReal(keep = {}) {
    /* Data lama yang masih memuat identitas tidak dibawa; hanya pengaturan Admin per kasus yang dipertahankan. */
    /* Dicocokkan menurut kunci judul: nomor kasus bisa bergeser saat Excel diperbarui. */
    const before = new Map((keep.cases || []).map(c => [c.key || engine.titleKey(c.title), c]));
    state = {
      demo: false, anonymous: true, dataVersion: REAL.version, cases: [], ai: {}, role: keep.role || 'admin', compare: [], collections: keep.collections || [],
      requests: keep.requests || [], votes: {}, reports: [], audit: keep.audit || [], searches: keep.searches || [], mask: (keep.anonymous && keep.mask) || [],
      hiddenMap: keep.hiddenMap || {}, verifiedMap: keep.verifiedMap || {}
    };
    importCases(REAL.cases, false, { patterns: REAL.patterns });
    state.cases.forEach(c => {
      const old = before.get(c.key || engine.titleKey(c.title));
      if (old) ['status', 'realized', 'consent', 'textChecked', 'manualReviewed', 'adminHidden'].forEach(f => { if (old[f] !== undefined) c[f] = old[f]; });
    });
    /* Feedback AI: tayang secara bawaan, tetapi ditandai belum ditinjau manusia. Keputusan Admin (ditinjau/disembunyikan/diedit) dipertahankan. */
    const gen = (IBR.AI && IBR.AI.items) || {};
    state.cases.forEach(c => {
      const o = before.get(c.key || engine.titleKey(c.title));
      const same = o && ['problem', 'rootCause', 'solution'].every(f => o[f] === c[f]);
      const g = gen[c.id], prev = same ? (keep.ai || {})[o.id] : null;
      if (prev && (prev.reviewed || prev.edited || prev.status === 'ditolak')) { state.ai[c.id] = prev; return; }
      if (g) state.ai[c.id] = Object.assign(JSON.parse(JSON.stringify(g)), {
        status: 'disetujui', reviewed: false,
        depthNote: ''
      });
    });
    return state;
  }
  function hiddenReasons(c) {
    const r = [];
    if (c.adminHidden) r.push('Disembunyikan Admin');
    if (c.consent === 'menolak') r.push('Peserta menolak');
    if (!REAL && !c.textChecked) r.push('Masking teks belum dicek');
    if (!REAL && isSensitive(c) && !c.manualReviewed) r.push('Menunggu review manual (sensitif)');
    return r;
  }

  const masker = () => cache.masker || (cache.masker = engine.makeMasker(state.cases, state.mask));

  /* Daftar kolom yang boleh dilihat non-admin (allowlist). Nilai, identitas, batch, deck tidak ikut. */
  function project(c) {
    const m = masker();
    return {
      id: c.id, level: c.level, grade: IBR.gradeOf(c.score), sector: c.sector, category: c.category, subCategory: c.subCategory,
      solutionType: c.solutionType, initiativeType: c.initiativeType, pattern: c.pattern, status: c.status,
      title: m(c.title), problem: m(c.problem), rootCause: m(c.rootCause), solution: m(c.solution),
      plan: m(c.plan), impact: m(c.impact),
      realized: c.realized ? { value: m(c.realized.value), date: c.realized.date } : null
    };
  }

  const isAdmin = () => state.role === 'admin';
  function cases() {
    const key = 'cases:' + state.role;
    if (!cache[key]) {
      cache[key] = isAdmin()
        ? state.cases.map(c => Object.assign({}, c, { hidden: hiddenReasons(c) }))
        : state.cases.filter(c => !hiddenReasons(c).length).map(project);
    }
    return cache[key];
  }
  const get = id => cases().find(c => c.id === id);
  const raw = id => state.cases.find(c => c.id === id);
  function index() {
    const key = 'index:' + state.role;
    return cache[key] || (cache[key] = engine.buildIndex(cases()));
  }

  /* Konten AI yang boleh tampil (hanya yang disetujui). Teksnya ikut dimasking untuk non-admin. */
  function aiFor(id) {
    const a = state.ai[id];
    return a && a.status === 'disetujui' ? aiView(a) : null;
  }
  /* Teks AI ikut dimasking untuk non-admin; tautan ke kasus yang tidak boleh dilihat dibuang. */
  function aiView(a) {
    if (isAdmin()) return a;
    const m = masker();
    return Object.assign({}, a, {
      summary: m(a.summary), strengths: a.strengths.map(m), gaps: a.gaps.map(m), questions: a.questions.map(m),
      suspectedRC: m(a.suspectedRC), why: (a.why || []).map(m), rcAI: a.rcAI ? { v: a.rcAI.v, r: m(a.rcAI.r) } : null,
      alternatives: a.alternatives.filter(x => !x.sourceId || get(x.sourceId))
        .map(x => ({ name: m(x.name), how: m(x.how), tradeoff: m(x.tradeoff), sourceId: x.sourceId }))
    });
  }

  /* F9: peringkat memakai nilai di belakang layar; nilainya tidak pernah dikembalikan. */
  function gallery(category, level) {
    const visible = new Set(cases().filter(c => !c.hidden || !c.hidden.length).map(c => c.id));
    const ranked = state.cases.filter(c => visible.has(c.id) && (!category || c.category === category) && (!level || c.level === level) && Number(c.score) >= (REAL ? 1 : 70))
      .sort((a, b) => b.score - a.score);
    const seen = {}, out = [];
    ranked.forEach(c => {
      const k = category && level ? 'x' : c.category + (level ? '' : '|' + c.level);
      seen[k] = (seen[k] || 0) + 1;
      if (seen[k] <= (category && level ? 3 : 1)) out.push(c.id);
    });
    return out.slice(0, 18);
  }

  const now = () => new Date().toISOString();
  function logOpen(id) {
    const last = state.audit[0];
    if (last && last.id === id && last.role === state.role && Date.now() - Date.parse(last.at) < 60000) return;
    state.audit.unshift({ at: now(), role: state.role, user: 'demo-' + state.role, id });
    state.audit.length = Math.min(state.audit.length, 500);
    save();
  }
  function logSearch(q, count) {
    if (state.searches[0] && state.searches[0].q === q && !state.searches[0].clicked) return;
    state.searches.unshift({ at: now(), q, count, clicked: false });
    state.searches.length = Math.min(state.searches.length, 500);
    save();
  }
  function logClick() {
    if (state.searches[0] && !state.searches[0].clicked) { state.searches[0].clicked = true; save(); }
  }

  /* Identitas penulis hanya dibuka ke peminta bila penulis setuju. */
  function revealedAuthor(id) {
    const ok = state.requests.some(r => r.caseId === id && r.by === state.role && r.status === 'Penulis setuju');
    const c = ok && raw(id);
    return c && c.author ? { author: c.author, position: c.position, company: c.company } : null;
  }

  function requestHandled(reqId, status) {
    const r = state.requests.find(x => x.id === reqId);
    if (r) { r.status = status; r.updated = now(); save(); }
  }

  /* Import Excel master: pemetaan nama kolom. */
  const COLS = {
    no: ['no'], level: ['level'], category: ['kategori', 'kategoriibr'], subCategory: ['subkategori'], solutionType: ['jenissolusi'], initiativeType: ['tipeinisiatif'],
    sector: ['sektor'], company: ['perusahaan', 'namaperusahaan', 'company'], author: ['nama', 'namapeserta'], position: ['jabatan'], division: ['divisi'],
    functionInvolved: ['fungsiyangterlibat', 'fungsi'], batch: ['batch'], solutionScope: ['lingkupjenissolusi'], score: ['nilaiibr', 'nilai'], deckLink: ['linkdeck', 'deck', 'linkfinalpresentationdeck'],
    title: ['judul', 'judulibr'], problem: ['latarbelakangmasalah', 'latarbelakang', 'masalah'], rootCause: ['rootcause', 'akarmasalah'],
    solution: ['solusi'], plan: ['implementationplan', 'rencanaimplementasi', 'rencana'], impact: ['expectedimpact', 'dampak'],
    status: ['statusimplementasi'], consent: ['persetujuanpeserta']
  };
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');

  function parseRows(rows) {
    const head = rows.findIndex(r => r.some(v => COLS.title.includes(norm(v))));
    if (head < 0) return null;
    const map = {};
    rows[head].forEach((h, i) => {
      Object.entries(COLS).forEach(([field, names]) => { if (map[field] === undefined && names.includes(norm(h))) map[field] = i; });
    });
    const out = rows.slice(head + 1).map(r => {
      const c = {};
      Object.keys(COLS).forEach(f => { c[f] = map[f] === undefined ? '' : String(r[map[f]] == null ? '' : r[map[f]]).trim(); });
      /* Sel bertuliskan "Buka deck": ambil alamat tautannya. */
      if (r.links && r.links[map.deckLink]) c.deckLink = r.links[map.deckLink];
      c.no = c.no.replace(/\.0+$/, '');
      return c;
    }).filter(c => c.title);
    return { cases: out, found: Object.keys(map), missing: Object.keys(COLS).filter(f => map[f] === undefined) };
  }

  /* Kunci pemetaan sektor: nama perusahaan, atau nomor baris bila perusahaan kosong. */
  const sectorKey = p => p.company || 'no:' + (p.no || p.title);

  function importCases(parsed, replace, settings = {}) {
    /* Mode tambah: kasus yang judulnya sudah ada dilewati. Sidik dihitung sebelum teks disamarkan. */
    const total = parsed.length;
    if (!replace) {
      const have = new Set(state.cases.map(c => c.key || engine.titleKey(c.title)));
      parsed = parsed.filter(p => !have.has(p.key || engine.titleKey(p.title)));
    }
    const added = parsed.length;
    if (replace) {
      if (state.demo) state.mask = [];
      Object.assign(state, { cases: [], ai: {}, requests: [], votes: {}, reports: [], compare: [], demo: false });
      state.collections.forEach(c => { c.ids = []; });
    }
    if (REAL) {
      /* Identitas hanya dipakai untuk menyamarkan teks, lalu dibuang; tidak pernah disimpan. */
      const withSector = parsed.map(p => Object.assign({}, p, { sector: p.sector || (settings.sectors || {})[sectorKey(p)] || '' }));
      parsed = engine.anonymize(withSector, state.mask.concat(settings.mask || []));
      settings = { patterns: settings.patterns };
    }
    mergeSettings(settings);
    let n = state.cases.reduce((m, c) => Math.max(m, Number(c.id.slice(4)) || 0), 0);
    const used = new Set(state.cases.map(c => c.id));
    const pad = x => 'IBR-' + String(x).padStart(3, '0');
    parsed.forEach(p => {
      let id = /^\d+$/.test(p.no || '') ? pad(p.no) : '';
      while (!id || used.has(id)) id = pad(++n);
      used.add(id);
      const level = IBR.LEVELS.find(l => p.level.toUpperCase().includes(l)) || p.level || '-';
      const c = Object.assign({}, p, {
        id, level, sector: p.sector || state.sectorMap[sectorKey(p)] || 'Belum dipetakan', category: p.category || 'Lainnya', subCategory: p.subCategory || '-',
        solutionType: p.solutionType || '-', initiativeType: p.initiativeType || '-',
        score: Math.round((Number(String(p.score).replace(',', '.')) || 0) * 100) / 100,
        status: IBR.STATUSES.find(s => norm(s) === norm(p.status)) || '',
        consent: norm(p.consent) === 'menolak' ? 'menolak' : norm(p.consent) === 'ya' ? 'ya' : 'belum',
        rootCause: /^[-–—]?$|^n\/?a$/i.test(p.rootCause) ? '' : p.rootCause,
        realized: null, textChecked: false, manualReviewed: false
      });
      c.sensitive = /risk|legal|compliance|kepatuhan/i.test(c.category);
      /* Pola yang pernah diverifikasi Admin didahulukan daripada file pengaturan. */
      const key = keyFor(c), checked = (state.verifiedMap || {})[key];
      /* Versi lengkap tidak menebak pola: tetap "Belum dikelompokkan" sampai Admin mengisinya. */
      c.pattern = checked || (state.patternMap || {})[key] || (REAL ? 'lainnya' : engine.guessPattern(c));
      c.adminHidden = Boolean((state.hiddenMap || {})[key]);
      c.patternVerified = Boolean(checked);
      delete c.no;
      state.cases.push(c);
    });
    if (!REAL) state.cases.forEach(c => { if (!state.ai[c.id]) state.ai[c.id] = engine.draftAI(c, state.cases); });
    save(true);
    return { added, skipped: total - added };
  }

  const keyFor = c => c.key || engine.titleKey(c.title);
  function mergeSettings(settings) {
    state.sectorMap = Object.assign({}, state.sectorMap, settings.sectors);
    state.patternMap = Object.assign({}, state.patternMap, settings.patterns);
    (settings.mask || []).forEach(m => { if (!state.mask.some(x => x.term === m.term)) state.mask.push(m); });
  }

  /* Draf yang belum ditinjau dibuat ulang; konten yang sudah ditinjau tidak ditimpa. */
  function refreshDrafts() {
    if (REAL) return;
    state.cases.forEach(c => { if (!state.ai[c.id] || state.ai[c.id].status === 'draf') state.ai[c.id] = engine.draftAI(c, state.cases); });
  }

  /* Terapkan file pengaturan ke data yang sudah ada tanpa impor ulang, sehingga hasil pengecekan tidak hilang. */
  function applySettings(settings) {
    /* Baris sektor dan masking berisi nama perusahaan: pada versi tanpa identitas hanya pola yang dipakai. */
    if (REAL) settings = { patterns: settings.patterns };
    mergeSettings(settings);
    let patterns = 0, sectors = 0;
    state.cases.forEach(c => {
      const p = (settings.patterns || {})[keyFor(c)];
      if (p && p !== c.pattern && !c.patternVerified) { c.pattern = p; patterns++; }
      const s = (settings.sectors || {})[c.company || 'no:' + Number(c.id.slice(4))];
      if (s && c.sector === 'Belum dipetakan') { c.sector = s; sectors++; }
    });
    if (patterns) refreshDrafts();
    save(true);
    return { patterns, sectors, mask: (settings.mask || []).length };
  }

  /* Verifikasi atau koreksi pola oleh Admin. */
  function setPattern(ids, pattern) {
    let changed = false;
    ids.forEach(id => {
      const c = raw(id);
      if (!c) return;
      if (pattern && pattern !== c.pattern) { c.pattern = pattern; changed = true; }
      c.patternVerified = true;
      const entry = { [keyFor(c)]: c.pattern };
      state.patternMap = Object.assign({}, state.patternMap, entry);
      state.verifiedMap = Object.assign({}, state.verifiedMap, entry);
    });
    if (changed) refreshDrafts();
    save(true);
  }

  /* Admin menentukan kasus mana yang tidak ditampilkan; pilihan diingat saat impor ulang. */
  function setHidden(ids, hidden) {
    const set = new Set(ids), map = Object.assign({}, state.hiddenMap);
    state.cases.forEach(c => {
      if (!set.has(c.id)) return;
      c.adminHidden = hidden;
      if (hidden) map[keyFor(c)] = true; else delete map[keyFor(c)];
    });
    state.hiddenMap = map;
    save(true);
  }

  if (stale) { if (REAL) seedReal(state || {}); else state = seed(); save(true); }

  function removeCase(id) {
    state.cases = state.cases.filter(c => c.id !== id);
    delete state.ai[id]; delete state.votes[id];
    state.compare = state.compare.filter(x => x !== id);
    state.collections.forEach(c => { c.ids = c.ids.filter(x => x !== id); });
    state.requests = state.requests.filter(r => r.caseId !== id);
    state.reports = state.reports.filter(r => r.caseId !== id);
    save(true);
  }

  IBR.store = {
    ROLES, get state() { return state; }, get storageOk() { return storageOk; },
    save, cases, get, raw, index, aiFor, aiView, gallery, hiddenReasons, isSensitive, project, masker,
    logOpen, logSearch, logClick, revealedAuthor, requestHandled, parseRows, importCases, sectorKey, applySettings, setPattern, setHidden, removeCase, full: Boolean(REAL),
    setRole(r) { state.role = r; save(true); },
    reset() { const role = state.role; if (REAL) seedReal({ role }); else { state = seed(); state.role = role; } save(true); }
  };
})();
