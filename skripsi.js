// Teks bertanda -> dokumen DOCX sesuai Pedoman Penulisan Skripsi S1 Sosiologi FISIP Unsri 2023 (Bab III, IV, V, Lampiran).
// Dipakai di browser (global `docx`) dan di Node (tes).
(function (root) {
  const MM = 56.6929; // twips per mm
  const mm = (x) => Math.round(x * MM);
  const FONT = "Times New Roman";

  // Semua angka aturan ada di sini. Ubah di sini kalau pedoman berubah.
  const C = {
    w: 11906, h: 16838, // A4
    mL: mm(40), mT: mm(30), mR: mm(30), mB: mm(30), // kiri 40, lainnya 30 mm
    hf: mm(15), // nomor halaman 15 mm dari tepi
    indent: mm(10), // awal alinea 10 mm
    line15: 360, line1: 240, // 1,5 spasi & 1 spasi
    afterBab: 480, // jarak judul bab -> teks (~3 spasi)
    beforeSub: 480, // jarak akhir naskah -> sub judul (~3 spasi)
    maxAbstrak: 200, maxPersembahan: 50, maxJudul: 20, maxJudulSub: 22, // batas kata
  };
  C.tw = C.w - C.mL - C.mR;

  const FRONT = /^(KATA PENGANTAR|PRAKATA|UCAPAN TERIMA KASIH|ABSTRAK|ABSTRACT|RINGKASAN|DAFTAR ISI|DAFTAR TABEL|DAFTAR GAMBAR|DAFTAR LAMPIRAN|HALAMAN PERSEMBAHAN|PERSEMBAHAN|HALAMAN PERSETUJUAN|HALAMAN PENGESAHAN)$/;
  const BACK = /^(DAFTAR PUSTAKA|DAFTAR REFERENSI|LAMPIRAN)$/;
  const SINGLE = /^(ABSTRAK|ABSTRACT|RINGKASAN)$/; // pedoman: abstrak 1 spasi
  const HIDE_NO = /^(ABSTRAK|ABSTRACT|HALAMAN PERSETUJUAN|HALAMAN PENGESAHAN)$/; // nomor tidak ditulis, tetap dihitung
  const words = (s) => (s.match(/\S+/g) || []).length;

  function roman(n) {
    const m = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    let s = "";
    for (const [v, r] of m) while (n >= v) { s += r; n -= v; }
    return s;
  }

  // ---------- parser ----------
  function parse(text) {
    const groups = [];
    let g = null, tbl = null, skipped = 0;
    const flush = () => { if (tbl) { g.items.push({ k: "table", rows: tbl }); tbl = null; } };
    for (const raw of text.split(/\r?\n/)) {
      const l = raw.trim();
      if (!l) { if (g) flush(); continue; }
      let m = l.match(/^(#{1,3})\s+(.+)$/);
      if (m && m[1].length === 1) {
        if (g) flush();
        const t = m[2].trim().toUpperCase();
        g = { type: FRONT.test(t) ? "front" : BACK.test(t) ? "back" : "bab", title: t, items: [] };
        groups.push(g);
        continue;
      }
      if (!g) { skipped++; continue; }
      if (m) { flush(); g.items.push({ k: "h" + m[1].length, text: m[2].trim() }); continue; }
      if (l.startsWith("|")) {
        if (/^\|?[\s:|-]+\|?$/.test(l)) continue; // baris pemisah markdown
        (tbl = tbl || []).push(l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
        continue;
      }
      flush();
      if ((m = l.match(/^tabel:\s*(.+)$/i))) g.items.push({ k: "cap", text: m[1] });
      else if ((m = l.match(/^gambar:\s*(.+?)\s*\|\s*(.+)$/i))) g.items.push({ k: "fig", text: m[1], file: m[2].trim() });
      else if (l.startsWith("> ")) g.items.push({ k: "quote", text: l.slice(2) });
      else if ((m = l.match(/^(\(?[a-z0-9]{1,2}[.)]|-|•)\s+(.+)$/i))) g.items.push({ k: "li", mark: m[1] === "-" ? "•" : m[1], text: m[2], raw: l });
      else g.items.push({ k: "p", text: l });
    }
    if (g) flush();
    return { groups, skipped };
  }

  // ---------- builder ----------
  function build(D, cfg, text) {
    const { Paragraph, TextRun, AlignmentType: A, TabStopType: T } = D;
    const { groups, skipped } = parse(text);
    const warn = [];
    if (skipped) warn.push(skipped + " baris sebelum judul bab pertama (# ...) diabaikan.");

    const fns = {}; let fnId = 0; // catatan kaki
    const runs = (t, o = {}) =>
      t.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\^[^\]]+\])/).filter(Boolean).map((s) => {
        let b = o.bold, i = o.italics;
        if (/^\[\^.+\]$/.test(s)) {
          const id = ++fnId;
          fns[id] = { children: [new Paragraph({ spacing: { line: C.line1 }, alignment: A.JUSTIFIED, children: [new TextRun({ text: " " + s.slice(2, -1), font: FONT, size: 20 })] })] };
          return new D.FootnoteReferenceRun(id);
        }
        if (/^\*\*.+\*\*$/.test(s)) { s = s.slice(2, -2); b = true; }
        else if (/^\*.+\*$/.test(s)) { s = s.slice(1, -1); i = true; }
        return new TextRun({ text: s, font: FONT, size: (o.size || 12) * 2, bold: b, italics: i, color: "000000" });
      });
    const para = (text, o = {}) =>
      new Paragraph({
        alignment: o.align || A.JUSTIFIED,
        spacing: { line: o.line || C.line15, before: o.before || 0, after: o.after || 0 },
        indent: o.indent, heading: o.heading, keepNext: o.keepNext, pageBreakBefore: o.pageBreak, tabStops: o.tabStops,
        children: o.children || runs(text, o),
      });
    const ctr = (t, size, o = {}) => para(t, { align: A.CENTER, line: C.line1, bold: true, size, ...o });
    const plain = (t, o = {}) => ctr(t, 12, { bold: false, ...o });

    const mkHeader = (num) => new D.Header({ children: [new Paragraph({ alignment: A.RIGHT, children: num ? [new TextRun({ children: [D.PageNumber.CURRENT], font: FONT, size: 24 })] : [] })] });
    const mkFooter = ({ center, uns }) =>
      new D.Footer({
        children: [new Paragraph({
          tabStops: [{ type: T.CENTER, position: Math.round(C.tw / 2) }, { type: T.RIGHT, position: C.tw }],
          children: [
            new TextRun({ text: "\t", font: FONT, size: 24 }),
            ...(center ? [new TextRun({ children: [D.PageNumber.CURRENT], font: FONT, size: 24 })] : []),
            new TextRun({ text: "\t" + (uns ? "Universitas Sriwijaya" : ""), font: FONT, size: 24 }),
          ],
        })],
      });
    const fmt = (v, d) => ({ lowerRoman: D.NumberFormat.LOWER_ROMAN, upperRoman: D.NumberFormat.UPPER_ROMAN, decimal: D.NumberFormat.DECIMAL })[v || d];
    const pageProps = (extra) => ({
      page: { size: { width: C.w, height: C.h }, margin: { top: C.mT, right: C.mR, bottom: C.mB, left: C.mL, header: C.hf, footer: C.hf }, ...extra },
    });

    const judul = (cfg.judul || "").trim().toUpperCase();
    const usulan = /usulan/i.test(cfg.jenis || "");
    const jw = words(judul);
    if (jw > C.maxJudulSub) warn.push(`Judul ${jw} kata; pedoman maksimal ${C.maxJudulSub} (15-20 kata, subjudul maks ${C.maxJudulSub}).`);
    else if (jw > C.maxJudul) warn.push(`Judul ${jw} kata; pedoman 15-20 kata (maks ${C.maxJudulSub} bila ada subjudul).`);

    // ----- penomoran tabel, gambar, lampiran (untuk caption & daftar-daftar) -----
    const bab = groups.filter((g) => g.type === "bab");
    const lists = { tbl: [], fig: [], lamp: [] };
    bab.forEach((g, bi) => {
      let t = 0, f = 0;
      for (const it of g.items) {
        if (it.k === "cap") { it.no = `${bi + 1}.${++t}`; it.bm = "tbl_" + it.no.replace(".", "_"); lists.tbl.push({ label: `Tabel ${it.no} ${it.text}`, bm: it.bm }); }
        if (it.k === "fig") { it.no = `${bi + 1}.${++f}`; it.bm = "fig_" + it.no.replace(".", "_"); lists.fig.push({ label: `Gambar ${it.no} ${it.text}`, bm: it.bm }); }
      }
    });
    groups.filter((g) => g.title === "LAMPIRAN").forEach((g) => {
      let n = 0;
      for (const it of g.items) if (it.k === "h2") { it.no = ++n; it.bm = "lamp_" + n; lists.lamp.push({ label: `Lampiran ${n} ${it.text}`, bm: it.bm }); }
    });

    // ----- orang & tanggal untuk halaman pengesahan/persetujuan -----
    const dots = (n) => ".".repeat(n);
    const per = (k) => {
      const o = (cfg.orang && cfg.orang[k]) || {};
      const nama = (o.nama || "").trim();
      return { filled: !!nama, nama: nama || dots(32), nip: "NIP " + ((o.nip || "").trim() || dots(22)) };
    };
    const kota = (cfg.kota || "").trim() || "Palembang";
    const tgl = (cfg.tanggal || "").trim() || dots(16) + " 20" + dots(4);
    const nb = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
    const sig = (rows, wl = 0.55) => {
      const wL = Math.round(C.tw * wl), wR = C.tw - wL;
      const cell = (lines, w) => new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, children: (lines.length ? lines : [""]).map((t) => para(t, { align: A.LEFT, line: C.line1 })) });
      return new D.Table({
        width: { size: C.tw, type: D.WidthType.DXA }, columnWidths: [wL, wR],
        borders: { top: nb, bottom: nb, left: nb, right: nb, insideHorizontal: nb, insideVertical: nb },
        rows: rows.map((r) => new D.TableRow({ cantSplit: true, children: [cell(r[0], wL), cell(r[1], wR)] })),
      });
    };

    // ----- sampul & halaman judul -----
    function coverPage(withStatement) {
      const out = [
        ctr((cfg.jenis || "").toUpperCase(), 16, { after: 480 }),
        ctr(judul, 14, { after: withStatement ? 360 : 700 }),
      ];
      if (withStatement)
        out.push(plain(`Diajukan Sebagai Salah Satu Syarat Untuk Memperoleh Gelar S1 Sosiologi (S.Sos) pada Program Studi S1 Sosiologi, ${cfg.fakultas} ${cfg.universitas}`, { after: 480 }));
      if (cfg.logo)
        out.push(new Paragraph({ alignment: A.CENTER, spacing: { after: 480 }, children: [new D.ImageRun({ type: cfg.logo.type, data: cfg.logo.data, transformation: { width: 151, height: 159 } })] }));
      else if (!withStatement) warn.push("Logo Unsri belum diunggah; sampul tanpa logo (40 x 42 mm).");
      out.push(ctr((cfg.nama || "").toUpperCase(), 13), ctr(cfg.nim || "", 13, { after: 900 }));
      out.push(ctr((cfg.prodi || "").toUpperCase(), 14), ctr((cfg.fakultas || "").toUpperCase(), 14), ctr((cfg.universitas || "").toUpperCase(), 14), ctr(cfg.tahun || "", 14));
      return out;
    }

    // ----- halaman pengesahan & persetujuan (Lampiran 3, 4, 7, 8 pedoman) -----
    function formPage(title) {
      const isSah = title === "HALAMAN PENGESAHAN";
      const heading = (size) => new Paragraph({
        heading: D.HeadingLevel.HEADING_1, alignment: A.CENTER, keepNext: true, spacing: { line: C.line1, after: 360 },
        children: [new TextRun({ text: title, font: FONT, size: size * 2, bold: true, color: "000000" })],
      });
      const nm = [ctr((cfg.nama || "").toUpperCase(), 13), ctr(cfg.nim || "", 13, { after: 360 })];
      const pb1 = per("pembimbing1"), pb2 = per("pembimbing2"), kj = per("ketua-jurusan"), dk = per("dekan");
      const blockC = (label, p) => [plain(label, { after: 840 }), plain(p.nama, { bold: true }), plain(p.nip, { after: 240 })];
      if (usulan && isSah)
        return [heading(16), ctr(judul, 14, { after: 360 }), plain("diusulkan oleh", { after: 240 }), ...nm,
          plain("Telah Disetujui pada tanggal " + tgl, { after: 480 }), ...blockC("Pembimbing I", pb1), ...(pb2.filled ? blockC("Pembimbing II", pb2) : [])];
      if (usulan)
        return [heading(13),
          para(`Usulan Penelitian dengan judul "${judul || dots(30)}" telah diseminarkan dihadapan Tim Pembahas Seminar Proposal Program Studi S1 Sosiologi Fakultas Ilmu Sosial dan Ilmu Politik Universitas Sriwijaya pada tanggal ${tgl} dan dinyatakan sah untuk melakukan penelitian lebih lanjut.`, { line: C.line15, indent: { firstLine: C.indent }, after: 240 }),
          para(`${kota}, ${tgl}`, { align: A.RIGHT, line: C.line1, after: 240 }),
          para("Pembimbing :", { align: A.LEFT, line: C.line1, after: 120 }),
          sig([[[`1. ${pb1.nama}`, pb1.nip], [dots(30), "*tanda tangan dan tanggal*"]], ...(pb2.filled ? [[[`2. ${pb2.nama}`, pb2.nip], [dots(30), "*tanda tangan dan tanggal*"]]] : [])]),
          para("Pembahas :", { align: A.LEFT, line: C.line1, before: 240, after: 120 }),
          sig([1, 2].map((n) => { const p = per("pembahas" + n); return [[`${n}. ${p.nama}`, p.nip], [dots(30), "*tanda tangan dan tanggal*"]]; })),
          sig([[[""], ["Ketua Jurusan Sosiologi", "", "", kj.filled ? kj.nama : dots(32), kj.nip]]], 0.5)];
      if (isSah) { // pengesahan skripsi (L8)
        return [heading(14), ctr("SKRIPSI", 16, { after: 240 }), ctr(judul, 14, { after: 360 }), plain("Oleh:", { after: 240 }), ...nm,
          para(`${kota}, ${tgl}`, { align: A.RIGHT, line: C.line1, after: 360 }),
          sig([[["Pembimbing", "", "", pb1.nama, pb1.nip], ["Ketua Jurusan", "", "", kj.nama, kj.nip]]], 0.5),
          plain("Mengetahui,", { before: 480 }), plain("Dekan Fakultas Ilmu Sosial dan Ilmu Politik", {}), plain("Universitas Sriwijaya", { after: 840 }),
          plain(dk.nama, { bold: true }), plain(dk.nip)];
      }
      // persetujuan skripsi (L7)
      const pe = (n, k) => { const p = per(k); return [[`${n}${n ? ". " : ""}${p.nama}`, p.nip], [dots(30), "*tanda tangan dan tanggal*"]]; };
      return [heading(13),
        para(`Skripsi dengan judul "${judul || dots(30)}" telah dipertahankan dihadapan Tim Penguji Ujian Skripsi Program Studi S1 Sosiologi Fakultas Ilmu Sosial dan Ilmu Politik Universitas Sriwijaya pada tanggal ${tgl}`, { indent: { firstLine: C.indent }, after: 240 }),
        para(`${kota}, ${tgl}`, { align: A.RIGHT, line: C.line1, after: 240 }),
        para("Ketua:", { align: A.LEFT, line: C.line1, after: 120 }), sig([pe("1", "ketua-penguji")]),
        para("Anggota:", { align: A.LEFT, line: C.line1, before: 240, after: 120 }), sig([pe("2", "anggota1"), pe("3", "anggota2")]),
        para("Mengetahui:", { align: A.LEFT, line: C.line1, before: 360, after: 120 }),
        sig([[["Dekan", "Fakultas FISIP", "", dk.nama, dk.nip], ["Ketua Jurusan", "", "", kj.nama, kj.nip]]], 0.5)];
    }

    // ----- isi tiap grup -----
    let babNo = 0;
    const entry = (label, bm) => new Paragraph({
      spacing: { line: C.line1, after: 120 }, alignment: A.LEFT,
      tabStops: [{ type: T.RIGHT, position: C.tw, leader: D.LeaderType.DOT }],
      indent: { left: 0, right: 0 },
      children: [...runs(label), new TextRun({ text: "\t", font: FONT, size: 24 }), new D.PageReference(bm)],
    });
    function caption(label, bm, o = {}) {
      return new Paragraph({
        alignment: A.CENTER, keepNext: o.keepNext, spacing: { line: C.line1, before: o.before || 0, after: o.after || 0 },
        children: [new D.Bookmark({ id: bm, children: runs(label, { bold: true }) })],
      });
    }

    function groupBody(g) {
      const out = [];
      const isBab = g.type === "bab";
      const isLamp = g.title === "LAMPIRAN";
      const single = SINGLE.test(g.title);
      const line = single ? C.line1 : C.line15;
      let h2 = 0, h3 = 0, first = true;

      if (/^HALAMAN (PENGESAHAN|PERSETUJUAN)$/.test(g.title)) return formPage(g.title);

      if (isBab) {
        babNo++;
        const no = cfg.babRomawi ? roman(babNo) : String(babNo);
        out.push(new Paragraph({
          heading: D.HeadingLevel.HEADING_1, alignment: A.CENTER, keepNext: true, spacing: { line: C.line1, after: C.afterBab },
          children: [
            new TextRun({ text: "BAB " + no, font: FONT, size: 28, bold: true, color: "000000" }),
            new TextRun({ text: g.title, font: FONT, size: 28, bold: true, color: "000000", break: 1 }),
          ],
        }));
      } else if (g.title !== "DAFTAR ISI") {
        out.push(new Paragraph({
          heading: D.HeadingLevel.HEADING_1, alignment: A.CENTER, keepNext: true, spacing: { line: C.line1, after: C.afterBab },
          children: [new TextRun({ text: g.title, font: FONT, size: 28, bold: true, color: "000000" })],
        }));
      } else {
        out.push(ctr(g.title, 14, { after: C.afterBab }));
        out.push(new D.TableOfContents("Daftar Isi", { hyperlink: true, headingStyleRange: "1-3" }));
        return out;
      }

      const dl = { "DAFTAR TABEL": ["tbl", "tabel"], "DAFTAR GAMBAR": ["fig", "gambar"], "DAFTAR LAMPIRAN": ["lamp", "lampiran"] }[g.title];
      if (dl) {
        if (!lists[dl[0]].length) out.push(plain("(belum ada " + dl[1] + ")", { align: A.LEFT }));
        for (const e of lists[dl[0]]) out.push(entry(e.label, e.bm));
        return out;
      }

      if (single) {
        out.push(ctr(judul, 12, { after: 240 }));
        const n = words(g.items.map((i) => i.text || "").join(" "));
        if (g.title !== "RINGKASAN" && n > C.maxAbstrak) warn.push(`${g.title}: ${n} kata; pedoman maksimal ${C.maxAbstrak} kata.`);
      }
      if (/PERSEMBAHAN$/.test(g.title)) {
        const n = words(g.items.map((i) => i.text || "").join(" "));
        if (n > C.maxPersembahan) warn.push(`${g.title}: ${n} kata; pedoman maksimal ${C.maxPersembahan} kata.`);
      }

      if (g.title === "DAFTAR PUSTAKA" || g.title === "DAFTAR REFERENSI") {
        const strip = (s) => s.replace(/[*_]/g, "").toLowerCase();
        const refs = g.items.map((i) => i.raw || i.text).filter(Boolean).sort((a, b) => strip(a).localeCompare(strip(b), "id"));
        for (const r of refs) out.push(para(r, { line: C.line1, after: 200, indent: { left: C.indent, hanging: C.indent } }));
        return out;
      }

      for (const it of g.items) {
        switch (it.k) {
          case "h2":
            if (isLamp) {
              out.push(new Paragraph({
                heading: D.HeadingLevel.HEADING_2, alignment: A.RIGHT, keepNext: true, pageBreakBefore: it.no > 1, spacing: { line: C.line1, after: 240 },
                children: [new D.Bookmark({ id: it.bm, children: runs(`Lampiran ${it.no}: ${it.text}`) })],
              }));
            } else if (isBab) {
              h2++; h3 = 0;
              out.push(para(`${babNo}.${h2}\t${it.text}`, { align: A.LEFT, bold: true, before: first ? 0 : C.beforeSub, keepNext: true, heading: D.HeadingLevel.HEADING_2, indent: { left: mm(12), hanging: mm(12) }, tabStops: [{ type: T.LEFT, position: mm(12) }] }));
            } else out.push(para(it.text, { align: A.LEFT, bold: true, before: first ? 0 : C.beforeSub, keepNext: true, heading: D.HeadingLevel.HEADING_2 }));
            break;
          case "h3":
            if (isBab) {
              h3++;
              out.push(para(`${babNo}.${h2}.${h3}\t${it.text}`, { align: A.LEFT, bold: true, before: 240, keepNext: true, heading: D.HeadingLevel.HEADING_3, indent: { left: mm(16), hanging: mm(16) }, tabStops: [{ type: T.LEFT, position: mm(16) }] }));
            } else out.push(para(it.text, { align: A.LEFT, bold: true, before: 240, keepNext: true, heading: D.HeadingLevel.HEADING_3 }));
            break;
          case "cap":
            out.push(caption(`Tabel ${it.no} ${it.text}`, it.bm, { before: 240, after: 120, keepNext: true }));
            break;
          case "fig": {
            const img = (cfg.images || []).find((x) => x.name.toLowerCase() === it.file.toLowerCase());
            if (img) {
              const s = Math.min(1, (C.tw / 15) / img.w, 480 / img.h);
              out.push(new Paragraph({ alignment: A.CENTER, keepNext: true, spacing: { before: 240, after: 120 }, children: [new D.ImageRun({ type: img.type, data: img.data, transformation: { width: Math.round(img.w * s), height: Math.round(img.h * s) } })] }));
            } else warn.push(`Gambar "${it.file}" belum diunggah; hanya keterangannya yang dibuat.`);
            out.push(caption(`Gambar ${it.no} ${it.text}`, it.bm, { after: 240 }));
            break;
          }
          case "table": {
            const n = Math.max(...it.rows.map((r) => r.length));
            const cw = Math.floor(C.tw / n);
            out.push(new D.Table({
              alignment: A.CENTER, width: { size: C.tw, type: D.WidthType.DXA }, columnWidths: Array(n).fill(cw),
              rows: it.rows.map((r, ri) => new D.TableRow({
                tableHeader: ri === 0, cantSplit: true,
                children: Array.from({ length: n }, (_, ci) => new D.TableCell({
                  width: { size: cw, type: D.WidthType.DXA },
                  children: [para(r[ci] || "", { align: ri === 0 ? A.CENTER : A.LEFT, line: C.line1, bold: ri === 0 })],
                })),
              })),
            }));
            out.push(para("", { line: C.line1, after: 120 }));
            break;
          }
          case "quote":
            out.push(para(it.text, { line: C.line1, after: 160, indent: { left: C.indent, right: C.indent } }));
            break;
          case "li":
            out.push(para(`${it.mark}\t${it.text}`, { line, indent: { left: mm(17), hanging: mm(7) } }));
            break;
          default:
            out.push(para(it.text, { line, indent: { firstLine: C.indent } }));
        }
        first = false;
      }
      return out;
    }

    // ----- susun section -----
    const front = groups.filter((g) => g.type === "front");
    const back = groups.filter((g) => g.type === "back");
    const sections = [];
    const hasJudul = !!judul;
    if (!hasJudul) warn.push("Judul kosong: halaman sampul & judul tidak dibuat.");
    const fFront = fmt(cfg.fmtFront, "lowerRoman"), fBody = fmt(cfg.fmtBody, "decimal");

    if (hasJudul) sections.push({ properties: pageProps(), children: coverPage(false) });

    // bagian awal: tiap halaman khusus = satu section supaya nomor bisa disembunyikan tapi tetap dihitung
    let firstFront = true;
    const frontSection = (children, footer) => {
      sections.push({
        properties: pageProps({ pageNumbers: { ...(firstFront ? { start: 1 } : {}), formatType: fFront } }),
        headers: { default: mkHeader(false) }, footers: { default: footer }, children,
      });
      firstFront = false;
    };
    if (hasJudul) frontSection(coverPage(true), mkFooter({ center: false, uns: false })); // halaman judul: dihitung, tidak ditulis
    for (const g of front)
      frontSection(groupBody(g), mkFooter({ center: !HIDE_NO.test(g.title), uns: true }));

    let firstArabic = true;
    for (const g of [...bab, ...back]) {
      const uns = g.title !== "LAMPIRAN";
      sections.push({
        properties: { ...pageProps({ pageNumbers: { ...(firstArabic ? { start: 1 } : {}), formatType: fBody } }), titlePage: true },
        headers: { default: mkHeader(true), first: mkHeader(false) },
        footers: { default: mkFooter({ center: false, uns }), first: mkFooter({ center: true, uns }) },
        children: groupBody(g),
      });
      firstArabic = false;
    }
    if (!sections.length) throw new Error("Belum ada isi. Mulai dengan baris '# PENDAHULUAN'.");

    const tocStyle = (id, bold, left) => ({ id, name: id.replace("TOC", "toc "), basedOn: "Normal", next: "Normal", run: { font: FONT, size: 24, bold }, paragraph: { spacing: { line: C.line1, after: 60 }, indent: { left } } });
    const doc = new D.Document({
      creator: cfg.nama || "Penulis", title: judul || "Skripsi",
      features: { updateFields: true },
      footnotes: fns,
      styles: {
        default: { document: { run: { font: FONT, size: 24, color: "000000" } } },
        paragraphStyles: [
          tocStyle("TOC1", true, 0), tocStyle("TOC2", false, 240), tocStyle("TOC3", false, 480),
          ...[1, 2, 3].map((n) => ({ id: "Heading" + n, name: "heading " + n, basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: n === 1 ? 28 : 24, bold: true, color: "000000" } })),
        ],
      },
      sections,
    });
    return { doc, warn };
  }

  const api = { build, parse, C };
  if (typeof module !== "undefined") module.exports = api;
  else root.Skripsi = api;
})(typeof window !== "undefined" ? window : globalThis);
