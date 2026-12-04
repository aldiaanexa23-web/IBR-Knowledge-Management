/* Halaman pengguna: beranda, pencarian, detail, peta, bandingkan, galeri, koleksi. */
(function () {
  const IBR = window.IBR;
  const { store, engine, ui, views } = IBR;
  const { esc, icon, card, empty, pageHead, select, statusBadge, patternName } = ui;

  const searchForm = (q, big) => `<form class="searchbar ${big ? 'big' : ''}" data-search role="search">
    ${icon('search')}<input name="q" type="search" value="${esc(q || '')}" placeholder="${big ? 'Contoh: antrean dump truck di loading point' : 'Ketik masalah Anda (Indonesia / English)'}" aria-label="Cari masalah" autocomplete="off">
    <button class="btn primary" type="submit">Cari<span class="hide-sm"> solusi</span></button></form>`;
  const count = (list, key) => list.reduce((m, c) => (m[c[key]] = (m[c[key]] || 0) + 1, m), {});

  views.home = el => {
    const list = store.cases();
    const patterns = Object.entries(count(list, 'pattern')).filter(([k]) => k !== 'lainnya').sort((a, b) => b[1] - a[1]).slice(0, 6);
    const cats = Object.entries(count(list, 'category')).sort((a, b) => b[1] - a[1]);
    const proven = list.filter(c => c.status === 'Dampak terealisasi' || c.status === 'Implementasi').slice(0, 3);
    const examples = ['antrean dump truck di loading point', 'rekonsiliasi masih manual', 'claim processing is slow', 'turnover karyawan baru tinggi'];
    const grouped = patterns.length > 0;
    const subs = Object.entries(count(list, 'subCategory')).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const stats = [['Kasus tersedia', list.length]].concat(IBR.LEVELS.map(l => [l, list.filter(c => c.level === l).length]), [['Sektor', new Set(list.map(c => c.sector)).size]]);
    const running = list.filter(c => c.status === 'Implementasi' || c.status === 'Dampak terealisasi').length;
    if (running) stats.push(['Sudah diimplementasi', running]);
    el.innerHTML = `
      <section class="hero">
        <span class="eyebrow">IBR Knowledge Hub</span>
        <h1>Masalah apa yang sedang Anda hadapi?</h1>
        <p>Cari tahu apakah sudah pernah dipecahkan di grup, lengkap dengan akar masalah, solusi, dan rencananya.</p>
        ${searchForm('', true)}
        <div class="chips"><span class="muted">Coba:</span>${examples.map(x => `<a class="chip" href="#/cari?q=${encodeURIComponent(x)}" data-q="${esc(x)}">${esc(x)}</a>`).join('')}</div>
        <dl class="stats">${stats.map(([k, n]) => `<div><dt>${esc(k)}</dt><dd>${n}</dd></div>`).join('')}</dl>
      </section>
      ${list.length ? '' : empty('Belum ada kasus yang tayang', store.state.role === 'admin' ? 'Impor data lewat menu Admin.' : 'Admin sedang menyiapkan data.')}
      <section class="block"><div class="block-head"><h2>${grouped ? 'Pola masalah yang sering muncul' : 'Sub-kategori terbanyak'}</h2><a href="#/peta">Lihat peta masalah ${icon('arrow')}</a></div>
        <div class="tiles">${(grouped ? patterns : subs).map(([k, n]) => {
          const key = grouped ? 'pattern' : 'subCategory';
          return `<a class="card tile" href="#/cari?${key}=${encodeURIComponent(k)}"><strong>${esc(grouped ? patternName(k) : k)}</strong><span class="muted">${n} kasus · ${new Set(list.filter(c => c[key] === k).map(c => c.sector)).size} sektor</span></a>`;
        }).join('')}</div></section>
      ${proven.length ? `<section class="block"><div class="block-head"><h2>Sudah dijalankan di lapangan</h2><a href="#/cari">Semua kasus ${icon('arrow')}</a></div>
        <div class="grid">${proven.map(c => card(c)).join('')}</div></section>` : ''}
      <section class="block"><div class="block-head"><h2>Jelajahi per kategori</h2></div>
        <div class="chips">${cats.map(([k, n]) => `<a class="chip big" href="#/cari?category=${encodeURIComponent(k)}">${esc(k)} <b>${n}</b></a>`).join('')}</div></section>`;
  };

  const FILTERS = [['level', 'Level'], ['sector', 'Sektor'], ['category', 'Kategori'], ['subCategory', 'Sub-kategori'], ['pattern', 'Pola masalah'], ['solutionType', 'Jenis Solusi'], ['initiativeType', 'Tipe Inisiatif'], ['status', 'Status implementasi']];

  views.search = (el, params) => {
    const q = (params.get('q') || '').trim();
    const all = store.cases();
    let results = q ? engine.search(store.index(), q).map(r => ({ c: store.get(r.id), r })) : all.map(c => ({ c }));
    const base = results.map(x => x.c);
    const match = (c, k) => { const v = params.get(k); return !v || ((k === 'status' && v === '-') ? !c.status : c[k] === v); };
    results = results.filter(x => FILTERS.every(([k]) => match(x.c, k)));
    const active = FILTERS.filter(([k]) => params.get(k));
    const options = k => {
      const pool = base.filter(c => FILTERS.every(([other]) => other === k || match(c, other)));
      const n = count(pool, k);
      let keys = Object.keys(n);
      if (params.get(k) && !keys.includes(params.get(k))) keys.push(params.get(k));
      if (k === 'status') return IBR.STATUSES.filter(s => keys.includes(s)).map(s => [s, `${s} (${n[s] || 0})`]).concat(n[''] ? [['-', `Belum diisi (${n['']})`]] : []);
      const order = k === 'pattern' ? Object.keys(IBR.PATTERNS) : k === 'level' ? IBR.LEVELS : null;
      return keys.filter(Boolean).sort(order ? (a, b) => ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99) : undefined).map(v => [v, `${k === 'pattern' ? patternName(v) : v} (${n[v] || 0})`]);
    };
    const label = (k, v) => k === 'pattern' ? patternName(v) : v === '-' ? 'Belum diisi' : v;
    const without = k => { const p = new URLSearchParams(params); p.delete(k); return '#/cari?' + p; };
    const note = x => {
      if (!x.r) return '';
      const pct = x.r.score > 0.75 ? 'Sangat relevan' : x.r.score > 0.45 ? 'Relevan' : 'Mungkin relevan';
      return `<span class="rel">${icon('spark')} ${pct}</span> cocok pada: ${x.r.terms.slice(0, 4).map(esc).join(', ')}`;
    };

    el.innerHTML = `
      ${pageHead(q ? 'Hasil pencarian' : 'Katalog kasus', q ? 'Diurutkan dari yang paling relevan dengan masalah Anda.' : 'Seluruh IBR yang bisa Anda akses.')}
      ${searchForm(q)}
      <div class="split">
        <aside><details class="card filters" ${window.innerWidth > 900 || active.length ? 'open' : ''}><summary>${icon('filter')} Filter ${active.length ? `<b class="count">${active.length}</b>` : ''}</summary>
          <form id="filters">${FILTERS.filter(([k]) => !(store.full && k === 'status')).map(([k, l]) => select(k, l, options(k), params.get(k))).join('')}
          ${active.length ? `<a class="btn ghost block-btn" href="#/cari${q ? '?q=' + encodeURIComponent(q) : ''}">Hapus semua filter</a>` : ''}</form></details></aside>
        <div>
          <div class="result-bar"><span><b>${results.length}</b> kasus${q ? ` untuk “${esc(q)}”` : ''}</span>
            <span class="chips">${active.map(([k]) => `<a class="chip on" href="${esc(without(k))}">${esc(label(k, params.get(k)))} ${icon('x')}</a>`).join('')}</span></div>
          ${results.length ? `<div class="grid two">${results.map(x => card(x.c, { note: note(x), from: q ? 'search' : '' })).join('')}</div>`
            : empty('Belum ada kasus yang cocok', 'Coba kata lain yang menggambarkan masalahnya, atau kurangi filter.', '<a class="btn" href="#/cari">Lihat semua kasus</a>')}
        </div>
      </div>`;

    el.querySelector('#filters').addEventListener('change', e => {
      const p = new URLSearchParams(params);
      if (e.target.value) p.set(e.target.name, e.target.value); else p.delete(e.target.name);
      if (e.target.name === 'category') p.delete('subCategory');
      location.hash = '#/cari?' + p;
    });
  };

  const textBlock = (n, title, text, extra = '') => `<section class="step"><span class="step-no">${n}</span><div><h2>${title}</h2>${text ? `<p>${esc(text)}</p>` : ''}${extra}</div></section>`;

  const aiTag = a => a.reviewed === false ? 'AI · belum ditinjau manusia' : 'AI · sudah ditinjau';
  function aiPanel(c, a) {
    if (!a && store.full) return `<section class="card"><h2>Feedback AI</h2><p class="muted">Belum tersedia untuk kasus ini, atau disembunyikan oleh Admin.</p></section>`;
    if (!a) return `<section class="card ai"><div class="ai-head"><h2>${icon('spark')} Feedback & alternatif</h2><span class="badge st-none">Menunggu review</span></div>
      <p class="muted">Konten AI untuk kasus ini belum disetujui reviewer, sehingga belum ditampilkan.</p></section>`;
    const vote = store.state.votes[c.id];
    const body = ui.dimsHtml(a, c) + (a.thin
      ? `<div class="callout">${icon('flag')}<span><b>Data tipis.</b> Berikut pertanyaan yang membantu melengkapi kasus ini, bukan penilaian.</span></div>
         <ul class="q-list">${a.questions.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
      : `<div class="two-col"><div><h3 class="good">Kekuatan</h3>${a.strengths.length ? `<ul>${a.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted small">Belum ada unsur yang memenuhi syarat kekuatan.</p>'}</div>
         <div><h3 class="gap">Celah yang bisa diperkuat</h3><ul>${a.gaps.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`);
    return `<section class="card ai"><div class="ai-head"><h2>${icon('spark')} Feedback</h2><span class="badge ai-badge">${aiTag(a)}</span></div>
      <p class="summary">${esc(a.summary)}</p>${body}
      ${a.depthNote ? `<p class="muted small">${esc(a.depthNote)}</p>` : ''}
      <div class="vote no-print"><span>Apakah feedback ini berguna?</span>
        <button class="btn sm ${vote === 'up' ? 'on' : ''}" data-vote="up" aria-pressed="${vote === 'up'}">${icon('up')} Berguna</button>
        <button class="btn sm ${vote === 'down' ? 'on' : ''}" data-vote="down" aria-pressed="${vote === 'down'}">${icon('down')} Kurang</button>
        <button class="btn sm ghost" data-report>${icon('flag')} Laporkan</button></div></section>
      ${a.alternatives.length ? `<section class="card ai"><div class="ai-head"><h2>Alternatif solusi</h2><span class="badge ai-badge">${aiTag(a)}</span></div>
        <div class="alts">${a.alternatives.map((x, i) => `<article><span class="eyebrow">Alternatif ${i + 1} · ${x.sourceId ? 'Dari IBR lain di grup' : 'Praktik umum'}</span>
          <h3>${esc(x.name)}</h3><p>${esc(x.how)}</p><p class="trade"><b>Trade-off:</b> ${esc(x.tradeoff)}</p>
          ${x.sourceId && store.get(x.sourceId) ? `<a href="#/kasus/${esc(x.sourceId)}">Buka kasus ${icon('arrow')}</a>` : ''}</article>`).join('')}</div></section>` : ''}`;
  }

  views.detail = (el, params, id) => {
    const c = store.get(id);
    if (!c) { el.innerHTML = empty('Kasus tidak tersedia', 'Kasus ini tidak ditemukan atau belum dibuka untuk peran Anda.', '<a class="btn" href="#/cari">Kembali ke katalog</a>'); return; }
    store.logOpen(id);
    const a = store.aiFor(id);
    const sims = engine.similar(store.index(), id, 4);
    const admin = store.state.role === 'admin';
    const author = store.revealedAuthor(id);
    const req = store.state.requests.find(r => r.caseId === id && r.by === store.state.role);
    const saved = store.state.collections.some(x => x.ids.includes(id));
    const inCmp = store.state.compare.includes(id);
    const rc = c.rootCause ? '' : `<p class="muted">Penulis tidak mencantumkan root cause.</p>
      ${a && a.suspectedRC ? `<div class="guess"><span class="badge guess-badge">Dugaan AI — perlu divalidasi</span><p>${esc(a.suspectedRC)}</p></div>` : ''}`;
    const meta = [['Sektor', c.sector], ['Level', c.level], ['Kategori', c.category], ['Sub-kategori', c.subCategory], ['Jenis solusi', c.solutionType], ['Tipe inisiatif', c.initiativeType], ['Pola masalah', patternName(c.pattern) + (admin && !store.full && !c.patternVerified && c.pattern !== 'lainnya' ? ' (dikelompokkan AI)' : '')]];

    el.innerHTML = `
      <a class="back no-print" href="#/cari" data-back>${icon('back')} Kembali</a>
      <header class="detail-head">
        <div class="case-top"><span class="tag sector">${esc(c.sector)}</span><span class="tag">${esc(c.level)}</span>${statusBadge(c.status)}<span class="muted small">${esc(c.id)}</span></div>
        <h1>${esc(c.title)}</h1>
        ${c.hidden && c.hidden.length ? `<p class="warn-line">${icon('lock')} Belum tayang untuk pengguna: ${esc(c.hidden.join(', '))}</p>` : ''}
      </header>
      <div class="split detail">
        <div class="main-col">
          <section class="card story">
            ${textBlock(1, 'Masalah', c.problem)}
            ${textBlock(2, 'Root cause', c.rootCause, rc)}
            ${textBlock(3, 'Solusi', c.solution)}
            ${textBlock(4, 'Rencana implementasi', c.plan || 'Tidak dicantumkan.')}
            ${textBlock(5, 'Dampak yang diharapkan', c.impact || 'Tidak dicantumkan.')}
            ${store.full ? '' : `<div class="realized ${c.realized ? '' : 'none'}"><span class="eyebrow">Hasil di lapangan</span>
              ${c.realized ? `<p><b>${esc(c.realized.value)}</b></p><p class="muted small">Diperbarui ${esc(ui.fmtDate(c.realized.date))} · status: ${esc(c.status || '-')}</p>`
                : `<p>Belum ada angka realisasi. Status saat ini: <b>${esc(c.status || 'belum diisi')}</b>.</p>`}</div>`}
          </section>
          ${aiPanel(c, a)}
        </div>
        <aside class="side">
          <div class="card contact no-print">
            ${author ? `<h3>Penulis bersedia dihubungi</h3><p><b>${esc(author.author)}</b><br>${esc(author.position)} · ${esc(author.company)}</p>`
              : `<h3>Ingin berdiskusi lebih dalam?</h3><p class="muted">${store.full ? 'Identitas penulis tidak ditampilkan. Admin yang meneruskan permintaan Anda.' : 'Identitas penulis baru dibuka bila penulis setuju.'}</p>
                 ${req ? `<p class="badge st-pilot">Permintaan: ${esc(req.status)}</p>` : `<button class="btn primary block-btn" data-contact>${icon('mail')} Minta dihubungkan</button>`}`}
            <div class="btn-row">
              <button class="btn sm ${saved ? 'on' : ''}" data-act="save" data-id="${esc(id)}">${icon('bookmark')} ${saved ? 'Tersimpan' : 'Simpan'}</button>
              <button class="btn sm ${inCmp ? 'on' : ''}" data-act="compare" data-id="${esc(id)}">${icon('compare')} ${inCmp ? 'Dipilih' : 'Bandingkan'}</button>
              <button class="btn sm" data-print>${icon('print')} PDF</button>
              ${admin ? `<a class="btn sm" href="#/admin/kasus/${esc(id)}">${icon('settings')} Edit</a>` : ''}
            </div></div>
          <div class="card"><dl class="meta">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
          ${admin ? `<div class="card admin-only"><span class="eyebrow">${icon('lock')} Hanya Admin</span><dl class="meta">${(store.full ? [] : [['Perusahaan', c.company], ['Penulis', c.author], ['Jabatan', c.position], ['Divisi', c.division], ['Fungsi terlibat', c.functionInvolved]]).concat([['Batch', c.batch], ['Lingkup solusi', c.solutionScope], ['Nilai IBR', c.score || '-'], ['Link deck', c.deckLink || '-']]).map(([k, v]) => `<div><dt>${k}</dt><dd>${/^https?:\/\//i.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">Buka deck</a>` : esc(v || '-')}</dd></div>`).join('')}</dl></div>` : ''}
          <div class="card no-print"><h3>Kasus serupa</h3>
            ${sims.length ? `<ul class="similar">${sims.map(s => { const x = store.get(s.id); return `<li><a href="#/kasus/${esc(x.id)}">${esc(x.title)}</a>
              <span class="case-top"><span class="tag sector">${esc(x.sector)}</span>${x.sector !== c.sector ? '<span class="tag cross">Lintas sektor</span>' : ''}${s.weak ? '<span class="tag">Kemiripan rendah</span>' : ''}</span><p>${esc(s.difference)}</p></li>`; }).join('')}</ul>`
              : '<p class="muted">Belum ada kasus yang cukup mirip.</p>'}</div>
        </aside>
      </div>`;

    el.querySelectorAll('[data-vote]').forEach(b => b.onclick = () => {
      const v = store.state.votes;
      if (v[id] === b.dataset.vote) delete v[id]; else { v[id] = b.dataset.vote; ui.toast('Terima kasih atas penilaian Anda.'); }
      store.save(); IBR.render();
    });
    const rep = el.querySelector('[data-report]');
    if (rep) rep.onclick = () => ui.modal('Laporkan feedback',
      '<label class="field"><span>Apa yang keliru atau kurang pantas?</span><textarea name="reason" rows="4" required></textarea></label>',
      fd => { store.state.reports.unshift({ id: 'rp-' + Date.now(), caseId: id, reason: fd.get('reason'), at: new Date().toISOString(), status: 'Baru' }); store.save(); ui.toast('Laporan terkirim ke reviewer.'); }, 'Kirim laporan');
    const ct = el.querySelector('[data-contact]');
    if (ct) ct.onclick = () => ui.modal('Minta dihubungkan dengan penulis', `
      <p class="muted">${store.full ? 'Permintaan dicatat untuk Admin TechConnect, yang meneruskannya ke penulis. Identitas penulis tidak ditampilkan di aplikasi.' : 'Permintaan dikirim ke Admin TechConnect. Admin menghubungi penulis, dan identitasnya dibuka hanya bila penulis setuju.'}</p>
      <label class="field"><span>Nama Anda</span><input name="name" required maxlength="80"></label>
      <label class="field"><span>Email kantor</span><input name="email" type="email" required maxlength="120"></label>
      <label class="field"><span>Yang ingin didiskusikan</span><textarea name="message" rows="4" required maxlength="1000"></textarea></label>`,
      fd => { store.state.requests.unshift({ id: 'rq-' + Date.now(), caseId: id, by: store.state.role, name: fd.get('name'), email: fd.get('email'), message: fd.get('message'), at: new Date().toISOString(), status: 'Baru' }); store.save(); IBR.render(); ui.toast('Permintaan terkirim ke Admin TechConnect.'); }, 'Kirim permintaan');
    el.querySelector('[data-print]').onclick = () => ui.savePdf(`${c.id}.pdf`);
  };

  views.map = (el, params) => {
    const list = store.cases();
    const asked = params.get('by');
    const by = asked === 'category' || asked === 'pattern' ? asked : list.some(c => c.pattern !== 'lainnya') ? 'pattern' : 'category';
    const cols = IBR.SECTORS.filter(s => list.some(c => c.sector === s)).concat([...new Set(list.map(c => c.sector))].filter(s => !IBR.SECTORS.includes(s)));
    const n = count(list, by);
    const order = Object.keys(IBR.PATTERNS);
    const rows = Object.keys(n).sort(by === 'pattern' ? (a, b) => order.indexOf(a) - order.indexOf(b) : (a, b) => n[b] - n[a]);
    const cell = (r, s) => list.filter(c => c[by] === r && c.sector === s);
    const max = Math.max(1, ...rows.flatMap(r => cols.map(s => cell(r, s).length)));
    const name = r => by === 'pattern' ? patternName(r) : r;
    const sr = params.get('row'), sc = params.get('col');
    const picked = sr ? list.filter(c => c[by] === sr && (!sc || c.sector === sc)) : [];
    const link = (r, s) => `#/peta?by=${by}&row=${encodeURIComponent(r)}${s ? '&col=' + encodeURIComponent(s) : ''}`;

    el.innerHTML = `
      ${pageHead('Peta masalah', 'Lihat masalah yang berulang lintas sektor. Klik sel untuk membuka daftar kasusnya.',
        `<div class="seg" role="group" aria-label="Kelompokkan menurut"><a class="${by === 'pattern' ? 'on' : ''}" href="#/peta?by=pattern">Pola masalah</a><a class="${by === 'category' ? 'on' : ''}" href="#/peta?by=category">Kategori</a></div>`)}
      ${rows.length ? `<div class="card table-wrap"><table class="heat"><thead><tr><th scope="col">${by === 'pattern' ? 'Pola masalah' : 'Kategori'}</th>${cols.map(s => `<th scope="col">${esc(s)}</th>`).join('')}<th scope="col">Total</th></tr></thead>
        <tbody>${rows.map(r => `<tr><th scope="row">${esc(name(r))}</th>${cols.map(s => {
          const k = cell(r, s).length;
          if (!k) return '<td><span class="cell zero">·</span></td>';
          const alpha = 0.14 + 0.86 * k / max;
          return `<td><a class="cell ${alpha > 0.55 ? 'dark' : ''} ${sr === r && sc === s ? 'sel' : ''}" style="background:rgba(30,78,216,${alpha.toFixed(2)})" href="${esc(link(r, s))}" aria-label="${esc(name(r))}, ${esc(s)}: ${k} kasus">${k}</a></td>`;
        }).join('')}<td><a class="cell total" href="${esc(link(r))}">${n[r]}</a></td></tr>`).join('')}</tbody></table></div>` : empty('Belum ada data', 'Peta muncul setelah ada kasus yang tayang.')}
      ${sr ? `<section class="block" id="picked"><div class="block-head"><h2>${esc(name(sr))}${sc ? ' · ' + esc(sc) : ''} <span class="muted">(${picked.length})</span></h2></div><div class="grid">${picked.map(c => card(c)).join('')}</div></section>` : ''}`;
    if (sr) setTimeout(() => el.querySelector('#picked')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };

  views.compare = el => {
    const items = store.state.compare.map(store.get).filter(Boolean);
    if (items.length < 2) {
      el.innerHTML = pageHead('Bandingkan kasus', 'Tampilkan 2–3 kasus berdampingan untuk bahan diskusi.') +
        empty(items.length ? 'Pilih satu kasus lagi' : 'Belum ada kasus dipilih', 'Tekan ikon bandingkan pada kartu kasus. Maksimal 3 kasus.', '<a class="btn primary" href="#/cari">Pilih kasus</a>') +
        (items.length ? `<div class="grid">${items.map(c => card(c)).join('')}</div>` : '');
      return;
    }
    const row = (label, fn) => `<tr><th scope="row">${label}</th>${items.map(c => `<td>${fn(c)}</td>`).join('')}</tr>`;
    const synth = c => {
      const base = engine.APPROACH[c.solutionType] || ['Pendekatan sesuai konteks penulis.', 'Perlu diuji kesesuaiannya.'];
      const a = store.aiFor(c.id);
      const pro = [base[0]].concat(a && !a.thin ? a.strengths.slice(0, 1) : []);
      if (c.realized) pro.push('Sudah ada angka realisasi di lapangan.');
      const con = [base[1]].concat(a && !a.thin ? a.gaps.slice(0, 1) : []);
      if (!c.rootCause) con.push('Root cause belum dituliskan penulis.');
      return `<b class="good">Kelebihan</b><ul>${pro.map(x => `<li>${esc(x)}</li>`).join('')}</ul><b class="gap">Keterbatasan</b><ul>${con.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    };
    const t = k => c => esc(c[k] || '—');
    el.innerHTML = `
      ${pageHead('Bandingkan kasus', `${items.length} kasus berdampingan`, `<button class="btn no-print" id="clear-cmp">Kosongkan</button><button class="btn primary no-print" id="print-cmp">${icon('print')} Ekspor PDF</button>`)}
      <div class="card table-wrap"><table class="cmp"><thead><tr><th></th>${items.map(c => `<th scope="col"><a href="#/kasus/${esc(c.id)}">${esc(c.title)}</a><button class="link no-print" data-act="compare" data-id="${esc(c.id)}">Hapus</button></th>`).join('')}</tr></thead><tbody>
        ${row('Sektor', t('sector'))}${row('Level', t('level'))}${store.full ? '' : row('Status', c => statusBadge(c.status))}${row('Jenis solusi', t('solutionType'))}
        ${row('Masalah', t('problem'))}${row('Root cause', c => c.rootCause ? esc(c.rootCause) : '<span class="muted">Tidak dicantumkan penulis</span>')}${row('Solusi', t('solution'))}${row('Rencana', t('plan'))}${row('Dampak diharapkan', t('impact'))}
        ${store.full ? '' : row('Hasil di lapangan', c => c.realized ? esc(c.realized.value) : '<span class="muted">Belum ada</span>')}
        ${store.full && !items.some(c => store.aiFor(c.id)) ? '' : row('Sintesis<br><span class="badge ai-badge">Otomatis</span>', synth)}
      </tbody></table></div>
      <p class="muted small">Sintesis disusun otomatis dari jenis pendekatan dan feedback AI${store.full ? ' (sebagian belum ditinjau manusia)' : ' yang sudah ditinjau'}. Gunakan sebagai pemantik diskusi.</p>`;
    el.querySelector('#clear-cmp').onclick = () => { store.state.compare = []; store.save(); IBR.render(); };
    el.querySelector('#print-cmp').onclick = () => ui.savePdf('Perbandingan-kasus.pdf');
  };

  views.gallery = (el, params) => {
    const cat = params.get('category') || '', level = params.get('level') || '';
    const items = store.gallery(cat, level).map(store.get).filter(Boolean);
    const cats = [...new Set(store.cases().map(c => c.category))].sort();
    const note = c => {
      const a = store.aiFor(c.id);
      if (store.full && !a) return '';
      return `<span class="rel">${icon('star')} Yang membuatnya kuat</span> ${a && !a.thin ? esc(a.strengths.join(' ')) : 'Anotasi menunggu review.'}`;
    };
    el.innerHTML = `
      ${pageHead('Galeri contoh terbaik', store.full ? 'Kasus dengan Nilai IBR tertinggi per kategori dan level. Nilainya tidak ditampilkan.' : 'Referensi standar IBR per kategori dan level, untuk peserta batch baru.')}
      <form class="card inline-filters" id="gal">${select('category', 'Kategori', cats, cat)}${select('level', 'Level', IBR.LEVELS, level)}</form>
      ${items.length ? `<div class="grid">${items.map(c => card(c, { note: note(c) })).join('')}</div>` : empty('Belum ada contoh unggulan', 'Coba kategori atau level lain.')}`;
    el.querySelector('#gal').addEventListener('change', e => {
      const p = new URLSearchParams(params);
      if (e.target.value) p.set(e.target.name, e.target.value); else p.delete(e.target.name);
      location.hash = '#/galeri?' + p;
    });
  };

  views.collections = el => {
    const st = store.state;
    const reqs = st.requests.filter(r => r.by === st.role);
    el.innerHTML = `
      ${pageHead('Koleksi saya', 'Kumpulkan kasus untuk rapat atau rencana kerja.', `<button class="btn primary" id="new-col">${icon('plus')} Koleksi baru</button>`)}
      ${st.collections.map(col => {
        const items = col.ids.map(store.get).filter(Boolean);
        return `<section class="block"><div class="block-head"><h2>${esc(col.name)} <span class="muted">(${items.length})</span></h2><button class="link danger" data-del-col="${esc(col.id)}">Hapus koleksi</button></div>
          ${items.length ? `<div class="grid">${items.map(c => card(c)).join('')}</div>` : '<p class="card muted">Koleksi masih kosong. Tekan ikon simpan pada kartu kasus.</p>'}</section>`;
      }).join('') || empty('Belum ada koleksi', 'Buat koleksi pertama Anda.')}
      <section class="block"><div class="block-head"><h2>Permintaan dihubungkan</h2></div>
        ${reqs.length ? `<div class="card table-wrap"><table class="data"><thead><tr><th>Tanggal</th><th>Kasus</th><th>Status</th>${store.full ? '' : '<th>Penulis</th>'}</tr></thead><tbody>${reqs.map(r => {
          const c = store.get(r.caseId), a = store.revealedAuthor(r.caseId);
          return `<tr><td>${esc(ui.fmtDate(r.at))}</td><td>${c ? `<a href="#/kasus/${esc(c.id)}">${esc(c.title)}</a>` : esc(r.caseId)}</td><td>${esc(r.status)}</td>${store.full ? '' : `<td>${a ? `${esc(a.author)} · ${esc(a.company)}` : '<span class="muted">Belum dibuka</span>'}</td>`}</tr>`;
        }).join('')}</tbody></table></div>` : '<p class="card muted">Belum ada permintaan.</p>'}</section>`;
    el.querySelector('#new-col').onclick = () => ui.modal('Koleksi baru', '<label class="field"><span>Nama koleksi</span><input name="name" required maxlength="60" placeholder="Mis. Ide untuk rapat Q1"></label>',
      fd => { const name = fd.get('name').trim(); if (!name) return false; st.collections.push({ id: 'col-' + Date.now(), name, ids: [] }); store.save(); IBR.render(); }, 'Buat');
    el.querySelectorAll('[data-del-col]').forEach(b => b.onclick = () => {
      const col = st.collections.find(x => x.id === b.dataset.delCol);
      ui.modal('Hapus koleksi', `<p>Koleksi <b>${esc(col.name)}</b> akan dihapus. Kasusnya tetap ada di pustaka.</p>`,
        () => { st.collections = st.collections.filter(x => x !== col); store.save(); IBR.render(); }, 'Hapus');
    });
  };
})();
