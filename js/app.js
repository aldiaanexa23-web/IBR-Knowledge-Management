/* Router, navigasi, dan aksi global. */
(function () {
  const IBR = window.IBR;
  const { store, ui, views } = IBR;
  const { esc, icon } = ui;
  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  const tray = document.getElementById('tray');

  const NAV = [
    ['#/', 'Beranda', 'home', null], ['#/cari', 'Katalog', 'grid'], ['#/peta', 'Peta Masalah', 'map'], ['#/bandingkan', 'Bandingkan', 'compare'],
    ['#/galeri', 'Contoh Terbaik', 'star'], ['#/koleksi', 'Koleksi', 'bookmark'],
    ['#/review', 'Review AI', 'shield', ['reviewer', 'admin']], ['#/admin', 'Admin', 'settings', ['admin']]
  ];
  const ROUTES = { '': 'home', cari: 'search', kasus: 'detail', peta: 'map', bandingkan: 'compare', galeri: 'gallery', koleksi: 'collections', review: 'review', admin: 'admin' };

  function parse() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    const decode = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    return { parts: path.split('/').map(decode), params: new URLSearchParams(query || '') };
  }

  function chrome(root) {
    const role = store.state.role;
    const drafts = role === 'user' ? 0 : store.cases().filter(c => { const a = store.state.ai[c.id] || {}; return store.full ? a.status === 'disetujui' && !a.reviewed : a.status === 'draf'; }).length;
    nav.innerHTML = NAV.filter(n => !n[3] || n[3].includes(role)).map(([href, label, ic]) => {
      const on = href === '#/' ? root === '' : href === '#/' + root;
      return `<a href="${href}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${href === '#/review' && drafts ? `<b class="count">${drafts}</b>` : ''}</a>`;
    }).join('');
    const roleSel = document.getElementById('role');
    roleSel.value = role;
    const acc = IBR.access || { online: false, canPickRole: () => true };
    roleSel.closest('label').hidden = !acc.canPickRole();
    const who = document.getElementById('who');
    who.hidden = !acc.online;
    if (acc.online) who.textContent = !acc.ready ? 'Memeriksa akses akun…'
      : acc.realRole === 'admin' ? 'Masuk sebagai Admin TechConnect (pemilik/editor artifact).'
      : acc.noIdentity ? 'Masuk claude.ai untuk akses Reviewer.' : 'Masuk sebagai ' + store.ROLES[acc.realRole] + '.';
    const flag = document.getElementById('demo-flag');
    flag.hidden = !store.state.demo && !store.full;
    if (store.full) flag.textContent = 'Data internal. Jangan bagikan folder aplikasi ini.';
    const picked = store.state.compare.map(store.get).filter(Boolean);
    tray.hidden = !picked.length || root === 'bandingkan' || root === 'admin';
    tray.innerHTML = `<div><b>${picked.length}/3 dipilih</b>${picked.map(c => `<button class="chip" data-act="compare" data-id="${esc(c.id)}" title="Hapus">${esc(c.title)} ${icon('x')}</button>`).join('')}</div>
      <a class="btn primary ${picked.length < 2 ? 'disabled' : ''}" ${picked.length < 2 ? 'aria-disabled="true"' : 'href="#/bandingkan"'}>${picked.length < 2 ? 'Pilih 1 lagi' : 'Bandingkan'}</a>`;
    document.body.classList.toggle('has-tray', !tray.hidden);
  }

  let lastPath = null;
  IBR.render = function () {
    const { parts, params } = parse();
    const root = ROUTES[parts[0] || ''] ? parts[0] || '' : '';
    const y = window.scrollY, path = parts.join('/'), same = path === lastPath;
    lastPath = path;
    views[ROUTES[root]](view, params, parts[1], parts[2]);
    chrome(root);
    window.scrollTo(0, same ? y : 0);
    const h = view.querySelector('h1');
    document.title = (h && root ? h.textContent + ' · ' : '') + 'IBR Knowledge Hub';
  };

  function toggleCompare(id) {
    const list = store.state.compare = store.state.compare.filter(x => store.get(x) || store.raw(x));
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else if (list.filter(store.get).length >= 3) return ui.toast('Maksimal 3 kasus. Hapus satu dulu.');
    else list.push(id);
    store.save(); IBR.render();
  }

  function saveDialog(id) {
    const cols = store.state.collections;
    ui.modal('Simpan ke koleksi', `
      ${cols.map(c => `<label class="check"><input type="checkbox" name="col" value="${esc(c.id)}" ${c.ids.includes(id) ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('')}
      <label class="field"><span>${cols.length ? 'Atau buat koleksi baru' : 'Nama koleksi baru'}</span><input name="new" maxlength="60" placeholder="Mis. Ide untuk rapat Q1"></label>`,
      fd => {
        const chosen = fd.getAll('col');
        cols.forEach(c => {
          c.ids = c.ids.filter(x => x !== id);
          if (chosen.includes(c.id)) c.ids.push(id);
        });
        const name = fd.get('new').trim();
        if (name) cols.push({ id: 'col-' + Date.now(), name, ids: [id] });
        store.save(); IBR.render(); ui.toast('Koleksi diperbarui.');
      });
  }

  document.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act) {
      e.preventDefault();
      if (act.dataset.act === 'compare') toggleCompare(act.dataset.id); else saveDialog(act.dataset.id);
      return;
    }
    const a = e.target.closest('a');
    if (!a) return;
    if (a.classList.contains('skip')) { e.preventDefault(); view.focus(); return; }
    if (a.dataset.from === 'search') store.logClick();
    if (a.dataset.q) store.logSearch(a.dataset.q, IBR.engine.search(store.index(), a.dataset.q).length);
    if (a.hasAttribute('data-back') && history.length > 1) { e.preventDefault(); history.back(); }
  });

  document.addEventListener('submit', e => {
    const form = e.target.closest('[data-search]');
    if (!form) return;
    e.preventDefault();
    const q = form.q.value.trim();
    const { parts, params } = parse();
    const next = parts[0] === 'cari' ? params : new URLSearchParams();
    if (q) { next.set('q', q); store.logSearch(q, IBR.engine.search(store.index(), q).length); } else next.delete('q');
    const hash = '#/cari?' + next;
    if (location.hash === hash) IBR.render(); else location.hash = hash;
  });

  document.getElementById('role').addEventListener('change', e => {
    if (IBR.access && !IBR.access.canPickRole()) { e.target.value = store.state.role; return; }
    store.setRole(e.target.value);
    ui.toast('Sekarang melihat sebagai ' + store.ROLES[e.target.value] + '.');
    const root = parse().parts[0];
    if ((root === 'admin' && e.target.value !== 'admin') || (root === 'review' && e.target.value === 'user')) location.hash = '#/'; else IBR.render();
  });

  const menu = document.getElementById('menu');
  const closeMenu = () => { document.body.classList.remove('nav-open'); menu.setAttribute('aria-expanded', 'false'); };
  menu.innerHTML = icon('menu');
  menu.addEventListener('click', () => menu.setAttribute('aria-expanded', document.body.classList.toggle('nav-open')));
  document.getElementById('scrim').addEventListener('click', closeMenu);
  window.addEventListener('hashchange', () => { closeMenu(); document.querySelectorAll('dialog').forEach(d => d.close()); IBR.render(); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.querySelector('dialog')) {
      const input = view.querySelector('[data-search] input');
      e.preventDefault();
      if (input) input.focus(); else location.hash = '#/';
    }
  });

  IBR.render();
})();
