/* Halaman Reviewer (F12) dan Admin TechConnect (F11, analitik, audit). */
(function () {
  const IBR = window.IBR;
  const { store, engine, ui, views } = IBR;
  const { esc, icon, empty, pageHead, select, patternName } = ui;
  const denied = el => { el.innerHTML = empty('Akses terbatas', 'Halaman ini tidak tersedia untuk peran Anda.', '<a class="btn" href="#/">Ke beranda</a>'); };
  const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  const area = (name, label, value, rows = 3) => `<label class="field"><span>${label}</span><textarea name="${name}" rows="${rows}">${esc(value || '')}</textarea></label>`;
  const input = (name, label, value, type = 'text') => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value == null ? '' : value)}"></label>`;
  const checkbox = (name, label, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${label}</span></label>`;

  /* ---------- Review AI ---------- */
  function editAI(id) {
    const a = store.aiView(store.state.ai[id]);
    const body = `
      ${area('summary', 'Ringkasan (1 kalimat)', a.summary, 2)}
      ${a.thin ? area('questions', 'Pertanyaan untuk dilengkapi (satu per baris)', a.questions.join('\n'), 5)
        : `<div class="form-grid">${IBR.DIMENSIONS.map((d, i) => select('dim' + i, d, ['Kuat', 'Cukup', 'Perlu diperkuat'], a.dims[i], null)).join('')}</div>
           ${a.rcAI ? `<div class="form-grid">${select('rcv', 'Cek AI root cause', Object.values(IBR.RC_VERDICTS), IBR.RC_VERDICTS[a.rcAI.v], null)}</div>${area('rcr', 'Alasan cek AI root cause', a.rcAI.r, 2)}` : ''}
           ${area('strengths', 'Kekuatan (satu per baris)', a.strengths.join('\n'))}${area('gaps', 'Celah (satu per baris)', a.gaps.join('\n'), 4)}`}
      ${a.suspectedRC ? area('suspectedRC', 'Dugaan root cause (berlabel “perlu divalidasi”)', a.suspectedRC, 2) : ''}
      ${a.alternatives.map((x, i) => `<fieldset><legend>Alternatif ${i + 1} · ${x.sourceId ? 'dari ' + esc(x.sourceId) : 'praktik umum'}</legend>
        ${input('alt-name' + i, 'Nama', x.name)}${area('alt-how' + i, 'Cara kerja', x.how, 2)}${area('alt-trade' + i, 'Trade-off', x.tradeoff, 2)}</fieldset>`).join('')}`;
    ui.modal('Edit draf AI · ' + id, body, fd => {
      const t = store.state.ai[id];
      t.summary = fd.get('summary').trim();
      if (a.thin) t.questions = lines(fd.get('questions'));
      else { t.dims = IBR.DIMENSIONS.map((_, i) => { const v = fd.get('dim' + i); if (t.why && v !== t.dims[i]) t.why[i] = 'Level diubah Admin.'; return v; }); if (t.rcAI && fd.get('rcv')) { const v = Object.keys(IBR.RC_VERDICTS).find(k => IBR.RC_VERDICTS[k] === fd.get('rcv')); const r = fd.get('rcr').trim(); if (v !== t.rcAI.v || r !== t.rcAI.r) t.rcAI = { v, r, admin: true }; } t.strengths = lines(fd.get('strengths')); t.gaps = lines(fd.get('gaps')); }
      if (a.suspectedRC) t.suspectedRC = fd.get('suspectedRC').trim();
      a.alternatives.forEach((x, i) => {
        const target = t.alternatives.find(y => y.sourceId === x.sourceId && (x.sourceId || y.name === x.name));
        if (target) Object.assign(target, { name: fd.get('alt-name' + i), how: fd.get('alt-how' + i), tradeoff: fd.get('alt-trade' + i) });
      });
      t.edited = true; if (store.full) t.reviewed = true;
      store.save(true); IBR.render(); ui.toast(store.full ? 'Perubahan disimpan dan ditandai sudah ditinjau.' : 'Draf diperbarui. Setujui agar tayang.');
    }, 'Simpan perubahan', 'wide');
  }

  views.review = (el, params) => {
    if (store.state.role === 'user') return denied(el);
    const st = store.state;
    const tab = ['draf', 'disetujui', 'ditolak'].includes(params.get('tab')) ? params.get('tab') : 'draf';
    /* Versi lengkap: feedback AI tayang bawaan; tab = belum ditinjau / sudah ditinjau / disembunyikan. */
    const match = (a, s) => !store.full ? a.status === s
      : s === 'draf' ? a.status === 'disetujui' && !a.reviewed : s === 'disetujui' ? a.status === 'disetujui' && a.reviewed : a.status === 'ditolak';
    const by = s => store.cases().filter(c => st.ai[c.id] && match(st.ai[c.id], s));
    const items = by(tab);
    const page = items.slice(0, 15);
    const reports = st.reports.filter(r => r.status === 'Baru' && store.get(r.caseId));
    const waiting = st.cases.filter(c => store.hiddenReasons(c).length).length;
    el.innerHTML = `
      ${pageHead('Review konten AI', store.full ? 'Feedback AI sudah tayang untuk semua kasus. Tandai sudah ditinjau setelah dibaca, atau sembunyikan bila kurang tepat.' : 'Feedback dan alternatif baru tayang setelah Anda setujui.')}
      ${reports.length ? `<section class="card reports"><h2>${icon('flag')} Laporan pengguna (${reports.length})</h2>${reports.map(r => `<div class="report"><div><a href="#/kasus/${esc(r.caseId)}">${esc(store.get(r.caseId).title)}</a><p>${esc(r.reason)}</p></div>
        <span class="btn-row"><button class="btn sm" data-pull="${esc(r.id)}">Tarik & tinjau ulang</button><button class="btn sm ghost" data-dismiss="${esc(r.id)}">Abaikan</button></span></div>`).join('')}</section>` : ''}
      <div class="tabs">${(store.full ? [['draf', 'Belum ditinjau'], ['disetujui', 'Sudah ditinjau'], ['ditolak', 'Disembunyikan']] : [['draf', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']]).map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/review?tab=${k}">${l} <b class="count">${by(k).length}</b></a>`).join('')}</div>
      ${waiting && !store.full ? `<p class="muted small">${waiting} kasus belum muncul di antrean reviewer sampai Admin menyelesaikan pengecekan atau persetujuannya.</p>` : ''}
      ${page.map(c => {
        const a = store.aiView(st.ai[c.id]);
        return `<article class="card review">
          <div class="review-case"><span class="case-top"><span class="tag sector">${esc(c.sector)}</span><span class="tag">${esc(c.level)}</span>${a.thin ? '<span class="tag cross">Data tipis</span>' : ''}</span>
            <h3><a href="#/kasus/${esc(c.id)}">${esc(c.title)}</a></h3>
            <dl>${[['Masalah', c.problem], ['Root cause', c.rootCause || '— tidak dicantumkan'], ['Solusi', c.solution], ['Rencana', c.plan], ['Dampak', c.impact]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
          <div class="review-ai"><span class="badge ai-badge">${store.full ? (a.reviewed ? 'AI · sudah ditinjau' : 'AI · belum ditinjau') : 'Draf AI'}</span><p class="summary">${esc(a.summary)}</p>
            ${a.thin ? `<ul>${a.questions.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `${ui.dimsHtml(a, c)}
              <b class="good">Kekuatan</b><ul>${a.strengths.map(x => `<li>${esc(x)}</li>`).join('')}</ul><b class="gap">Celah</b><ul>${a.gaps.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`}
            ${a.suspectedRC ? `<div class="guess"><span class="badge guess-badge">Dugaan AI — perlu divalidasi</span><p>${esc(a.suspectedRC)}</p></div>` : ''}
            <b>Alternatif</b><ul>${a.alternatives.map(x => `<li><b>${esc(x.name)}</b>${x.sourceId ? ` (${esc(x.sourceId)})` : ''}: ${esc(x.how)} <i>Trade-off: ${esc(x.tradeoff)}</i></li>`).join('')}</ul>
            <div class="btn-row">${tab !== 'disetujui' ? `<button class="btn primary sm" data-set="disetujui" data-id="${esc(c.id)}">${icon('check')} ${store.full ? (tab === 'draf' ? 'Tandai sudah ditinjau' : 'Tampilkan lagi') : 'Setujui'}</button>` : ''}
              <button class="btn sm" data-edit="${esc(c.id)}">Edit</button>
              ${tab !== 'ditolak' ? `<button class="btn sm ghost danger" data-set="ditolak" data-id="${esc(c.id)}">${tab === 'disetujui' || store.full ? (store.full ? 'Sembunyikan' : 'Tarik dari tayang') : 'Tolak'}</button>` : `<button class="btn sm ghost" data-set="${store.full ? 'disetujui' : 'draf'}" data-id="${esc(c.id)}">${store.full ? 'Tampilkan lagi' : 'Kembalikan ke antrean'}</button>`}</div>
          </div></article>`;
      }).join('') || (store.full ? empty(tab === 'draf' ? 'Semua sudah ditinjau' : 'Belum ada', 'Tidak ada item di tab ini.') : empty(tab === 'draf' ? 'Antrean kosong' : 'Belum ada', tab === 'draf' ? 'Semua draf sudah ditinjau.' : 'Tidak ada item di tab ini.'))}
      ${items.length > page.length ? `<p class="muted">Menampilkan ${page.length} dari ${items.length}. Item berikutnya muncul setelah yang ini ditinjau.</p>` : ''}`;

    el.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const t = st.ai[b.dataset.id];
      if (store.full) {
        if (b.dataset.set === 'disetujui') { t.status = 'disetujui'; t.reviewed = tab === 'draf'; }
        else t.status = 'ditolak';
      } else t.status = b.dataset.set;
      store.save(true); IBR.render();
      ui.toast(store.full ? { disetujui: tab === 'draf' ? 'Ditandai sudah ditinjau.' : 'Feedback tampil lagi.', ditolak: 'Feedback disembunyikan dari pengguna.' }[b.dataset.set]
        : { disetujui: 'Disetujui dan sudah tayang.', ditolak: 'Ditolak, tidak ditampilkan.', draf: 'Dikembalikan ke antrean.' }[b.dataset.set]);
    });
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editAI(b.dataset.edit));
    el.querySelectorAll('[data-pull],[data-dismiss]').forEach(b => b.onclick = () => {
      const r = st.reports.find(x => x.id === (b.dataset.pull || b.dataset.dismiss));
      r.status = b.dataset.pull ? 'Ditinjau ulang' : 'Diabaikan';
      if (b.dataset.pull) { if (store.full) st.ai[r.caseId].reviewed = false; else st.ai[r.caseId].status = 'draf'; }
      store.save(true); IBR.render();
    });
  };

  /* ---------- Admin ---------- */
  const TABS = [['', 'Data kasus'], ['impor', 'Impor'], ['pola', 'Pola masalah'], ['permintaan', 'Permintaan'], ['analitik', 'Analitik'], ['audit', 'Audit log'], ['masking', 'Masking'], ['aturan', 'Aturan penilaian'], ['akses', 'Akses']];
  const adminHead = tab => pageHead('Admin TechConnect', 'Kelola data, publikasi, dan permintaan.') +
    `<div class="tabs">${TABS.map(([k, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/admin${k ? '/' + k : ''}">${l}${k === 'permintaan' && store.state.requests.some(r => r.status === 'Baru') ? ` <b class="count">${store.state.requests.filter(r => r.status === 'Baru').length}</b>` : ''}</a>`).join('')}</div>`;

  const sections = {};
  const picked = new Set();
  sections[''] = (el, params) => {
    const q = (params.get('q') || '').toLowerCase(), f = params.get('f') || '';
    const all = store.cases();
    const by = ['level', 'sector', 'category'];
    const who = !store.full;
    const list = all.filter(c => (!q || [c.id, c.title].concat(who ? [c.company, c.author] : []).join(' ').toLowerCase().includes(q)) && by.every(k => !params.get(k) || c[k] === params.get(k)) &&
      (!f || (f === 'hidden' && c.hidden.length) || (f === 'shown' && !c.hidden.length) || (f === 'sensitive' && c.sensitive) || (f === 'unchecked' && !c.textChecked) || (f === 'nostatus' && !c.status) || (f === 'norc' && !c.rootCause)));
    const ids = new Set(list.map(c => c.id));
    [...picked].forEach(id => { if (!ids.has(id)) picked.delete(id); });
    const per = 25, pages = Math.max(1, Math.ceil(list.length / per)), page = Math.min(pages, Math.max(1, Number(params.get('p')) || 1));
    const link = p => { const x = new URLSearchParams(params); x.set('p', p); return '#/admin?' + x; };
    const opts = k => [...new Set(all.map(c => c[k]))].filter(Boolean).sort();
    el.innerHTML = adminHead('') + `
      <div class="kpis">${[['Total kasus', all.length, ''], ['Tampil ke pengguna', all.filter(c => !c.hidden.length).length, 'shown'], ['Tidak tampil', all.filter(c => c.hidden.length).length, 'hidden'], ['Sensitif', all.filter(c => c.sensitive).length, 'sensitive'], ['Tanpa root cause', all.filter(c => !c.rootCause).length, 'norc']]
        .map(([l, v, k]) => `<a class="card kpi ${f === k && k ? 'on' : ''}" href="#/admin${k ? '?f=' + k : ''}"><span>${l}</span><b>${v}</b></a>`).join('')}</div>
      <form class="card inline-filters" id="adm"><label class="field grow"><span>${who ? 'Cari (judul, ID, perusahaan, penulis)' : 'Cari (judul, ID)'}</span><input name="q" value="${esc(params.get('q') || '')}"></label>
        ${select('level', 'Level', opts('level'), params.get('level'))}${select('sector', 'Sektor', opts('sector'), params.get('sector'))}${select('category', 'Kategori', opts('category'), params.get('category'))}
        ${select('f', 'Keadaan', [['shown', 'Tampil'], ['hidden', 'Tidak tampil'], ['sensitive', 'Sensitif'], ['unchecked', 'Masking belum dicek'], ['norc', 'Tanpa root cause']].concat(store.full ? [] : [['nostatus', 'Status kosong']]), f)}<button class="btn primary">Terapkan</button></form>
      <div class="bulk card"><label class="check"><input type="checkbox" id="pick-all" ${list.length && picked.size === list.length ? 'checked' : ''}><span>Pilih semua <b>${list.length}</b> hasil saringan</span></label>
        <span class="muted" id="n-picked"></span><span class="btn-row"><button class="btn sm" data-bulk="hide">Sembunyikan terpilih</button><button class="btn sm" data-bulk="show">Tampilkan terpilih</button></span></div>
      <div class="card table-wrap"><table class="data admin-list"><thead><tr><th><span class="sr-text">Pilih</span></th><th>ID</th><th>Judul</th><th>Level</th><th>Sektor</th>${who ? '<th>Perusahaan</th><th>Penulis</th>' : ''}<th>Nilai</th><th>Tampil ke pengguna</th><th></th></tr></thead><tbody>
        ${list.slice((page - 1) * per, page * per).map(c => `<tr class="${c.hidden.length ? 'off' : ''}"><td><input type="checkbox" data-pick="${esc(c.id)}" aria-label="Pilih ${esc(c.id)}" ${picked.has(c.id) ? 'checked' : ''}></td><td class="nowrap">${esc(c.id)}</td><td><a href="#/kasus/${esc(c.id)}">${esc(c.title)}</a></td><td>${esc(c.level)}</td><td>${esc(c.sector)}</td>${who ? `<td>${esc(c.company)}</td><td>${esc(c.author)}</td>` : ''}<td>${esc(c.score || '-')}</td>
          <td><button class="switch ${c.adminHidden ? '' : 'on'}" role="switch" aria-checked="${!c.adminHidden}" data-toggle="${esc(c.id)}" title="${c.adminHidden ? 'Tampilkan' : 'Sembunyikan'}"><i></i><span>${c.adminHidden ? 'Disembunyikan' : 'Ditampilkan'}</span></button>
          ${c.hidden.filter(r => r !== 'Disembunyikan Admin').map(r => `<div class="warn-line">${esc(r)}</div>`).join('')}</td><td><a class="btn sm" href="#/admin/kasus/${esc(c.id)}">Kelola</a></td></tr>`).join('') || '<tr><td colspan="10" class="muted">Tidak ada kasus yang cocok.</td></tr>'}
      </tbody></table></div>
      ${pages > 1 ? `<div class="pager">${page > 1 ? `<a class="btn sm" href="${esc(link(page - 1))}">Sebelumnya</a>` : ''}<span>Halaman ${page} dari ${pages}</span>${page < pages ? `<a class="btn sm" href="${esc(link(page + 1))}">Berikutnya</a>` : ''}</div>` : ''}`;
    el.querySelector('#adm').onsubmit = e => {
      e.preventDefault();
      const p = new URLSearchParams([...new FormData(e.target)].filter(([, v]) => v));
      location.hash = '#/admin?' + p;
    };
    const refresh = () => {
      el.querySelector('#n-picked').textContent = picked.size ? picked.size + ' kasus dipilih' : '';
      el.querySelectorAll('[data-bulk]').forEach(b => { b.disabled = !picked.size; });
    };
    refresh();
    el.querySelector('#pick-all').onchange = e => {
      list.forEach(c => { if (e.target.checked) picked.add(c.id); else picked.delete(c.id); });
      el.querySelectorAll('[data-pick]').forEach(x => { x.checked = e.target.checked; });
      refresh();
    };
    el.querySelectorAll('[data-pick]').forEach(x => x.onchange = () => { if (x.checked) picked.add(x.dataset.pick); else picked.delete(x.dataset.pick); refresh(); });
    el.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => {
      const hide = !store.raw(b.dataset.toggle).adminHidden;
      store.setHidden([b.dataset.toggle], hide); IBR.render(); ui.toast(hide ? 'Disembunyikan dari pengguna.' : 'Tidak lagi disembunyikan.');
    });
    el.querySelectorAll('[data-bulk]').forEach(b => b.onclick = () => {
      const hide = b.dataset.bulk === 'hide', chosen = [...picked];
      const run = () => { store.setHidden(chosen, hide); picked.clear(); IBR.render(); ui.toast(`${chosen.length} kasus ${hide ? 'disembunyikan' : 'ditampilkan kembali'}.`); };
      if (chosen.length > 1) ui.modal(hide ? 'Sembunyikan kasus' : 'Tampilkan kasus', `<p><b>${chosen.length} kasus</b> akan ${hide ? 'disembunyikan dari' : 'ditampilkan kembali ke'} pengguna dan reviewer.</p>`, run, hide ? 'Sembunyikan' : 'Tampilkan');
      else run();
    });
  };

  sections.kasus = (el, params, id) => {
    const c = store.raw(id);
    if (!c) { el.innerHTML = adminHead('') + empty('Kasus tidak ditemukan', 'Mungkin sudah dihapus.'); return; }
    const p = store.project(c), reasons = store.hiddenReasons(c);
    const nextHidden = store.state.cases.find(x => x.id > c.id && x.consent !== 'menolak' && (store.full ? !x.textChecked : store.hiddenReasons(x).length));
    el.innerHTML = adminHead('') + `
      <a class="back" href="#/admin">${icon('back')} Daftar kasus</a>
      <h2>${esc(c.id)} · ${esc(c.title)}</h2>
      <p class="${reasons.length ? 'warn-line' : 'ok-line'}">${reasons.length ? icon('lock') + ' Belum tayang: ' + esc(reasons.join(', ')) : icon('check') + ' Tayang untuk pengguna grup'}</p>
      <form id="edit" class="split edit">
        <div class="card"><h3>${store.full ? 'Teks kasus' : 'Teks asli (hanya Admin)'}</h3>
          ${input('title', 'Judul', c.title)}${area('problem', 'Latar belakang masalah', c.problem)}${area('rootCause', 'Root cause', c.rootCause)}${area('solution', 'Solusi', c.solution)}${area('plan', 'Rencana implementasi', c.plan)}${area('impact', 'Dampak yang diharapkan', c.impact, 2)}
        </div>
        <div>
          <div class="card"><h3>Pratinjau tampilan pengguna</h3><p class="muted small">Periksa bahwa tidak ada nama PT, orang, atau sistem internal yang masih terbaca.</p>
            <div class="preview">${[p.title, p.problem, p.rootCause, p.solution, p.plan, p.impact].filter(Boolean).map(x => `<p>${esc(x).replace(/\[(perusahaan|nama|divisi|sistem internal|lokasi|kontak|disamarkan)\]/g, '<mark>$&</mark>')}</p>`).join('')}</div>
            <a href="#/admin/masking">Tambah kata ke kamus masking ${icon('arrow')}</a></div>
          <div class="card"><h3>Publikasi</h3>
            ${checkbox('adminHidden', '<b>Sembunyikan dari pengguna</b>', c.adminHidden)}
            ${store.full ? '<p class="muted small">Dua centang pemeriksaan di bawah hanya catatan dan tidak memengaruhi tampil atau tidaknya kasus.</p>' : ''}
            ${checkbox('textChecked', 'Masking teks sudah dicek manusia', c.textChecked)}
            ${checkbox('sensitive', 'Sensitif', c.sensitive)}
            ${checkbox('manualReviewed', store.full ? 'Review manual selesai' : 'Review manual selesai (wajib untuk sensitif & Perbankan)', c.manualReviewed)}
            ${select('consent', 'Persetujuan peserta', Object.entries(IBR.CONSENT), c.consent, null)}</div>
          <div class="card"><h3>${store.full ? 'Klasifikasi' : 'Status & klasifikasi'}</h3>
            ${store.full ? '' : select('status', 'Status implementasi', IBR.STATUSES, c.status, 'Belum diisi')
              + input('rvalue', 'Dampak realisasi (angka aktual)', c.realized && c.realized.value)
              + input('rdate', 'Tanggal pembaruan', c.realized && c.realized.date, 'date')}
            ${select('pattern', 'Pola masalah (verifikasi)', Object.entries(IBR.PATTERNS).map(([k, v]) => [k, v.name]), c.pattern, null)}
            ${select('sector', 'Sektor', [...new Set(IBR.SECTORS.concat(c.sector))], c.sector, null)}</div>
        </div>
        <div class="form-actions"><button class="btn primary" value="save">Simpan</button>
          ${nextHidden ? `<button class="btn" value="next">Simpan & buka berikutnya yang belum ${store.full ? 'dicek' : 'tayang'}</button>` : ''}
          ${store.full ? '' : '<button type="button" class="btn" id="regen">Buat ulang draf AI</button>'}
          <button type="button" class="btn ghost danger" id="del">${icon('trash')} Hapus kasus</button></div>
      </form>`;
    const form = el.querySelector('#edit');
    form.onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(form);
      const oldPattern = c.pattern;
      ['title', 'problem', 'rootCause', 'solution', 'plan', 'impact', 'consent', 'status', 'pattern', 'sector'].filter(k => fd.has(k)).forEach(k => { c[k] = String(fd.get(k)).trim(); });
      ['textChecked', 'sensitive', 'manualReviewed'].forEach(k => { c[k] = fd.has(k); });
      const v = String(fd.get('rvalue') || '').trim();
      c.realized = v ? { value: v, date: fd.get('rdate') || new Date().toISOString().slice(0, 10) } : null;
      if (c.pattern !== oldPattern) store.setPattern([c.id], c.pattern); else store.save(true);
      if (fd.has('adminHidden') !== Boolean(c.adminHidden)) store.setHidden([c.id], fd.has('adminHidden'));
      ui.toast('Perubahan disimpan.');
      if (e.submitter && e.submitter.value === 'next' && nextHidden) location.hash = '#/admin/kasus/' + nextHidden.id; else IBR.render();
    };
    if (!store.full) el.querySelector('#regen').onclick = () => ui.modal('Buat ulang draf AI', '<p>Draf dibuat ulang dari teks yang sudah <b>disimpan</b>. Konten AI lama diganti dan harus ditinjau kembali sebelum tayang.</p>',
      () => { store.state.ai[id] = engine.draftAI(c, store.state.cases); store.save(true); ui.toast('Draf baru masuk antrean review.'); }, 'Buat ulang');
    el.querySelector('#del').onclick = () => ui.modal('Hapus kasus permanen', `<p><b>${esc(c.title)}</b> beserta konten AI dan permintaan terkait akan dihapus dari aplikasi ini. Tindakan ini tidak bisa dibatalkan.</p>`,
      () => { store.removeCase(id); location.hash = '#/admin'; ui.toast('Kasus dihapus.'); }, 'Hapus permanen');
  };

  /* ---------- Impor ---------- */
  const MASK_TYPES = [['perusahaan', 'Perusahaan / singkatan'], ['nama', 'Nama orang'], ['sistem', 'Sistem internal'], ['lokasi', 'Lokasi / pit / pelabuhan']];

  /* File pengaturan CSV: jenis,kunci,nilai  (jenis = sektor | masking | pola). */
  function readSettings(rows) {
    const out = { sectors: {}, mask: [], patterns: {} };
    rows.forEach(r => {
      const [kind, key, value] = [0, 1, 2].map(i => String(r[i] || '').trim().replace(/^'/, ''));
      if (!key) return;
      if (kind.toLowerCase() === 'sektor' && IBR.SECTORS.includes(value)) out.sectors[key] = value;
      if (kind.toLowerCase() === 'pola' && Object.hasOwn(IBR.PATTERNS, value)) out.patterns[key] = value;
      if (kind.toLowerCase() === 'masking') out.mask.push({ term: key, type: MASK_TYPES.some(t => t[0] === value) ? value : 'sistem' });
    });
    return out;
  }
  const writeSettings = (sectors, mask, patterns = {}) => ui.downloadCsv('pengaturan-impor-ibr.csv', [['jenis', 'kunci', 'nilai']]
    .concat(Object.entries(sectors).map(([k, v]) => ['sektor', k, v]), mask.map(m => ['masking', m.term, m.type]), Object.entries(patterns).map(([k, v]) => ['pola', k, v])));
  /* Pengaturan dari data yang sedang dipakai, termasuk pola tiap kasus. */
  const currentSettings = () => {
    const st = store.state;
    const patterns = Object.assign({}, st.patternMap);
    st.cases.forEach(c => { patterns[c.key || engine.titleKey(c.title)] = c.pattern; });
    writeSettings(st.sectorMap || {}, st.mask, patterns);
  };

  sections.impor = el => {
    el.innerHTML = adminHead('impor') + `
      <div class="card"><h2>Impor master Excel</h2>
        <p>Pilih file <b>.xlsx</b> atau <b>.csv</b>. Baris judul kolom harus memuat <code>Judul</code>. Kolom yang dikenali: No, Level, Batch, Kategori IBR, Sub-kategori, Jenis Solusi, Tipe Inisiatif, Sektor, Perusahaan, Nama, Jabatan, Divisi, Fungsi yang Terlibat, Nilai IBR, Link Final Presentation Deck, Judul, Latar Belakang Masalah, Root Cause, Solusi, Implementation Plan, Expected Impact.</p>
        <div class="callout">${icon('lock')}<span>File dibaca di browser ini dan tidak dikirim ke mana pun. Data tersimpan di browser (localStorage) tanpa enkripsi; gunakan hanya di perangkat yang aman. ${store.full ? 'Nama peserta, perusahaan, divisi, jabatan, dan fungsi <b>dibuang saat impor</b> dan tidak disimpan. Muat juga file pengaturan (.csv) sebelum mengganti data, agar singkatan dan merek perusahaan ikut disamarkan. Semua kasus impor langsung tampil, kecuali yang pernah Anda sembunyikan.' : 'Semua kasus impor <b>belum tayang</b> sampai masking dicek.'}</span></div>
        <label class="drop">${icon('upload')}<span>Klik untuk memilih master Excel</span><input type="file" id="file" accept=".xlsx,.csv"></label>
        <div id="result"></div></div>
      <div class="card"><h3>${store.full ? 'Muat ulang data awal' : 'Kembalikan data contoh'}</h3><p class="muted">${store.full ? 'Menghapus semua perubahan di browser ini, termasuk daftar kasus yang disembunyikan, lalu memuat ulang data awal dari Excel.' : 'Menghapus semua data dan perubahan di browser ini, lalu memuat ulang data contoh fiktif.'}</p><button class="btn ghost danger" id="reset">Reset aplikasi</button></div>`;
    const out = el.querySelector('#result');

    function preview(parsed) {
      const st = store.state;
      const settings = { sectors: Object.assign({}, st.sectorMap), mask: [], patterns: {} };
      const needs = new Map();
      parsed.cases.filter(c => !c.sector).forEach(c => {
        const k = store.sectorKey(c);
        if (!needs.has(k)) needs.set(k, { k, label: c.company || `Perusahaan kosong · No ${c.no || '-'}: ${c.title}`, company: c.company, n: 0 });
        needs.get(k).n++;
      });
      const list = [...needs.values()].sort((a, b) => b.n - a.n);
      const chosen = k => settings.sectors[k] || engine.guessSector((needs.get(k) || {}).company);
      const tally = fn => Object.entries(parsed.cases.reduce((m, c) => (m[fn(c)] = (m[fn(c)] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
      const chips = rows => rows.map(([k, n]) => `<span class="tag">${esc(k || '(kosong)')}: <b>${n}</b></span>`).join(' ');
      const missing = parsed.missing.filter(m => !['status', 'consent', 'sector'].includes(m));

      out.innerHTML = `<h3>${parsed.cases.length} kasus ditemukan</h3>
        <p>Kolom terbaca: ${parsed.found.length}.${missing.length ? ` <span class="warn-line">Tidak ditemukan: ${esc(missing.join(', '))}</span>` : ''}</p>
        <div class="recap"><p><b>Level</b> ${chips(tally(c => c.level))}</p><p><b>Kategori</b> ${chips(tally(c => c.category))}</p>
          <p><b>Root cause kosong</b> ${chips([['Jumlah', parsed.cases.filter(c => /^[-–—]?$|^n\/?a$/i.test(c.rootCause)).length]])}</p><p><b>Sektor</b> <span id="sector-tally"></span></p></div>
        <div class="btn-row"><label class="btn sm">${icon('upload')} Muat file pengaturan (.csv)<input type="file" id="settings" accept=".csv" class="sr"></label><button type="button" class="btn sm" id="dl">${icon('download')} Unduh pengaturan</button></div>
        ${list.length ? `<h3>Pemetaan sektor</h3><p class="muted small">File tidak punya kolom Sektor untuk baris berikut. Periksa tebakan otomatis dan lengkapi yang kosong. Pilihan disimpan untuk impor berikutnya.</p>
          <div class="table-wrap map-wrap"><table class="data"><thead><tr><th>Perusahaan</th><th>Kasus</th><th>Sektor</th></tr></thead><tbody>${list.map((x, i) => `<tr><td>${esc(x.label)}</td><td>${x.n}</td><td>${select('s' + i, 'Sektor', IBR.SECTORS, chosen(x.k), 'Belum dipetakan')}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <div class="btn-row"><button class="btn primary" data-imp="replace">Ganti semua data</button><button class="btn" data-imp="append">Tambahkan ke data yang ada</button></div>`;

      const selects = [...out.querySelectorAll('select')];
      const collect = () => { selects.forEach((s, i) => { if (s.value) settings.sectors[list[i].k] = s.value; else delete settings.sectors[list[i].k]; }); };
      const refresh = () => {
        collect();
        out.querySelector('#sector-tally').innerHTML = chips(tally(c => c.sector || settings.sectors[store.sectorKey(c)] || 'Belum dipetakan'));
      };
      refresh();
      selects.forEach(s => s.addEventListener('change', refresh));
      const dl = out.querySelector('#dl');
      if (dl) dl.onclick = () => { collect(); writeSettings(settings.sectors, st.demo ? settings.mask : st.mask.concat(settings.mask), Object.assign({}, st.patternMap, settings.patterns)); };
      const load = out.querySelector('#settings');
      if (load) load.onchange = async () => {
        if (!load.files[0]) return;
        const s = readSettings((await IBR.readTable(load.files[0]))[0].rows);
        Object.assign(settings.sectors, s.sectors); settings.mask = s.mask; settings.patterns = s.patterns;
        selects.forEach((x, i) => { x.value = chosen(list[i].k); });
        refresh();
        ui.toast(`Pengaturan dimuat: ${Object.keys(s.sectors).length} sektor, ${s.mask.length} kata masking, ${Object.keys(s.patterns).length} pola.`);
      };
      out.querySelectorAll('[data-imp]').forEach(b => b.onclick = () => {
        const replace = b.dataset.imp === 'replace';
        const run = () => {
          collect();
          const r = store.importCases(parsed.cases, replace, settings);
          const info = `${r.added} kasus diimpor${r.skipped ? `, ${r.skipped} dilewati karena sudah ada` : ''}.`;
          if (!store.storageOk) ui.toast('Data terlalu besar untuk disimpan; akan hilang saat halaman ditutup.');
          else ui.toast(store.full ? info : info + ' Cek masking sebelum tayang.');
          location.hash = store.full ? '#/admin' : '#/admin?f=hidden';
        };
        const unmasked = store.full && !settings.mask.length;
        const warn = unmasked ? '<p class="warn-line">File pengaturan belum dimuat. Singkatan dan merek perusahaan di dalam teks akan tersimpan apa adanya dan terlihat oleh pengguna.</p>' : '';
        if (replace) ui.modal('Ganti semua data', '<p>Seluruh kasus, konten AI, permintaan, dan laporan saat ini akan dihapus dan diganti isi file.</p>' + warn, run, unmasked ? 'Tetap ganti data' : 'Ganti data');
        else if (unmasked) ui.modal('Tambahkan data', warn, run, 'Tetap tambahkan');
        else run();
      });
    }

    el.querySelector('#file').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      out.innerHTML = '<p class="muted">Membaca file…</p>';
      try {
        const sheets = await IBR.readTable(file);
        const options = sheets.map(s => store.parseRows(s.rows)).filter(x => x && x.cases.length).sort((a, b) => b.cases.length - a.cases.length);
        if (!options.length) throw new Error('Tidak ditemukan baris dengan kolom “Judul”.');
        preview(options[0]);
      } catch (err) { out.innerHTML = `<p class="warn-line">${esc(err.message || 'File gagal dibaca.')}</p>`; }
    };
    el.querySelector('#reset').onclick = () => ui.modal('Reset aplikasi', '<p>Semua data impor, perubahan, koleksi, dan log di browser ini akan dihapus. Tidak bisa dibatalkan.</p>',
      () => { store.reset(); IBR.render(); ui.toast(store.full ? 'Data awal dimuat ulang.' : 'Data contoh dimuat ulang.'); }, 'Reset');
  };

  /* ---------- Verifikasi pola masalah (AI5) ---------- */
  sections.pola = (el, params) => {
    const all = store.state.cases;
    const k = Object.hasOwn(IBR.PATTERNS, params.get('k')) ? params.get('k') : '';
    const groups = Object.keys(IBR.PATTERNS).map(key => ({ key, items: all.filter(c => c.pattern === key) })).filter(g => g.items.length);
    const verified = all.filter(c => c.patternVerified).length;
    const options = Object.entries(IBR.PATTERNS).map(([key, p]) => [key, p.name]);
    const items = all.filter(c => c.pattern === k);
    el.innerHTML = adminHead('pola') + `
      <div class="card"><h2>Verifikasi pengelompokan</h2>
        <p>${store.full ? 'Pola diambil dari kolom <b>Pola Masalah</b> di Excel. Bila ada yang kurang pas, pindahkan lewat daftar pola; tanda terverifikasi menunjukkan kasus yang sudah diperiksa Admin.' : 'Pola dari sistem atau file pengaturan adalah <b>usulan</b>. Periksa per kelompok, pindahkan kasus yang salah, lalu tandai terverifikasi.'}</p>
        <p class="muted">${verified} dari ${all.length} kasus terverifikasi · ${groups.filter(g => g.key !== 'lainnya').length} pola terpakai · ${all.filter(c => c.pattern === 'lainnya').length} belum dikelompokkan</p>
        <div class="btn-row"><label class="btn sm">${icon('upload')} Terapkan file pengaturan (.csv)<input type="file" id="apply" accept=".csv" class="sr"></label><button class="btn sm" id="dl-set">${icon('download')} Unduh pengaturan</button></div></div>
      ${k ? `<div class="block-head block"><h2>${esc(patternName(k))} <span class="muted">(${items.length})</span></h2><span class="btn-row"><a class="btn sm" href="#/admin/pola">${icon('back')} Semua pola</a>${items.some(c => !c.patternVerified) ? `<button class="btn sm primary" id="all">${icon('check')} Tandai semua di sini terverifikasi</button>` : ''}</span></div>
        <div class="card table-wrap"><table class="data pattern-table"><thead><tr><th>Kasus</th><th>Pola masalah</th><th>Verifikasi</th></tr></thead><tbody>${items.map(c => `<tr><td><a href="#/kasus/${esc(c.id)}">${esc(c.title)}</a><br><span class="muted small">${esc(c.id)} · ${esc(c.sector)} · ${esc(c.subCategory)}</span><br><span class="small">${esc(engine.firstClause(c.problem))}</span></td>
          <td>${select(c.id, 'Pola', options, c.pattern, null)}</td><td>${c.patternVerified ? `<span class="badge st-real">Terverifikasi</span>` : `<button class="btn sm" data-ok="${esc(c.id)}">Sudah benar</button>`}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Tidak ada kasus di pola ini.</td></tr>'}</tbody></table></div>`
      : `<div class="card table-wrap block"><table class="data"><thead><tr><th>Pola masalah</th><th>Kasus</th><th>Sektor</th><th>Terverifikasi</th><th></th></tr></thead><tbody>${groups.map(g => `<tr><td><b>${esc(patternName(g.key))}</b></td><td>${g.items.length}</td><td>${new Set(g.items.map(c => c.sector)).size}</td><td>${g.items.filter(c => c.patternVerified).length}/${g.items.length}</td><td><a class="btn sm" href="#/admin/pola?k=${esc(g.key)}">Periksa</a></td></tr>`).join('')}</tbody></table></div>`}`;
    el.querySelector('#dl-set').onclick = currentSettings;
    const apply = el.querySelector('#apply');
    apply.onchange = async () => {
      if (!apply.files[0]) return;
      try {
        const r = store.applySettings(readSettings((await IBR.readTable(apply.files[0]))[0].rows));
        IBR.render();
        ui.toast(`Diterapkan: ${r.patterns} pola diubah, ${r.sectors} sektor diisi, ${r.mask} kata masking dibaca.`);
      } catch (err) { ui.toast(err.message || 'File gagal dibaca.'); }
    };
    el.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { store.setPattern([b.dataset.ok]); IBR.render(); });
    el.querySelectorAll('tbody select').forEach(s => s.onchange = () => { store.setPattern([s.name], s.value); IBR.render(); ui.toast('Dipindahkan ke ' + patternName(s.value) + '.'); });
    const mark = el.querySelector('#all');
    if (mark) mark.onclick = () => ui.modal('Tandai terverifikasi', `<p>${items.length} kasus di pola <b>${esc(patternName(k))}</b> akan ditandai sudah diperiksa. Lakukan hanya setelah Anda membaca daftarnya.</p>`,
      () => { store.setPattern(items.map(c => c.id)); IBR.render(); }, 'Sudah saya periksa');
  };

  sections.permintaan = el => {
    const st = store.state;
    const NEXT = { 'Baru': ['Menghubungi penulis'], 'Menghubungi penulis': ['Penulis setuju', 'Penulis menolak'] };
    el.innerHTML = adminHead('permintaan') + (st.requests.length ? st.requests.map(r => {
      const c = store.raw(r.caseId) || {};
      return `<article class="card request"><div><span class="badge st-pilot">${esc(r.status)}</span> <span class="muted small">${esc(ui.fmtDateTime(r.at))}</span>
        <h3><a href="#/kasus/${esc(r.caseId)}">${esc(c.title || r.caseId)}</a></h3>
        <p><b>${esc(r.name)}</b> · ${esc(r.email)}</p><p>${esc(r.message)}</p>
        <p class="muted">${store.full ? `Identitas penulis tidak disimpan di aplikasi. Cari baris No ${esc(Number(r.caseId.slice(4)))} di master Excel.` : `Penulis: ${esc(c.author || '-')} · ${esc(c.position || '-')} · ${esc(c.company || '-')}`}</p></div>
        <div class="btn-row">${(NEXT[r.status] || []).map(s => `<button class="btn sm ${s === 'Penulis menolak' ? 'ghost' : 'primary'}" data-req="${esc(r.id)}" data-status="${s}">${s === 'Menghubungi penulis' ? 'Tandai: menghubungi penulis' : s}</button>`).join('')}</div></article>`;
    }).join('') : empty('Belum ada permintaan', 'Permintaan “Minta dihubungkan” akan muncul di sini.'));
    el.querySelectorAll('[data-req]').forEach(b => b.onclick = () => {
      const go = () => { store.requestHandled(b.dataset.req, b.dataset.status); IBR.render(); };
      if (b.dataset.status === 'Penulis setuju' && !store.full) ui.modal('Buka identitas penulis', '<p>Nama, jabatan, dan perusahaan penulis akan terlihat oleh peminta. Lanjutkan hanya bila penulis sudah menyatakan setuju.</p>', go, 'Penulis sudah setuju');
      else go();
    });
  };

  sections.analitik = el => {
    const st = store.state, all = st.cases;
    const pct = (a, b) => b ? Math.round(100 * a / b) : null;
    const month = new Date().toISOString().slice(0, 7);
    const votes = Object.values(st.votes);
    const kpi = [
      ['Pengguna aktif bulanan', null, '', 30, 'Butuh SSO dan log login'],
      ['Pencarian berujung klik detail', pct(st.searches.filter(s => s.clicked).length, st.searches.length), '%', 60, `${st.searches.length} pencarian`],
      ['Permintaan dihubungkan bulan ini', st.requests.filter(r => r.at.startsWith(month)).length, '', 10, 'per bulan'],
      ['Feedback AI dinilai berguna', pct(votes.filter(v => v === 'up').length, votes.length), '%', 70, `${votes.length} penilaian`],
      ['IBR dengan status terisi', pct(all.filter(c => c.status).length, all.length), '%', 50, `${all.filter(c => c.status).length} dari ${all.length}`]
    ].filter(k => !(store.full && ['IBR dengan status terisi'].includes(k[0])));
    const bars = (title, key, label = x => x) => {
      const n = all.reduce((m, c) => (m[c[key]] = (m[c[key]] || 0) + 1, m), {});
      const rows = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10), max = rows.length ? rows[0][1] : 1;
      return `<div class="card"><h3>${title}</h3>${rows.map(([k, v]) => `<div class="bar"><span>${esc(label(k) || 'Belum diisi')}</span><i><b style="width:${100 * v / max}%"></b></i><em>${v}</em></div>`).join('')}</div>`;
    };
    const misses = st.searches.filter(s => !s.count).slice(0, 8);
    el.innerHTML = adminHead('analitik') + `
      <div class="kpis five">${kpi.map(([l, v, u, t, note]) => `<div class="card kpi"><span>${l}</span><b>${v === null ? '—' : v + u}</b><small class="${v !== null && v >= t ? 'good' : 'muted'}">Target ≥ ${t}${l.startsWith('Permintaan') ? '' : '%'} · ${note}</small></div>`).join('')}</div>
      <p class="muted small">Angka dihitung dari aktivitas di browser ini saja. Target masih asumsi awal dan perlu disepakati dengan TechConnect.</p>
      <div class="grid two">${bars('Kasus per sektor', 'sector')}${bars('Kasus per kategori', 'category')}${bars('Pola masalah teratas', 'pattern', patternName)}${store.full ? '' : bars('Status implementasi', 'status')}</div>
      <div class="card"><h3>Pencarian tanpa hasil</h3>${misses.length ? `<ul>${misses.map(s => `<li>${esc(s.q)} <span class="muted small">${esc(ui.fmtDate(s.at))}</span></li>`).join('')}</ul>` : '<p class="muted">Belum ada. Daftar ini berguna untuk menentukan tema batch berikutnya.</p>'}</div>`;
  };

  sections.audit = el => {
    const st = store.state;
    el.innerHTML = adminHead('audit') + `
      <div class="block-head"><h2>Siapa membuka kasus apa</h2>${st.audit.length ? `<button class="btn" id="exp">${icon('download')} Ekspor CSV</button>` : ''}</div>
      <div class="card table-wrap"><table class="data"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Peran</th><th>Kasus</th></tr></thead><tbody>
      ${st.audit.slice(0, 100).map(a => `<tr><td class="nowrap">${esc(ui.fmtDateTime(a.at))}</td><td>${esc(a.user)}</td><td>${esc(store.ROLES[a.role])}</td><td>${esc(a.id)} · ${esc((store.raw(a.id) || {}).title || '(dihapus)')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Belum ada aktivitas.</td></tr>'}
      </tbody></table></div>`;
    const b = el.querySelector('#exp');
    if (b) b.onclick = () => ui.downloadCsv('audit-log-ibr.csv', [['waktu', 'pengguna', 'peran', 'id_kasus', 'judul']].concat(st.audit.map(a => [a.at, a.user, store.ROLES[a.role], a.id, (store.raw(a.id) || {}).title || ''])));
  };

  /* ---------- Akses: peran dari akun claude.ai ---------- */
  sections.akses = el => {
    const acc = IBR.access || {};
    const head = adminHead('akses') + `<div class="card"><h3>Siapa mendapat peran apa</h3>
      <ul><li><b>Admin TechConnect</b>: pemilik artifact dan orang yang diberi akses <b>Editor</b> lewat tombol Share di claude.ai.</li>
      <li><b>Reviewer</b>: orang di daftar di bawah. Mereka juga harus bisa membuka link (diundang lewat Share sebagai Viewer atau lebih).</li>
      <li><b>Pengguna grup</b>: semua orang lain yang bisa membuka link.</li></ul>
      <p class="muted small">Pembatasan ini hanya mengatur tampilan. Semua data tetap termuat di browser setiap orang yang membuka link, jadi batasi link lewat Share hanya ke orang yang berhak.</p></div>`;
    if (!acc.online) {
      el.innerHTML = head + `<div class="card"><h3>Daftar Reviewer</h3><p class="muted">Daftar Reviewer hanya bisa diatur saat website dibuka di claude.ai. Di versi file ini, peran dipilih dari menu <i>Lihat sebagai</i>.</p></div>`;
      return;
    }
    if (acc.realRole !== 'admin') { el.innerHTML = head; return; }
    el.innerHTML = head + `<div class="card"><h3>Daftar Reviewer</h3>
      <div id="rv-list"><p class="muted">${acc.reviewersLoaded ? 'Memuat nama…' : 'Memuat daftar…'}</p></div>
      ${acc.db ? `<label class="field"><span>Tambah Reviewer (cari nama atau email rekan di organisasi)</span><input id="rv-q" autocomplete="off" placeholder="Ketik nama…"></label>
      <ul class="rv-hits" id="rv-hits"></ul>` : '<p class="muted">Database artifact tidak tersedia di tampilan ini, jadi daftar belum bisa diubah.</p>'}</div>`;
    const listEl = el.querySelector('#rv-list');
    const row = (p, btn) => {
      const li = document.createElement('li'); li.className = 'rv-row';
      const img = document.createElement('img'); img.src = p.avatarUrl; img.alt = ''; img.width = 24; img.height = 24;
      const name = document.createElement('span'); name.textContent = p.name || 'Akun tidak dikenal';
      li.append(img, name, btn); return li;
    };
    const drawList = async () => {
      const ids = acc.reviewers.slice();
      if (!ids.length) { listEl.innerHTML = '<p class="muted">Belum ada Reviewer. Semua orang selain Admin melihat sebagai Pengguna grup.</p>'; return; }
      const ps = await acc.profiles(ids);
      const ul = document.createElement('ul'); ul.className = 'rv-list';
      ids.forEach(id => {
        const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'Hapus';
        b.onclick = async () => { b.disabled = true; try { await acc.removeReviewer(id); ui.toast('Reviewer dihapus.'); } catch (e) { b.disabled = false; ui.toast('Gagal menyimpan. Coba lagi.'); } };
        ul.append(row(ps[id] || { avatarUrl: '', name: '' }, b));
      });
      listEl.replaceChildren(ul);
    };
    drawList();
    const q = el.querySelector('#rv-q'), hits = el.querySelector('#rv-hits');
    if (!q) return;
    const show = list => {
      hits.replaceChildren(...list.filter(p => !acc.reviewers.includes(p.id)).map(p => {
        const b = document.createElement('button'); b.className = 'btn sm primary'; b.textContent = 'Jadikan Reviewer';
        b.onclick = async () => { b.disabled = true; try { await acc.addReviewer(p.id); q.value = ''; hits.replaceChildren(); ui.toast('Reviewer ditambahkan.'); } catch (e) { b.disabled = false; ui.toast('Gagal menyimpan. Coba lagi.'); } };
        return row(p, b);
      }));
    };
    q.onfocus = () => acc.search('').then(show);
    q.oninput = () => acc.search(q.value.trim()).then(show);
  };

  /* ---------- Aturan penilaian: dasar level keseluruhan dan 5 dimensi ---------- */
  sections.aturan = el => {
    const items = Object.values(store.state.ai || {}).filter(a => a && a.dims);
    const lv = ['Kuat', 'Cukup', 'Perlu diperkuat'];
    const dist = i => lv.map(l => items.filter(a => a.dims[i] === l).length);
    const rvc = k => items.filter(a => a.rcAI && a.rcAI.v === k).length;
    const cases = store.state.cases, gd = l => cases.filter(c => IBR.gradeOf(c.score) === l).length;
    el.innerHTML = adminHead('aturan') + `
      <div class="card"><h2>1. Penilaian keseluruhan (dari penilai)</h2>
        <p class="muted">Diambil dari kolom <b>Nilai IBR</b> di Excel, yaitu skor penilai. Level memakai rentang rubrik IBR. Semua pengguna melihat levelnya; angkanya hanya untuk Admin.</p>
        <div class="table-wrap"><table class="data"><thead><tr><th>Level</th><th>Rentang Nilai IBR</th><th>Jumlah kasus</th></tr></thead><tbody>
        ${IBR.DIM_LEVELS.map(l => `<tr><td><b class="lvl ${ui.dimClass[l]}">${l}</b></td><td>${esc(IBR.GRADE_RANGES[l])}</td><td>${gd(l)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h2>2. Lima dimensi (otomatis dari teks Excel)</h2>
        <p class="muted">Dinilai otomatis dari teks ringkasan di Excel dengan aturan di bawah, bukan oleh penilai. Setiap kasus menampilkan alasan yang mengutip isinya. Admin dapat mengubah level per kasus lewat Review AI.</p>
        <div class="table-wrap"><table class="data rules"><thead><tr><th>Dimensi</th><th>Yang dicek</th><th>Kuat</th><th>Cukup</th><th>Perlu diperkuat</th></tr></thead><tbody>
        ${IBR.DIM_RULES.map((r, i) => { const d = dist(i); return `<tr><td><b>${esc(r.dim)}</b><br><small class="muted">${esc(r.from)}</small></td><td>${esc(r.check)}</td>
          <td>${esc(r.kuat)}<br><small class="muted">${d[0]} kasus</small></td><td>${esc(r.cukup)}<br><small class="muted">${d[1]} kasus</small></td><td>${esc(r.perlu)}<br><small class="muted">${d[2]} kasus</small></td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="card"><h2>Root cause: metode dan cek AI per kasus</h2>
        <p class="muted"><b>Metode</b> yang diakui untuk semua level: ${IBR.RC_METHODS.map(esc).join(' dan ')}, dicocokkan per kata utuh. Kerangka lain (Pareto, Gemba, waste Lean, operating model, strategic tension, dll.) tidak dihitung sebagai metode penelusuran.</p>
        <p class="muted"><b>Cek AI</b>: AI membaca uraian masalah dan root cause tiap kasus, lalu menilai apakah penyebab yang ditulis benar-benar menjelaskan masalah yang diangkat. <b>Sesuai</b>: penyebabnya masuk akal dan menghasilkan masalah tersebut. <b>Sebagian</b>: hanya menjelaskan sebagian, mengulang gejala, menyebut ketiadaan solusi sebagai penyebab, membahas hal lain, atau penulis sendiri menyebutnya hipotesis. <b>Tidak sesuai</b>: tidak berkaitan dengan masalah. Setiap kasus menampilkan alasannya. Cek AI hanya membaca ringkasan Excel, bukan deck; Admin dapat mengubah hasil dan alasannya lewat Review AI.</p>
        <div class="table-wrap"><table class="data"><thead><tr><th>Hasil cek AI</th><th>Pengaruh ke level Root Cause</th><th>Jumlah kasus</th></tr></thead><tbody>
        <tr><td><b class="lvl d-strong">Sesuai</b></td><td>Kuat bila menyebut 5 Why/Fishbone dan rinci; selain itu Cukup</td><td>${rvc('S')}</td></tr>
        <tr><td><b class="lvl d-mid">Sebagian</b></td><td>Paling tinggi Cukup</td><td>${rvc('P')}</td></tr>
        <tr><td><b class="lvl d-weak">Tidak sesuai</b></td><td>Perlu diperkuat</td><td>${rvc('T')}</td></tr></tbody></table></div></div>
      <div class="card"><h2>3. Kekuatan, celah, dan pertanyaan</h2>
        <p class="muted">Disusun otomatis dari bukti yang ada atau tidak ada di teks ringkasan Excel, bukan ditulis bebas. Setiap butir mengutip isi kasus bila ada. Maksimal 3 kekuatan dan 3 celah, diambil sesuai urutan unsur di bawah. Kasus data tipis (uraian masalah &lt;80 karakter atau dampak tanpa angka) menampilkan maksimal 4 pertanyaan sebagai ganti kekuatan dan celah.</p>
        <p class="muted"><b>Ringkasan</b> (kalimat pertama panel Feedback) dibentuk dari nama unsur yang menjadi kekuatan dan celah: "Kuat pada [unsur kekuatan]; perlu diperkuat pada [unsur celah]." Bila tidak ada celah: "…; semua unsur yang dicek sudah terpenuhi." Bila tidak ada kekuatan: "Perlu diperkuat pada […]; belum ada unsur yang memenuhi syarat kekuatan." Semua unsur dihitung, tidak dibatasi 3.</p>
        <div class="table-wrap"><table class="data rules"><thead><tr><th>Unsur</th><th>Jadi kekuatan bila</th><th>Jadi celah bila</th><th>Pertanyaan (data tipis)</th></tr></thead><tbody>
        ${IBR.SG_RULES.map(r => `<tr><td><b>${esc(r.unsur)}</b></td><td>${esc(r.kuat)}</td><td>${esc(r.celah)}</td><td>${esc(r.tanya)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h2>4. Rubrik IBR (acuan penilai)</h2>
        <p class="muted">Rubrik yang sama untuk SMDP, MMDP, dan EMDP. Ditampilkan sebagai acuan; Excel hanya memuat skor total sehingga level per dimensi rubrik tidak tersedia.</p>
        <div class="table-wrap"><table class="data rules"><thead><tr><th>Dimensi</th><th>Bobot</th>${IBR.DIM_LEVELS.map(l => `<th>${l} (${esc(IBR.GRADE_RANGES[l])})</th>`).join('')}</tr></thead><tbody>
        ${IBR.RUBRIC_DIMENSIONS.map((d, i) => `<tr><td><b>${esc(d)}</b></td><td>${IBR.DIM_WEIGHTS[i]}%</td>${IBR.RUBRIC[i].map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h2>Batasan</h2><ul>
        <li>Lima dimensi menilai <b>adanya bukti tertulis</b> di ringkasan; hanya Root Cause yang juga dicek isinya oleh AI. Kasus yang analisisnya dalam di deck tetapi ringkasannya pendek bisa mendapat level lebih rendah.</li>
        <li>Kesesuaian Solusi–Root Cause melihat kesamaan unsur yang dibahas; efektivitas solusi tetap perlu dinilai manusia.</li>
        <li>Level keseluruhan dan lima dimensi bisa berbeda karena sumbernya berbeda: yang pertama dari penilai, yang kedua dari teks Excel.</li></ul></div>`;
  };

  sections.masking = el => {
    const st = store.state, m = store.masker();
    const candidates = engine.termCandidates(st.cases.map(c => m([c.title, c.problem, c.rootCause, c.solution, c.plan, c.impact].join(' | '))));
    el.innerHTML = adminHead('masking') + `
      <div class="card"><h2>Kamus masking</h2><p>${store.full ? 'Nama peserta, perusahaan, divisi, jabatan, dan fungsi sudah dibuang dari data. Tambahkan kata yang masih terbaca agar disamarkan untuk pengguna dan reviewer.' : 'Nama perusahaan, penulis, dan divisi dari data otomatis disamarkan. Tambahkan singkatan, nama orang lain, atau nama sistem internal yang khas.'}</p>
        <form id="add" class="inline-filters"><label class="field grow"><span>Kata atau frasa</span><input name="term" required minlength="3" maxlength="80"></label>
          ${select('type', 'Jenis', MASK_TYPES, 'perusahaan', null)}<button class="btn primary">${icon('plus')} Tambah</button></form>
        <div class="chips">${st.mask.map((m, i) => `<button class="chip on" data-rm="${i}" title="Hapus dari kamus">${esc(m.term)} · ${esc(m.type)} ${icon('x')}</button>`).join('') || '<span class="muted">Belum ada kata tambahan.</span>'}</div>
        <div class="btn-row"><button class="btn sm" id="dl-set">${icon('download')} Unduh pengaturan</button></div></div>
      <div class="card"><h3>Istilah yang perlu diperiksa (${candidates.length})</h3>
        <p class="muted small">Singkatan dan nama bergaya khusus yang masih terbaca oleh pengguna. Sebagian adalah istilah umum. Klik yang merupakan perusahaan, sistem internal, atau lokasi; kata itu akan memakai jenis yang dipilih di atas.</p>
        <div class="chips">${candidates.slice(0, 150).map(([w, n]) => `<button class="chip" data-cand="${esc(w)}">${icon('plus')} ${esc(w)} <span class="muted">${n}</span></button>`).join('') || '<span class="muted">Tidak ada.</span>'}</div></div>`;
    el.querySelector('#dl-set').onclick = currentSettings;
    el.querySelectorAll('[data-cand]').forEach(b => b.onclick = () => {
      st.mask.push({ term: b.dataset.cand, type: el.querySelector('#add [name=type]').value }); store.save(true); IBR.render();
      ui.toast(b.dataset.cand + ' sekarang disamarkan.');
    });
    el.querySelector('#add').onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(e.target), term = fd.get('term').trim();
      if (term.length < 3) return ui.toast('Minimal 3 karakter.');
      st.mask.push({ term, type: fd.get('type') }); store.save(true); IBR.render();
    };
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
      const m = st.mask[Number(b.dataset.rm)];
      ui.modal('Hapus dari kamus', `<p><b>${esc(m.term)}</b> tidak akan disamarkan lagi dan bisa terbaca oleh pengguna.</p>`,
        () => { st.mask.splice(st.mask.indexOf(m), 1); store.save(true); IBR.render(); }, 'Hapus');
    });
  };

  views.admin = (el, params, sub, id) => {
    if (store.state.role !== 'admin') return denied(el);
    const fn = sections[sub || ''];
    if (fn) fn(el, params, id); else sections[''](el, params);
  };
})();
