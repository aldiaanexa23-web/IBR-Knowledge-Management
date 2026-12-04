/* Pembaca .xlsx dan .csv minimal tanpa library luar. File diproses di browser saja. */
(function () {
  const IBR = window.IBR;

  async function unzip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('File bukan .xlsx yang valid.');
    const count = v.getUint16(eocd + 10, true);
    let p = v.getUint32(eocd + 16, true);
    const files = {}, dec = new TextDecoder();
    for (let i = 0; i < count; i++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      files[name] = async () => {
        const data = u8.subarray(start, start + size);
        if (method === 0) return dec.decode(data);
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).text();
      };
      p += 46 + nl + el + cl;
    }
    return files;
  }

  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const all = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));

  /* Mengembalikan daftar sheet: [{name, rows: string[][]}] */
  async function readXlsx(buf) {
    const files = await unzip(buf);
    const shared = files['xl/sharedStrings.xml']
      ? all(xml(await files['xl/sharedStrings.xml']()), 'si').map(si => all(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''))
      : [];
    const names = Object.keys(files).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const sheets = [];
    for (const name of names) {
      const doc = xml(await files[name]());
      /* Tautan pada sel (mis. "Buka deck") disimpan terpisah dari teksnya. */
      const relFile = files[name.replace('worksheets/', 'worksheets/_rels/') + '.rels'];
      const targets = relFile ? new Map(all(xml(await relFile()), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')])) : new Map();
      const links = new Map(all(doc, 'hyperlink').map(h => [h.getAttribute('ref'), targets.get(h.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'))]));
      const rows = all(doc, 'row').map(row => {
        const out = [], urls = {};
        all(row, 'c').forEach((c, i) => {
          const ref = (c.getAttribute('r') || '').replace(/\d/g, '');
          const col = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i;
          const type = c.getAttribute('t'), val = all(c, 'v')[0];
          let value = type === 'inlineStr' ? all(c, 't').map(t => t.textContent).join('') : val ? val.textContent : '';
          if (type === 's') value = shared[Number(value)] || '';
          out[col] = value;
          if (links.get(c.getAttribute('r'))) urls[col] = links.get(c.getAttribute('r'));
        });
        return Object.assign(Array.from(out, x => x || ''), { links: urls });
      });
      sheets.push({ name, rows });
    }
    return sheets;
  }

  function readCsv(text) {
    text = text.replace(/^\uFEFF/, '');
    const firstLine = text.split(/\r?\n/)[0];
    const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
    const rows = [[]];
    let cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { rows[rows.length - 1].push(cell); cell = ''; }
      else if (ch === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
      else if (ch !== '\r') cell += ch;
    }
    rows[rows.length - 1].push(cell);
    return [{ name: 'csv', rows }];
  }

  IBR.readTable = async file => /\.csv$/i.test(file.name) ? readCsv(await file.text()) : readXlsx(await file.arrayBuffer());
})();
