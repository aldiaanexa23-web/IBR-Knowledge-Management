/* Helper tampilan: escaping, ikon, komponen, modal, toast. */
(function () {
  const IBR = window.IBR;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    map: '<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>',
    compare: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
    print: '<path d="M7 9V3h10v6M7 18H4v-7h16v7h-3M7 14h10v7H7z"/>',
    up: '<path d="M7 11v9H4v-9zM7 11l4-8c1.7 0 2.7 1.3 2.3 3L12.7 9H19a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.6 20H7"/>',
    down: '<path d="M17 13V4h3v9zM17 13l-4 8c-1.7 0-2.7-1.3-2.3-3l.6-3H5a2 2 0 0 1-2-2.4l1.4-7A2 2 0 0 1 6.4 4H17"/>',
    flag: '<path d="M5 21V4h11l-1.5 4L16 12H5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>'
  };
  const icon = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

  const statusClass = { 'Ide': 'st-ide', 'Pilot': 'st-pilot', 'Implementasi': 'st-impl', 'Dampak terealisasi': 'st-real', 'Dihentikan': 'st-stop' };
  /* Versi lengkap tidak memakai status implementasi. */
  const statusBadge = s => IBR.REAL ? '' : `<span class="badge ${statusClass[s] || 'st-none'}">${esc(s || 'Status belum diisi')}</span>`;
  const dimClass = { 'Kuat': 'd-strong', 'Cukup': 'd-mid', 'Perlu diperkuat': 'd-weak', 'Excellent': 'd-strong', 'Good': 'd-mid', 'Developing': 'd-weak', 'Tidak dinilai': 'd-na' };
  /* Penilaian: level keseluruhan dari "Nilai IBR" penilai (Excel), lalu 5 dimensi yang dinilai dari teks ringkasan beserta alasannya. */
  const dimsHtml = (a, c) => { const g = c ? (c.grade || IBR.gradeOf(c.score)) : '';
    const head = g ? `<div class="grade"><span>Penilaian keseluruhan dari penilai</span><b class="${dimClass[g]}">${esc(g)}</b>${c.score !== undefined && IBR.store && IBR.store.state.role === 'admin' ? `<small>Nilai IBR ${esc(String(c.score))} · hanya terlihat Admin</small>` : `<small>Rentang ${esc(IBR.GRADE_RANGES[g])} pada rubrik IBR</small>`}</div>` : `<div class="grade"><span>Penilaian keseluruhan dari penilai</span><b class="d-na">Belum ada nilai</b></div>`;
    return head + `<p class="muted small">Lima dimensi di bawah dinilai otomatis dari teks ringkasan di Excel (bukan dari penilai), lengkap dengan alasannya.</p>
    <div class="dims rubric">${IBR.DIMENSIONS.map((d, i) => { const lv = (a.dims || [])[i] || '', why = (a.why || [])[i];
    const rv = i === 1 && a.rcAI ? a.rcAI : null;
    return `<div><span>${esc(d)}</span><b class="${dimClass[lv] || ''}">${esc(lv || '—')}</b>${why ? `<p class="why">${esc(why)}</p>` : ''}${rv ? `<p class="rcai"><b class="${{ S: 'd-strong', P: 'd-mid', T: 'd-weak' }[rv.v] || ''}">Dicek AI: ${esc(IBR.RC_VERDICTS[rv.v] || rv.v)}</b> ${esc(rv.r)}</p>` : ''}<details><summary>Cara menilai</summary><small>${esc(IBR.DIM_HOW[i])}${IBR.store && IBR.store.state.role === 'admin' ? ' <a href="#/admin/aturan">Lihat semua aturan</a>' : ''}</small></details></div>`; }).join('')}</div>`; };
  const patternName = k => (IBR.PATTERNS[k] || IBR.PATTERNS.lainnya).name;

  function card(c, opts = {}) {
    const st = IBR.store.state;
    const inCmp = st.compare.includes(c.id);
    const saved = st.collections.some(col => col.ids.includes(c.id));
    return `<article class="card case-card">
      <div class="case-top"><span class="tag sector">${esc(c.sector)}</span><span class="tag">${esc(c.level)}</span>${statusBadge(c.status)}</div>
      <h3><a href="#/kasus/${esc(c.id)}" data-from="${opts.from || ''}">${esc(c.title)}</a></h3>
      <p class="clamp">${esc(IBR.engine.firstClause(c.problem))}.</p>
      ${opts.note ? `<p class="note">${opts.note}</p>` : ''}
      ${c.hidden && c.hidden.length ? `<p class="warn-line">${icon('lock')} Belum tayang: ${esc(c.hidden.join(', '))}</p>` : ''}
      <div class="case-foot"><span class="muted">${esc(c.category)}</span>
        <span class="case-actions">
          <button class="icon-btn ${inCmp ? 'on' : ''}" data-act="compare" data-id="${esc(c.id)}" title="${inCmp ? 'Hapus dari perbandingan' : 'Bandingkan'}" aria-label="Bandingkan" aria-pressed="${inCmp}">${icon('compare')}</button>
          <button class="icon-btn ${saved ? 'on' : ''}" data-act="save" data-id="${esc(c.id)}" title="Simpan ke koleksi" aria-label="Simpan ke koleksi" aria-pressed="${saved}">${icon('bookmark')}</button>
        </span></div>
    </article>`;
  }

  const empty = (title, text, action) => `<div class="empty">${icon('search')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action || ''}</div>`;
  const pageHead = (title, sub, right) => `<header class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${right ? `<div class="head-actions">${right}</div>` : ''}</header>`;
  const select = (name, label, options, value, all = 'Semua') =>
    `<label class="field"><span>${esc(label)}</span><select name="${esc(name)}">${all === null ? '' : `<option value="">${esc(all)}</option>`}${options.map(o => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`;
    }).join('')}</select></label>`;

  function modal(title, body, onSubmit, submitLabel = 'Simpan', cls = '') {
    const d = document.createElement('dialog');
    d.className = 'modal ' + cls;
    d.innerHTML = `<form method="dialog"><div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button></div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot"><button type="button" class="btn ghost" data-close>${onSubmit ? 'Batal' : 'Tutup'}</button>${onSubmit ? `<button type="submit" class="btn primary">${esc(submitLabel)}</button>` : ''}</div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => d.close()));
    d.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      if (!onSubmit || onSubmit(new FormData(e.target), d) !== false) d.close();
    });
    d.showModal();
    return d;
  }

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const fmtDateTime = iso => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

  function downloadCsv(name, rows) {
    const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const blob = new Blob(['\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' });
    const plain = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    if (!(window.claude && window.claude.use)) { plain(); return; }
    window.claude.use('downloads').catch(() => null).then(dl => {
      if (!dl) { plain(); return; }
      dl.save({ filename: name, data: blob }).catch(e => { if (e && e.code !== 'declined') toast('File belum bisa disimpan. Coba lagi.'); });
    });
  }

  /* Simpan halaman sebagai PDF. Di halaman artifact claude.ai jendela cetak diblokir, jadi PDF dibuat
     di browser (html2pdf) lalu diserahkan lewat kapabilitas downloads. Di luar artifact: cetak biasa. */
  let pdfLib;
  const loadPdfLib = () => pdfLib || (pdfLib = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
    s.onload = () => window.html2pdf ? ok(window.html2pdf) : fail(new Error('lib'));
    s.onerror = () => { pdfLib = null; fail(new Error('lib')); };
    document.head.appendChild(s);
  }));
  let pdfBusy = false;
  async function savePdf(filename) {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
    if (!dl) { window.print(); return; }
    if (pdfBusy) return;
    pdfBusy = true; toast('Menyiapkan PDF…');
    /* Salin isi halaman ke lembar terpisah: tanpa tombol, menu lipat, dan bagian khusus layar. */
    const sheet = document.createElement('div');
    sheet.className = 'pdf-sheet';
    sheet.innerHTML = document.getElementById('view').innerHTML;
    sheet.querySelectorAll('details, .no-print').forEach(n => n.remove());
    try {
      const html2pdf = await loadPdfLib();
      const worker = html2pdf().set({
        margin: [12, 12, 12, 12], filename,
        image: { type: 'jpeg', quality: 0.92 },
        html2canvas: { scale: 2, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.card:not(.story)', 'tr', 'li'] }
      }).from(sheet).toPdf();
      const pdf = await worker.get('pdf');
      const n = pdf.internal.getNumberOfPages(), w = pdf.internal.pageSize.getWidth(), h = pdf.internal.pageSize.getHeight();
      for (let i = 1; i <= n; i++) {
        pdf.setPage(i);
        pdf.setTextColor(225, 228, 233); pdf.setFontSize(48);
        pdf.text('Internal grup', w / 2, h / 2, { align: 'center', angle: 28 });
      }
      const blob = pdf.output('blob');
      await dl.save({ filename, data: blob });
      toast('PDF tersimpan.');
    } catch (e) {
      const code = e && e.code;
      if (code === 'declined') toast('Penyimpanan PDF dibatalkan.');
      else if (code === 'rate_limited') toast('Masih ada permintaan simpan yang terbuka. Coba lagi sebentar.');
      else if (code === 'host_unavailable') toast('Aplikasi ini tidak bisa menyimpan file. Buka halaman di browser komputer.');
      else toast('PDF belum bisa dibuat. Periksa koneksi internet lalu coba lagi.');
    } finally { pdfBusy = false; }
  }

  IBR.ui = { esc, icon, card, empty, pageHead, select, modal, toast, statusBadge, dimClass, dimsHtml, patternName, fmtDate, fmtDateTime, downloadCsv, savePdf };
  IBR.views = {};
})();
