// Teks bertanda -> dokumen DOCX sesuai Pedoman Penulisan Skripsi S1 Sosiologi FISIP Unsri 2023 (Bab III & V).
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
  };
  C.tw = C.w - C.mL - C.mR;

  const FRONT = /^(KATA PENGANTAR|PRAKATA|UCAPAN TERIMA KASIH|ABSTRAK|ABSTRACT|RINGKASAN|DAFTAR ISI|DAFTAR TABEL|DAFTAR GAMBAR|DAFTAR LAMPIRAN|HALAMAN PERSEMBAHAN|PERSEMBAHAN|HALAMAN PERSETUJUAN|HALAMAN PENGESAHAN)$/;
  const BACK = /^(DAFTAR PUSTAKA|DAFTAR REFERENSI|LAMPIRAN)$/;
  const SINGLE = /^(ABSTRAK|ABSTRACT|RINGKASAN)$/; // pedoman: abstrak 1 spasi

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

    const runs = (t, o = {}) =>
      t.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).filter(Boolean).map((s) => {
        let b = o.bold, i = o.italics;
        if (/^\*\*.+\*\*$/.test(s)) { s = s.slice(2, -2); b = true; }
        else if (/^\*.+\*$/.test(s)) { s = s.slice(1, -1); i = true; }
        return new TextRun({ text: s, font: FONT, size: (o.size || 12) * 2, bold: b, italics: i, color: "000000" });
      });
    const para = (text, o = {}) =>
      new Paragraph({
        alignment: o.align || A.JUSTIFIED,
        spacing: { line: o.line || C.line15, before: o.before || 0, after: o.after || 0 },
        indent: o.indent,
        heading: o.heading,
        keepNext: o.keepNext,
        pageBreakBefore: o.pageBreak,
        tabStops: o.tabStops,
        outlineLevel: o.outline,
        children: o.children || runs(text, o),
      });
    const numPara = (children, o = {}) => new Paragraph({ children, ...o });

    const mkHeader = (num) => new D.Header({ children: [numPara(num ? [new TextRun({ children: [D.PageNumber.CURRENT], font: FONT, size: 24 })] : [], { alignment: A.RIGHT })] });
    const mkFooter = ({ center, uns }) =>
      new D.Footer({
        children: [numPara([
          new TextRun({ text: "\t", font: FONT, size: 24 }),
          ...(center ? [new TextRun({ children: [D.PageNumber.CURRENT], font: FONT, size: 24 })] : []),
          new TextRun({ text: "\t" + (uns ? "Universitas Sriwijaya" : ""), font: FONT, size: 24 }),
        ], { tabStops: [{ type: T.CENTER, position: Math.round(C.tw / 2) }, { type: T.RIGHT, position: C.tw }] })],
      });

    const pageProps = (extra) => ({
      page: { size: { width: C.w, height: C.h }, margin: { top: C.mT, right: C.mR, bottom: C.mB, left: C.mL, header: C.hf, footer: C.hf }, ...extra },
    });

    // format nomor halaman: 'lowerRoman' | 'upperRoman' | 'decimal'
    const fmt = (v, d) => ({ lowerRoman: D.NumberFormat.LOWER_ROMAN, upperRoman: D.NumberFormat.UPPER_ROMAN, decimal: D.NumberFormat.DECIMAL })[v || d];

    // ----- sampul & halaman judul -----
    const judul = (cfg.judul || "").trim().toUpperCase();
    const ctr = (t, size, o = {}) =>
      para(t, { align: A.CENTER, line: C.line1, bold: true, size, ...o });
    function coverPage(withStatement) {
      const out = [
        ctr((cfg.jenis || "").toUpperCase(), 16, { after: 480 }),
        ctr(judul, 14, { after: withStatement ? 360 : 700 }),
      ];
      if (withStatement)
        out.push(para(`Diajukan Sebagai Salah Satu Syarat Untuk Memperoleh Gelar S1 Sosiologi (S.Sos) pada Program Studi S1 Sosiologi, ${cfg.fakultas} ${cfg.universitas}`, { align: A.CENTER, line: C.line1, after: 480 }));
      if (cfg.logo)
        out.push(new Paragraph({ alignment: A.CENTER, spacing: { after: 480 }, children: [new D.ImageRun({ type: cfg.logo.type, data: cfg.logo.data, transformation: { width: 151, height: 159 } })] }));
      else warn.push("Logo Unsri belum diunggah; sampul tanpa logo (40 x 42 mm).");
      out.push(ctr((cfg.nama || "").toUpperCase(), 13), ctr(cfg.nim || "", 13, { after: 900 }));
      out.push(ctr((cfg.prodi || "").toUpperCase(), 14), ctr((cfg.fakultas || "").toUpperCase(), 14), ctr((cfg.universitas || "").toUpperCase(), 14), ctr(cfg.tahun || "", 14));
      return out;
    }

    // ----- isi tiap grup -----
    let babNo = 0, lampNo = 0;
    function groupBody(g, pb) {
      const out = [];
      const isBab = g.type === "bab";
      const isLamp = g.title === "LAMPIRAN";
      const single = SINGLE.test(g.title);
      const line = single ? C.line1 : C.line15;
      let h2 = 0, h3 = 0, tbl = 0, first = true;

      if (isBab) {
        babNo++;
        const no = cfg.babRomawi ? roman(babNo) : String(babNo);
        out.push(new Paragraph({
          heading: D.HeadingLevel.HEADING_1, alignment: A.CENTER, keepNext: true, pageBreakBefore: pb,
          spacing: { line: C.line1, after: C.afterBab },
          children: [
            new TextRun({ text: "BAB " + no, font: FONT, size: 28, bold: true, color: "000000" }),
            new TextRun({ text: g.title, font: FONT, size: 28, bold: true, color: "000000", break: 1 }),
          ],
        }));
      } else if (g.title !== "DAFTAR ISI") {
        out.push(new Paragraph({
          heading: D.HeadingLevel.HEADING_1, alignment: A.CENTER, keepNext: true, pageBreakBefore: pb,
          spacing: { line: C.line1, after: C.afterBab },
          children: [new TextRun({ text: g.title, font: FONT, size: 28, bold: true, color: "000000" })],
        }));
      } else {
        out.push(para(g.title, { align: A.CENTER, line: C.line1, bold: true, size: 14, after: C.afterBab, pageBreak: pb }));
        out.push(new D.TableOfContents("Daftar Isi", { hyperlink: true, headingStyleRange: "1-3" }));
        return out;
      }

      if (g.title === "DAFTAR PUSTAKA" || g.title === "DAFTAR REFERENSI") {
        const strip = (s) => s.replace(/[*_]/g, "").toLowerCase();
        const refs = g.items.map((i) => i.raw || i.text).filter(Boolean).sort((a, b) => strip(a).localeCompare(strip(b), "id"));
        for (const r of refs)
          out.push(para(r, { line: C.line1, after: 200, indent: { left: C.indent, hanging: C.indent } }));
        return out;
      }

      for (const it of g.items) {
        switch (it.k) {
          case "h2":
            if (isLamp) {
              lampNo++;
              out.push(para(`Lampiran ${lampNo}: ${it.text}`, { align: A.RIGHT, line: C.line1, after: 240, pageBreak: lampNo > 1, heading: D.HeadingLevel.HEADING_2, keepNext: true }));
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
            tbl++;
            out.push(para(`Tabel ${babNo}.${tbl} ${it.text}`, { align: A.CENTER, line: C.line1, bold: true, before: 240, after: 120, keepNext: true }));
            break;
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
    const bab = groups.filter((g) => g.type === "bab");
    const back = groups.filter((g) => g.type === "back");
    const sections = [];
    const hasJudul = !!judul;
    if (!hasJudul) warn.push("Judul kosong: halaman sampul & judul tidak dibuat.");

    if (hasJudul) sections.push({ properties: pageProps(), children: coverPage(false) });

    if (hasJudul || front.length) {
      const real = hasJudul ? coverPage(true) : [];
      front.forEach((g, i) => real.push(...groupBody(g, hasJudul || i > 0)));
      babNo = 0; lampNo = 0;
      sections.push({
        properties: { ...pageProps({ pageNumbers: { start: 1, formatType: fmt(cfg.fmtFront, 'lowerRoman') } }), titlePage: hasJudul },
        headers: { default: mkHeader(false), first: mkHeader(false) },
        footers: { default: mkFooter({ center: true, uns: true }), first: mkFooter({ center: false, uns: false }) },
        children: real,
      });
    }

    let firstArabic = true;
    for (const g of [...bab, ...back]) {
      const uns = g.title !== "LAMPIRAN";
      sections.push({
        properties: { ...pageProps(firstArabic ? { pageNumbers: { start: 1, formatType: fmt(cfg.fmtBody, 'decimal') } } : {}), titlePage: true },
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
