/* Taksonomi dan pola masalah. Data kasus ada di data-ibr.js. */
(function () {
  const IBR = (window.IBR = window.IBR || {});

  IBR.LEVELS = ['SMDP', 'MMDP', 'EMDP'];
  IBR.SECTORS = ['Pertambangan & SDA', 'Perbankan', 'Jasa Keuangan Non-Bank', 'Teknologi', 'Energi Terbarukan'];
  IBR.CATEGORIES = ['Operasional', 'Risk, Legal & Compliance', 'Finance & Accounting', 'Sales & Marketing', 'HR', 'IT & Digital'];
  IBR.STATUSES = ['Ide', 'Pilot', 'Implementasi', 'Dampak terealisasi', 'Dihentikan'];
  IBR.CONSENT = { ya: 'Ya', menolak: 'Menolak', belum: 'Belum dihubungi' };
  /* Rubrik penilaian IBR (sama untuk SMDP, MMDP, EMDP). Communication & Presentation butuh deck dan sesi presentasi, jadi tidak dinilai dari Excel. */
  IBR.DIMENSIONS = ['Masalah & Data', 'Root Cause', 'Kesesuaian Solusi–Root Cause', 'Kelayakan Implementasi', 'Keterukuran Impact'];
  IBR.DIM_HOW = [
    'Kuat: ≥3 data angka di uraian masalah. Cukup: 1–2 data angka. Perlu diperkuat: tanpa data angka.',
    'Dua cek: (1) AI membaca uraian masalah dan root cause kasus ini lalu menilai apakah root cause benar-benar menjelaskan masalahnya: Sesuai, Sebagian, atau Tidak sesuai. (2) Aturan metode: menyebut 5 Why atau Fishbone (Ishikawa) dan rinci (≥80 karakter). Kuat: Sesuai + metode + rinci. Cukup: Sesuai tanpa metode/masih singkat, atau Sebagian. Perlu diperkuat: Tidak sesuai, kosong, atau <40 karakter.',
    'Kuat: solusi menyasar ≥3 unsur yang sama dengan akar masalah. Cukup: 1–2 unsur. Perlu diperkuat: tidak ada unsur yang sama, atau solusi/root cause kosong.',
    'Dicek 5 unsur rencana: timeline, tahapan, PIC, resource/biaya, risiko/mitigasi. Kuat: ≥4 unsur. Cukup: 2–3. Perlu diperkuat: ≤1 atau rencana kosong.',
    'Kuat: dampak berangka dengan pembanding sebelum–sesudah. Cukup: berangka tanpa pembanding. Perlu diperkuat: tanpa angka.'
  ];
  /* Aturan penilaian 5 dimensi (ditampilkan di Admin › Aturan penilaian). Dinilai dari teks ringkasan Excel. */
  IBR.DIM_RULES = [
    { dim: 'Masalah & Data', from: 'Kolom Latar Belakang Masalah', check: 'Jumlah data angka: volume, waktu, biaya, persentase, atau frekuensi (mis. "82 hari", "Rp1,2 miliar", "37,5%", "200+ baris"). Tanggal dan nomor regulasi tidak dihitung.',
      kuat: 'Ada ≥3 data angka', cukup: 'Ada 1–2 data angka', perlu: 'Tidak ada data angka' },
    { dim: 'Root Cause', from: 'Kolom Root Cause', check: '(1) Cek AI per kasus: apakah penyebab yang ditulis benar-benar menjelaskan masalah yang diangkat, bukan mengulang gejala, menyebut ketiadaan solusi, atau masih hipotesis. Hasil: Sesuai, Sebagian, Tidak sesuai, dengan alasan satu kalimat. (2) Apakah penelusuran memakai 5 Why atau Fishbone (Ishikawa) dan dijelaskan rinci.',
      kuat: 'Cek AI Sesuai, menyebut 5 Why atau Fishbone/Ishikawa, dan teks ≥80 karakter', cukup: 'Cek AI Sesuai tetapi tanpa 5 Why/Fishbone atau <80 karakter; atau cek AI Sebagian', perlu: 'Cek AI Tidak sesuai, kosong, atau <40 karakter' },

    { dim: 'Kesesuaian Solusi–Root Cause', from: 'Kolom Root Cause dan Solusi', check: 'Jumlah unsur (kata kunci ≥5 huruf, di luar kata umum) yang muncul di root cause dan juga di solusi. Unsur yang sama menandakan solusi menyasar penyebabnya.',
      kuat: '≥3 unsur sama', cukup: '1–2 unsur sama', perlu: 'Tidak ada unsur sama, atau solusi/root cause kosong' },
    { dim: 'Kelayakan Implementasi', from: 'Kolom Implementation Plan', check: 'Ada tidaknya 5 unsur rencana: (1) timeline (minggu/bulan/tanggal/kuartal), (2) tahapan (fase, stage-gate, pilot, rollout, PDCA), (3) PIC atau pihak penanggung jawab, (4) resource/biaya (Rp, budget, capex, vendor, headcount), (5) risiko/mitigasi.',
      kuat: '≥4 dari 5 unsur', cukup: '2–3 unsur', perlu: '≤1 unsur, atau rencana kosong' },
    { dim: 'Keterukuran Impact', from: 'Kolom Expected Impact', check: 'Apakah dampak dinyatakan dengan angka, dan apakah ada pembanding kondisi awal ("dari … menjadi …", "baseline", →).',
      kuat: 'Angka dengan pembanding sebelum–sesudah', cukup: 'Ada angka, tanpa pembanding', perlu: 'Tanpa angka (kualitatif) atau kosong' }
  ];
  /* Aturan Kekuatan, Celah, dan Pertanyaan: dari bukti yang ada/tidak ada di teks ringkasan Excel. Maks. 3 kekuatan, 3 celah, 4 pertanyaan, diambil sesuai urutan unsur. */
  IBR.SG_RULES = [
    { unsur: 'Data masalah', kuat: '≥3 data angka di uraian masalah (dikutip 2 contoh)', celah: '0–2 data angka: minta baseline besarnya masalah', tanya: 'Berapa besar masalahnya saat ini dalam angka (volume, waktu, biaya, atau frekuensi)?' },
    { unsur: 'Root cause', kuat: 'Cek AI Sesuai, menyebut 5 Why atau Fishbone/Ishikawa, dan teks ≥80 karakter (metode dikutip)', celah: 'Kosong/<40 karakter: minta penyebab utama; cek AI Sebagian/Tidak sesuai: minta penyebab yang benar-benar menjelaskan masalah; tanpa 5 Why/Fishbone: minta penelusuran; singkat: minta penjelasan', tanya: 'Apa penyebab utama dan bagaimana ditelusuri? / Apakah penyebab yang ditulis memang penyebab dari masalah yang diangkat? / Apakah akar masalah sudah ditelusuri dengan 5 Why atau Fishbone, dan apa hasilnya?' },
    { unsur: 'Solusi vs root cause', kuat: '≥3 unsur sama di solusi dan root cause (dikutip)', celah: '0–2 unsur sama: minta penjelasan bagaimana solusi menghilangkan penyebab; solusi kosong: minta solusi', tanya: 'Bagaimana solusi ini menghilangkan penyebab yang disebut di root cause?' },
    { unsur: 'Rencana implementasi', kuat: '≥4 dari 5 unsur: timeline, tahapan, PIC, resource/biaya, risiko/mitigasi', celah: 'Menyebut unsur yang belum ada; rencana kosong: minta rencana', tanya: 'Bagaimana [unsur yang belum ada] untuk rencana ini akan diatur?' },
    { unsur: 'Dampak', kuat: 'Angka dengan pembanding sebelum–sesudah (dikutip)', celah: 'Angka tanpa baseline: minta baseline; tanpa angka: minta target berangka', tanya: 'Berapa kondisi awal (baseline)? / Berapa target dampak dalam angka?' },
    { unsur: 'Alternatif solusi', kuat: 'Teks menyebut opsi lain yang dibandingkan ("dipilih dibanding", "dari tiga opsi", dll.; dikutip)', celah: 'Tidak ada: minta alternatif dan alasan memilih', tanya: 'Opsi solusi apa saja yang dipertimbangkan, dan mengapa solusi ini yang dipilih?' }
  ];
  /* Metode analisis akar masalah yang diakui (semua level). */
  IBR.RC_METHODS = ['5 Why / 5 Whys', 'Fishbone / Ishikawa'];
  /* Hasil cek AI atas root cause per kasus. */
  IBR.RC_VERDICTS = { S: 'Sesuai', P: 'Sebagian', T: 'Tidak sesuai' };
  IBR.RUBRIC_DIMENSIONS = ['Problem Understanding & Analysis', 'Quality of Solution', 'Implementation Plan Feasibility', 'Communication & Presentation'];
  IBR.DIM_WEIGHTS = [30, 30, 25, 15];
  IBR.DIM_LEVELS = ['Excellent', 'Good', 'Developing'];
  /* Level keseluruhan diambil dari kolom "Nilai IBR" di Excel (skor penilai), memakai rentang rubrik. */
  IBR.GRADE_RANGES = { Excellent: '85–100', Good: '65–84', Developing: '<65' };
  IBR.gradeOf = s => { const n = Number(s); return !(n > 0) ? '' : n >= 85 ? 'Excellent' : n >= 65 ? 'Good' : 'Developing'; };
  IBR.RUBRIC = [
    ['Problem spesifik, berbasis data, dan jelas ruang lingkupnya. Analisis akar masalah mendalam. Data disajikan dan diinterpretasikan dengan benar.', 'Problem jelas dan cukup terdefinisi. Analisis akar masalah ada namun belum mendalam. Data tersedia sebagian.', 'Problem tidak jelas/terlalu luas. Akar masalah disebutkan tanpa analisis. Minim atau tanpa data.'],
    ['Solusi langsung menjawab akar masalah yang tervalidasi. Mempertimbangkan alternatif. Solusi spesifik, praktis, dan terargumentasi dengan baik.', 'Solusi menjawab problem namun belum sepenuhnya ke akar masalah. Cukup spesifik. Alternatif terbatas.', 'Solusi generik, hanya symptom-based, atau tidak terkait jelas dengan analisis.'],
    ['Rencana detail: langkah jelas, PIC, timeline, dan resource. Risiko & dependensi diidentifikasi. KPI/success metrics terdefinisi.', 'Rencana cukup jelas dengan beberapa detail. Timeline & PIC ada. Metrics sebagian ada.', 'Rencana tidak jelas/tidak ada. Tidak ada timeline, PIC, atau ukuran keberhasilan.'],
    ['Deck jelas, logis, dan visual baik. Presenter percaya diri, mampu menjawab Q&A dengan argumentasi. Evidence dikutip dengan tepat.', 'Deck cukup jelas. Presenter menyampaikan poin utama. Jawaban Q&A masih kurang mendalam.', 'Deck sulit dipahami/tidak lengkap. Presenter kesulitan dalam Q&A.']
  ];

  /* Pola masalah (AI5). words = kata penanda dan subs = petunjuk sub-kategori untuk pengelompokan awal;
     alt = praktik umum industri (AI2-b). Hasil pengelompokan diverifikasi Admin. */
  IBR.PATTERNS = {
    rekonsiliasi: { name: 'Rekonsiliasi, settlement & transaksi manual', words: 'rekonsiliasi|reconcil|closing|pencocokan|jurnal|journal|settlement|accrue|accrual|general ledger', subs: ['Rekonsiliasi & Closing'],
      alt: ['Rekonsiliasi berbasis aturan', 'Pencocokan transaksi dijalankan otomatis dengan aturan toleransi; tim hanya menangani selisih (exception).', 'Waktu proses turun tajam, tetapi aturan harus dirawat saat format sumber berubah.'],
      rc: 'Pekerjaan manual biasanya muncul karena format data antar sumber tidak seragam dan belum ada integrasi sistem.' },
    pembayaran: { name: 'Pembayaran, invoice & penagihan tersendat', words: 'pembayaran|payment|invoice|faktur|penagihan|collection|tunggakan|pencairan dana|withdrawal|receivable', subs: ['Pembayaran, Invoice & Penagihan'],
      alt: ['Antrean pembayaran satu pintu dengan SLA', 'Dokumen masuk lewat satu kanal dengan pemeriksaan kelengkapan di awal dan status yang bisa dilihat pengaju.', 'Keterlambatan lebih mudah dilacak, tetapi semua unit harus meninggalkan jalur informal.'],
      rc: 'Keterlambatan biasanya karena dokumen tidak lengkap, serah terima manual, dan status tidak terlihat bersama.' },
    pelaporan: { name: 'Pelaporan & rekap data manual', words: 'laporan|pelaporan|report|reporting|rekap|konsolidasi|template', subs: ['Pelaporan & Analisis Keuangan'],
      alt: ['Templat baku dan penarikan otomatis', 'Definisi dan templat disepakati sekali, lalu data ditarik otomatis dari sumbernya.', 'Hemat waktu berulang, tetapi perubahan kebutuhan laporan harus dikelola.'],
      rc: 'Rekap manual biasanya karena sumber data banyak, templat berbeda-beda, dan belum ada penarikan otomatis.' },
    data: { name: 'Data tersebar tanpa sumber tunggal', words: 'tersebar|silo|single source|data ?warehouse|datamart|self.service|database|sinkron|integrasi data|terfragmentasi', subs: ['Data & Self-Service'],
      alt: ['Data mart tunggal dengan pemilik data', 'Satu tabel acuan per domain dengan penanggung jawab dan jadwal pembaruan, dipakai oleh semua dashboard.', 'Keputusan lebih konsisten, tetapi tahap awal memerlukan kesepakatan definisi lintas tim.'],
      rc: 'Data tersebar umumnya karena tiap unit membangun pencatatan sendiri tanpa definisi dan pemilik data bersama.' },
    monitoring: { name: 'Pemantauan tugas & tindak lanjut tidak terpantau', words: 'monitoring|pemantauan|tracking|tracker|supervisi|visibilitas|workflow|status', subs: [],
      alt: ['Papan tugas bersama dengan tinjauan rutin', 'Setiap pekerjaan punya pemilik, tenggat, dan status di satu papan yang ditinjau mingguan.', 'Murah dan cepat, tetapi manfaatnya hilang bila tidak diperbarui.'],
      rc: 'Tindak lanjut tertinggal biasanya karena pemantauan tersebar di pesan dan catatan pribadi.' },
    approval: { name: 'Persetujuan & serah terima antar fungsi lambat', words: 'persetujuan|approval|tanda tangan|berjenjang|disposisi|hand.?off|handover|koordinasi|lintas fungsi', subs: [],
      alt: ['Persetujuan berbasis tingkat risiko', 'Kasus berisiko rendah disetujui otomatis atau satu tingkat; hanya kasus berisiko tinggi naik berjenjang.', 'Lead time turun, tetapi kriteria risiko harus disepakati dengan fungsi kontrol.'],
      rc: 'Persetujuan lambat biasanya karena jenjang yang sama untuk semua nilai risiko dan dokumen yang tidak lengkap sejak awal.' },
    verifikasi: { name: 'Proses & verifikasi dokumen nasabah lambat', words: 'verifikasi|kyc|underwriting|kredit|pembiayaan|klaim|pengajuan|berkas|proposal kredit|disbursement', subs: ['Operasional Layanan Keuangan'],
      alt: ['Kelengkapan dan triase di awal proses', 'Dokumen divalidasi saat diajukan dan dipisah menurut tingkat kerumitan sebelum diverifikasi.', 'Rework berkurang, tetapi aturan kelengkapan harus dirawat.'],
      rc: 'Proses lambat biasanya karena dokumen kurang baru diketahui belakangan dan verifikasi dikerjakan manual.' },
    dokumen: { name: 'Dokumen, kontrak & proses legal', words: 'legal|kontrak|contract|hukum|litigasi|klausul|law firm', subs: ['Legal & Dokumen Kontrak'],
      alt: ['Repositori kontrak dengan templat baku', 'Dokumen disimpan terpusat dengan templat, versi, dan pengingat masa berlaku.', 'Pencarian dan review lebih cepat, tetapi migrasi dokumen lama butuh waktu.'],
      rc: 'Masalah dokumen legal umumnya karena templat tidak baku, versi tidak terkendali, dan penyimpanan personal.' },
    kepatuhan: { name: 'Kepatuhan, pajak, tenggat & perizinan', words: 'kepatuhan|compliance|regulasi|regulator|ojk|pajak|tax|perizinan|izin|temuan qa|deadline|free float', subs: ['Kepatuhan & Pelaporan Regulator', 'Pajak'],
      alt: ['Register kewajiban dengan pengingat', 'Seluruh kewajiban dicatat dengan pemilik, tenggat, dan bukti pemenuhan; pengingat otomatis sebelum jatuh tempo.', 'Murah dan cepat, tetapi kualitasnya bergantung pada pembaruan register.'],
      rc: 'Keterlambatan kepatuhan umumnya karena kewajiban tidak punya pemilik jelas dan pemantauan mengandalkan ingatan.' },
    fraud: { name: 'Fraud, audit & pengendalian risiko', words: 'fraud|anomali|kecurangan|audit|investigasi|mencurigakan|limit|haircut|kontrol operasional|klaim ganda', subs: ['Fraud, Audit & Manajemen Risiko'],
      alt: ['Aturan red-flag lalu skor anomali', 'Mulai dari aturan sederhana yang bisa dijelaskan, lalu tambah model skor setelah data kasus terkumpul.', 'Mudah diaudit, tetapi aturan statis bisa dikelabui bila tidak diperbarui.'],
      rc: 'Fraud lolos biasanya karena pemeriksaan dilakukan setelah transaksi dan berdasarkan sampel.' },
    keselamatan: { name: 'Keselamatan kerja (K3)', words: 'keselamatan|safety|k3|insiden|kecelakaan|fatigue|bahaya|hazard|csms|fit for work|near.?miss', subs: ['Keselamatan Kerja (K3)', 'Keselamatan Kerja'],
      alt: ['Pelaporan near-miss yang mudah', 'Pekerja melaporkan kondisi berbahaya lewat formulir singkat, dengan tindak lanjut yang terlihat.', 'Risiko terdeteksi dini, tetapi perlu budaya tanpa menyalahkan.'],
      rc: 'Insiden berulang biasanya karena bahaya tidak dilaporkan atau tindak lanjutnya tidak ditutup.' },
    antrean: { name: 'Antrean & waktu hilang di operasi', words: 'antrean|antre|queue|idle|cycle time|waktu tunggu|delay time|jam kerja efektif', subs: ['Hauling'],
      alt: ['Penjadwalan slot dinamis', 'Kedatangan unit atau permintaan dibagi ke slot waktu sesuai kapasitas titik layanan, diperbarui tiap shift.', 'Antrean berkurang tanpa investasi besar, tetapi butuh disiplin jadwal dari semua pihak.'],
      rc: 'Antrean biasanya bersumber dari kedatangan yang tidak diatur, kapasitas titik layanan yang tidak seimbang, atau informasi posisi yang terlambat.' },
    downtime: { name: 'Keandalan alat, aset & jalan', words: 'breakdown|kerusakan|rusak|pemeliharaan|maintenance|korosi|jalan (?:tambang|hauling|angkut)|jembatan timbang|availability|failure', subs: ['Pemeliharaan Alat', 'Pemeliharaan PLTS'],
      alt: ['Pemeliharaan berbasis kondisi', 'Jadwal perawatan dipicu oleh data kondisi aktual, bukan hanya kalender.', 'Kerusakan mendadak berkurang, tetapi perlu sensor atau disiplin pencatatan kondisi.'],
      rc: 'Gangguan biasanya bersumber dari perawatan reaktif, beban melebihi rancangan, atau kondisi lingkungan yang tidak dipantau.' },
    ti: { name: 'Keandalan & kapasitas sistem TI', words: 'server|network|jaringan|database change|api|aplikasi|developer|production issue|infrastructure|coding|change request', subs: ['Infrastruktur & Keandalan IT', 'Layanan TI'],
      alt: ['Pemantauan otomatis dan standar perubahan', 'Sistem kritis dipantau otomatis dengan ambang peringatan; perubahan rutin memakai prosedur baku.', 'Gangguan terdeteksi lebih dini, tetapi peringatan perlu disetel agar tidak berlebihan.'],
      rc: 'Masalah sistem biasanya karena operasi masih manual, bergantung pada sedikit orang, dan kapasitas tidak dipantau.' },
    produksi: { name: 'Pencapaian produksi & perencanaan tambang', words: 'produksi|production|overburden|coal getting|pit|bcm|penambangan|mining plan|geologi|hauling|drilling|drone|oversize', subs: ['Produksi & Alat Tambang', 'Eksplorasi', 'Perencanaan Tambang'],
      alt: ['Kendali harian rencana versus aktual', 'Deviasi produksi per area dibahas harian dengan penyebab dan tindakan yang tercatat.', 'Masalah cepat terlihat, tetapi membutuhkan data lapangan yang tepat waktu.'],
      rc: 'Target meleset biasanya karena ketersediaan alat, urutan kerja yang tidak diikuti, atau deviasi rencana yang terlambat diketahui.' },
    alam: { name: 'Pengapalan, pelabuhan & gangguan alam', words: 'tongkang|barge|barging|jetty|pasut|pasang surut|kapal|vessel|laycan|demurrage|shipment|transhipment|pelabuhan', subs: ['Operasi Pelabuhan & Jetty', 'Logistik & Perencanaan Pengapalan', 'Logistik & Pengapalan'],
      alt: ['Jadwal operasi berbasis prediksi', 'Aktivitas dijadwalkan beberapa hari di muka mengikuti prediksi cuaca, pasang surut, dan kedatangan kapal.', 'Masalah dicegah dari hulu, tetapi butuh koordinasi dengan perencanaan.'],
      rc: 'Gangguan biasanya terjadi karena kondisi alam dan jadwal armada tidak dimasukkan ke perencanaan harian.' },
    inventaris: { name: 'Stok, aset & susut material', words: 'stok|inventaris|inventory|gudang|stockpile|persediaan|suku cadang|aset|tools|susut', subs: ['Inventori & Kualitas Produk', 'Loyalty & Promosi'],
      alt: ['Titik pemesanan ulang dan opname berkala', 'Setiap item punya batas minimum-maksimum serta jadwal pemeriksaan fisik.', 'Selisih dan stok kosong berkurang, tetapi parameter perlu ditinjau berkala.'],
      rc: 'Selisih stok biasanya karena pencatatan keluar-masuk tertunda dan tidak ada satu catatan acuan.' },
    lingkungan: { name: 'Reklamasi, air & dampak lingkungan', words: 'reklamasi|revegetasi|tanaman|tanam|lingkungan|sediment|tss|debu|kebisingan|air asam|rehab|kebun', subs: ['Lingkungan & Perizinan'],
      alt: ['Pemantauan berbasis titik kritis', 'Indikator lingkungan diukur di titik rawan dengan ambang tindakan yang disepakati.', 'Masalah tertangani lebih awal, tetapi pengukuran harus konsisten.'],
      rc: 'Target lingkungan meleset biasanya karena pemantauan terlambat dan standar tindakan belum baku.' },
    energi: { name: 'Ketergantungan BBM & efisiensi energi', words: 'bbm|bahan bakar|fuel|diesel|solar|listrik|elektrifikasi|electrif|e-?truck|charging|energi|emisi|net zero', subs: ['Energi & Elektrifikasi', 'Energi & Armada'],
      alt: ['Baseline dan target konsumsi per unit', 'Konsumsi diukur per unit dan per aktivitas; deviasi dari baseline ditindaklanjuti mingguan.', 'Penghematan terukur, tetapi butuh pengukuran yang akurat.'],
      rc: 'Pemborosan biasanya tidak terlihat karena konsumsi hanya diukur secara total, bukan per unit atau aktivitas.' },
    biaya: { name: 'Pengendalian anggaran & biaya', words: 'anggaran|budget|capex|biaya operasional|overhead|cost|efisiensi biaya|rugi fiskal|travel', subs: ['Budget & Perencanaan Keuangan', 'Pengadaan & Biaya'],
      alt: ['Kendali anggaran di titik pengajuan', 'Setiap pengajuan dicocokkan dengan sisa anggaran dan kriteria sebelum disetujui.', 'Pemborosan tercegah, tetapi proses pengajuan menjadi lebih disiplin.'],
      rc: 'Biaya sulit dikendalikan biasanya karena realisasi baru terlihat setelah terjadi dan alokasinya tidak jelas.' },
    pelanggan: { name: 'Akuisisi nasabah, dana & kampanye', words: 'nasabah|akuisisi|kampanye|campaign|investor|dpk|casa|leads|marketing|prospek|pelanggan', subs: ['Akuisisi & Kampanye', 'CRM & Data Pelanggan', 'Dana Pihak Ketiga', 'Akuisisi Nasabah', 'Pengembangan Bisnis'],
      alt: ['Segmentasi dan prioritas prospek', 'Prospek diberi skor potensi sehingga tenaga penjual fokus pada segmen bernilai tinggi.', 'Konversi naik, tetapi butuh data nasabah yang bersih.'],
      rc: 'Pertumbuhan lemah biasanya karena prospek tidak diprioritaskan dan tindak lanjut tidak terpantau.' },
    salesops: { name: 'Proses penjualan & proposal', words: 'sales|penjualan|proposal komersial|dealer|pre-sales|datasheet|seller|bancassurance', subs: ['Proses, Kinerja & Pelaporan Sales', 'Pipeline Penjualan'],
      alt: ['Tahapan penjualan baku dengan alat bantu', 'Tahapan, templat, dan tindak lanjut disamakan lalu dipantau dalam satu pipeline.', 'Kecepatan dan konsistensi naik, tetapi tim harus disiplin mencatat.'],
      rc: 'Proses penjualan lambat biasanya karena tahapan tidak baku dan bahan disusun ulang setiap kali.' },
    strategi: { name: 'Diversifikasi bisnis & model pertumbuhan', words: 'diversif|aum|m&a|akuisisi perusahaan|business model|model bisnis|roadmap|transformation|channel distribusi', subs: ['M&A & Ekspansi', 'Model Bisnis, Portofolio & Transformasi'],
      alt: ['Uji bertahap dengan gerbang keputusan', 'Strategi dipecah menjadi tahap dengan indikator lanjut atau berhenti sebelum investasi diperbesar.', 'Risiko terkendali, tetapi skala penuh tercapai lebih lambat.'],
      rc: 'Pertumbuhan terkonsentrasi biasanya karena produk, kanal, atau sumber pendapatan terlalu bertumpu pada satu hal.' },
    layanan: { name: 'Respons layanan & permintaan berulang', words: 'keluhan|komplain|customer service|layanan|chatbot|tiket|ticket|sla respon|self.service|permintaan token|request', subs: ['Layanan & Respons Pelanggan', 'Layanan Nasabah', 'Klaim'],
      alt: ['Triase dan SLA per kategori', 'Permintaan diklasifikasi saat masuk, diberi SLA, dan yang berulang disediakan swalayan.', 'Respons lebih konsisten, tetapi kategori harus sederhana agar dipakai.'],
      rc: 'Layanan lambat biasanya karena permintaan tidak diklasifikasi dan belum ada kanal swalayan.' },
    rekrutmen: { name: 'Rekrutmen & onboarding', words: 'rekrutmen|recruitment|hiring|onboarding|time.to.hire|mpp|manpower fulfil|kandidat', subs: ['Rekrutmen & Onboarding', 'Onboarding'],
      alt: ['Pipeline kandidat dan onboarding terstruktur', 'Kebutuhan posisi direncanakan lebih awal; karyawan baru punya mentor dan target 90 hari.', 'Waktu pengisian dan keluar dini turun, tetapi menuntut waktu atasan.'],
      rc: 'Rekrutmen lambat biasanya karena dimulai saat posisi sudah kosong dan kriteria belum disepakati.' },
    talenta: { name: 'Pengembangan, suksesi & retensi talenta', words: 'talent|talenta|suksesi|retensi|turnover|pelatihan|training|learning|kompetensi|idp|sertifikasi', subs: ['Learning & Training', 'Talent & Leadership', 'Retensi', 'Kompetensi'],
      alt: ['Jalur pengembangan dengan mentor', 'Setiap peran kunci punya peta kompetensi, mentor, dan tinjauan kemajuan tiap kuartal.', 'Retensi membaik, tetapi menuntut waktu atasan.'],
      rc: 'Masalah talenta umumnya terkait jalur karier yang tidak jelas atau pelatihan yang tidak terkait pekerjaan.' },
    sdm: { name: 'Administrasi SDM, kinerja & penghargaan', words: 'payroll|lembur|komisi|reward|recognition|kpi|job analysis|organisasi|staff cost|penghargaan|award|hr', subs: ['Reward, Payroll & Kinerja', 'Organisasi, Budaya & Workforce'],
      alt: ['Layanan SDM swalayan dengan data tunggal', 'Data karyawan dipakai bersama untuk perhitungan dan pengajuan rutin secara otomatis.', 'Beban administrasi turun, tetapi data induk harus dirapikan dulu.'],
      rc: 'Beban administrasi biasanya karena perhitungan manual dan data karyawan tersimpan terpisah.' },
    proyek: { name: 'Eksekusi proyek & desain engineering', words: 'proyek|project|desain|design|boq|engineering|konstruksi|pasca survey', subs: ['Engineering & Manajemen Proyek', 'Delivery'],
      alt: ['Gerbang proyek dan standar desain', 'Desain memakai pustaka standar dan setiap tahap punya syarat lanjut yang jelas.', 'Rework berkurang, tetapi standar harus diperbarui.'],
      rc: 'Proyek terlambat biasanya karena desain berulang, standar belum ada, dan kemajuan tidak terpantau.' },
    lainnya: { name: 'Belum dikelompokkan', words: '', subs: [],
      alt: ['Uji coba terbatas sebelum skala penuh', 'Solusi diuji pada satu unit dengan baseline dan kriteria lanjut/berhenti yang jelas.', 'Risiko rendah, tetapi hasil penuh lebih lama terlihat.'],
      rc: 'Akar masalah belum dapat diduga dari ringkasan; perlu pendalaman bersama penulis.' }
  };
  /* Urut abjad menurut nama; "Belum dikelompokkan" selalu di akhir. */
  IBR.PATTERNS = Object.fromEntries(Object.entries(IBR.PATTERNS).sort(([a, x], [b, y]) => (a === 'lainnya') - (b === 'lainnya') || x.name.localeCompare(y.name, 'id')));

})();
