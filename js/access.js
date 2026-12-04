/* Peran dari akun claude.ai (hanya saat dibuka sebagai artifact di claude.ai).
   - Pemilik dan Editor artifact (menu Share) = Admin TechConnect.
   - Orang di daftar Reviewer (disimpan di database artifact, diatur Admin) = Reviewer.
   - Semua orang lain = Pengguna grup.
   Di luar claude.ai (mis. dari file zip) tidak ada akun: peran tetap dipilih dari menu "Lihat sebagai".
   Catatan: ini membatasi TAMPILAN, bukan pengamanan data; semua data tetap termuat di browser. */
(function () {
  const IBR = window.IBR;
  const { store } = IBR;
  const REVIEWERS_DOC = 'config/reviewers';

  const access = IBR.access = {
    online: !!(window.claude && typeof window.claude.use === 'function'),
    ready: false,          // peran akun sudah diketahui
    realRole: null,        // peran sebenarnya dari akun: 'admin' | 'reviewer' | 'user'
    noIdentity: false,     // dibuka tanpa akun (keluar/tamu tanpa identitas)
    meId: null,
    reviewers: [],         // daftar id akun Reviewer
    reviewersLoaded: false,
    user: null, db: null,
    canPickRole() { return !access.online || access.realRole === 'admin'; },
    async addReviewer(id) { return writeReviewers(access.reviewers.filter(x => x !== id).concat([id])); },
    async removeReviewer(id) { return writeReviewers(access.reviewers.filter(x => x !== id)); },
    profiles(ids) { return access.user ? access.user.profiles(ids) : Promise.resolve({}); },
    search(q) { return access.user ? access.user.search(q) : Promise.resolve([]); }
  };

  if (!access.online) { access.ready = true; return; }

  /* Sampai akun terbaca, tampilkan sebagai Pengguna (tidak pernah sempat terlihat sebagai Admin). */
  store.state.role = 'user';

  let writing = Promise.resolve();
  function writeReviewers(ids) {
    const next = writing.then(() => access.db.doc(REVIEWERS_DOC).set({ ids }));
    writing = next.catch(() => {});
    return next;
  }

  function decide() {
    const before = store.state.role;
    let role = 'user';
    if (access.isEditor) role = 'admin';
    else if (access.meId && access.reviewers.includes(access.meId)) role = 'reviewer';
    const changed = access.realRole !== role;
    access.realRole = role;
    access.ready = true;
    /* Admin boleh melihat sebagai peran lain; selain Admin dikunci ke perannya. */
    if (role !== 'admin' || changed) store.state.role = role;
    if (store.state.role !== before || changed) {
      const root = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || '';
      if ((root === 'admin' && store.state.role !== 'admin') || (root === 'review' && store.state.role === 'user')) location.hash = '#/';
    }
    if (IBR.render) IBR.render();
  }

  (async () => {
    const [user, db] = await Promise.all([
      window.claude.use('user').catch(() => null),
      window.claude.use('db').catch(() => null)
    ]);
    access.user = user; access.db = db;
    const me = user ? await user.me() : null;
    access.isEditor = !!(me && (me.isOwner || me.canEdit));
    access.meId = me ? me.id : null;
    access.noIdentity = !access.meId && !access.isEditor;
    if (!db) { access.reviewersLoaded = true; decide(); return; }
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; access.reviewersLoaded = true; decide(); } }, 10000);
    db.doc(REVIEWERS_DOC).onSnapshot(snap => {
      const data = snap.exists ? snap.data() : null;
      access.reviewers = data && Array.isArray(data.ids) ? data.ids.filter(x => typeof x === 'string') : [];
      access.reviewersLoaded = true;
      if (!settled && !(snap.metadata && snap.metadata.fromCache)) { settled = true; clearTimeout(timer); }
      decide();
    }, () => { settled = true; clearTimeout(timer); access.reviewersLoaded = true; decide(); });
  })().catch(() => { access.realRole = 'user'; access.ready = true; if (IBR.render) IBR.render(); });
})();
