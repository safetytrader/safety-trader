// @ts-nocheck
/* eslint-disable */
// PDF del verbale DL, disegnato dalla stessa struttura dell'anteprima.
import { COL, GR, it } from "./motore";
import { info, ridotta } from "./foto";

const BL = "#10234a",
  GRI = "#4c5a73",
  LN = "#cfd8e6",
  CH = "#eef3fb",
  AR = "#ff9f1c";
const nudo = (a = 0, b = 0) => ({
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => a,
  paddingRight: () => a,
  paddingTop: () => b,
  paddingBottom: () => b,
});
const righe = {
  ...nudo(0, 5),
  paddingRight: (i, n) => (i < n.table.widths.length - 1 ? 12 : 0),
  hLineWidth: (i) => (i == 0 ? 0 : i == 1 ? 1 : 0.5),
  hLineColor: (i) => (i == 1 ? BL : LN),
};
const eti = (t, c) => ({ layout: nudo(6, 2), table: { widths: ["auto"], body: [[{ text: t, bold: true, fontSize: 8.5, color: "#fff", fillColor: c, noWrap: true }]] } });
const campo = ([l, x]) => ({ stack: [{ text: l, color: GRI, fontSize: 8 }, { text: x, bold: x.length <= 60 }], margin: [0, 3, 8, 3] });
function griglia(r) {
  const c = r.filter((x) => x[1].length <= 60),
    b = [];
  for (let i = 0; i < c.length; i += 3) b.push({ columns: [0, 1, 2].map((k) => (c[i + k] ? { width: "*", ...campo(c[i + k]) } : { width: "*", text: "" })), columnGap: 8 });
  return { stack: [...b, ...r.filter((x) => x[1].length > 60).map(campo)] };
}
const cella = (c, i) => {
  const [a, ...b] = c.split("\n");
  return { stack: [{ text: a, bold: !i }, ...b.map((x) => ({ text: x, color: GRI, fontSize: 8.5 }))] };
};

export async function pdfDl(D, { bozza, firme, foto }) {
  const [M_, F_] = await Promise.all([import("pdfmake/build/pdfmake"), import("@/lib/sopralluoghi/font")]),
    pdfMake = M_.default || M_;
  const h = D.hd || {};
  const images = {},
    tutte = [];
  // numera le foto nell'ordine in cui compaiono e le prepara per l'allegato
  const ref = (p) => {
    const n = (p || []).map((f) => (tutte.push(f), tutte.length));
    return n.length ? { text: (n.length > 1 ? "Foto " : "Foto ") + n.join(", ") + " in allegato", color: GRI, fontSize: 8.5, margin: [0, 2, 0, 0] } : null;
  };
  const DIS = {
    dati: (s) => [griglia(s.r)],
    tab: (s) => [
      {
        layout: righe,
        table: {
          headerRows: 1,
          widths: s.th.length == 2 ? ["*", 190] : s.th[1] == "Previsto" ? ["*", 70, 70] : ["*", 130, 170],
          body: [s.th.map((h) => ({ text: h, bold: true, color: BL, fontSize: 8.5 })), ...s.r.map((r) => r.map(cella))],
        },
      },
    ],
    lav: (s) =>
      s.r.flatMap((a) => [
        { text: a.t, bold: true, color: BL, fontSize: 11, margin: [0, 6, 0, 1] },
        ...(a.s ? [{ text: a.s }] : []),
        ...(a.cap ? [{ text: [{ text: "Altre verifiche del DL: ", bold: true }, a.cap], margin: [0, 3, 0, 0] }] : []),
        ...(a.pos.length
          ? [
              ...(a.lab === "" ? [] : [{ text: "Controlli positivi", bold: true, margin: [0, 5, 0, 2] }]),
              {
                fontSize: 8.5,
                ul: a.pos.map((p) => ({
                  stack: [{ text: p.q + (p.mis ? " (" + p.mis + ")" : "") }, ...(p.nota ? [{ text: p.nota, color: GRI }] : []), ref(p.ph)].filter(Boolean),
                })),
              },
            ]
          : []),
      ]),
    ril: (s) =>
      s.r.map((x) =>
        x
          ? {
              unbreakable: true,
              margin: [0, 3, 0, 8],
              layout: { ...nudo(8, 6), hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => LN, vLineColor: () => LN },
              table: {
                widths: [18, "*"],
                body: [
                  [
                    { text: String(x.n), color: "#fff", fillColor: COL[x.g], bold: true, fontSize: 14, alignment: "center" },
                    {
                      stack: [
                        eti(GR[x.g], COL[x.g]),
                        { text: x.t, bold: true, fontSize: 10.5, margin: [0, 3, 0, 2] },
                        ...(x.mis ? [{ text: [{ text: "Misura: ", bold: true }, x.mis] }] : []),
                        ...(x.nota ? [{ text: x.nota }] : []),
                        ...(x.fare ? [{ text: [{ text: "Da fare: ", bold: true }, x.fare], margin: [0, 2, 0, 2] }] : []),
                        griglia(x.dati),
                        ref(x.ph),
                      ].filter(Boolean),
                    },
                  ],
                ],
              },
            }
          : { text: "Nessun rilievo." },
      ),
    testo: (s) =>
      s.r.map((x) => ({
        stack: [{ text: [...(x.b ? [{ text: x.b + ": ", bold: true }] : []), x.t] }, ...(x.s ? [{ text: x.s, color: GRI, fontSize: 8.5 }] : []), ref(x.ph)].filter(Boolean),
        margin: [0, 2, 0, 3],
      })),
  };
  const tit = (n, t) => ({
    margin: [0, 14, 0, 5],
    columns: [
      { width: 20, layout: nudo(0, 2), table: { widths: [18], body: [[{ text: n, color: "#fff", fillColor: BL, bold: true, alignment: "center" }]] } },
      { width: "*", text: t, bold: true, fontSize: 13, color: BL, margin: [4, 0, 0, 0] },
    ],
  });
  const corpo = D.sez.flatMap((s, i) => {
    const c = DIS[s.t](s);
    // il titolo resta attaccato al primo blocco; le tabelle lunghe possono dividersi
    const k = s.t == "lav" ? (s.r[0].s ? 2 : 1) : 1;
    if (s.t == "tab" && s.r.length > 12) return [tit(String(i + 1), s.h), ...c];
    return [{ unbreakable: true, stack: [tit(String(i + 1), s.h), ...c.slice(0, k)] }, ...c.slice(k)];
  });
  for (const [i, f] of tutte.entries()) {
    const x = await ridotta(await foto(f.id).catch(() => null)).catch(() => null);
    if (x) images["f" + i] = x;
  }
  const coppie = (a) => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push({ unbreakable: true, columnGap: 14, margin: [0, 4, 0, 8], columns: [a[i], a[i + 1] || { width: "*", text: "" }] });
    return o;
  };
  const firma = (f) => {
    const x = firme[f.k];
    return {
      width: "*",
      stack: [
        x
          ? {
              svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300">${x.s.map((p) => `<path d="M${p.map((q) => q.join(" ")).join("L")}" fill="none" stroke="${BL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</svg>`,
              width: 130,
              height: 65,
            }
          : { text: "", margin: [0, 65, 0, 0] },
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 230, y2: 0, lineWidth: 0.7, lineColor: GRI }] },
        { text: f.n || " ", bold: true, margin: [0, 3, 0, 0] },
        { text: f.r + (x ? `\nFirmato il ${it(x.d)} alle ${x.h}` : "\nFirma non apposta"), color: GRI, fontSize: 8.5 },
      ],
    };
  };
  const def = {
    pageSize: "A4",
    pageMargins: [40, 40, 40, 46],
    info: { title: `${D.tit} N° ${D.n}` },
    defaultStyle: { font: "Plex", fontSize: 9.5, lineHeight: 1.18, color: "#101a2e" },
    images,
    ...(bozza ? { watermark: { text: "BOZZA", color: "#8a97ad", opacity: 0.16, bold: true } } : {}),
    footer: (p, t) => ({
      margin: [40, 14, 40, 0],
      fontSize: 8,
      color: GRI,
      columns: [{ text: `Verbale DL N° ${D.n} del ${it(D.d)}, ${D.cant}` }, { width: 60, text: `${p} di ${t}`, alignment: "right" }],
    }),
    content: [
      ...(h.logo || h.n || h.l
        ? [
            {
              columnGap: 14,
              margin: [0, 0, 0, 12],
              columns: [
                ...(h.logo ? [{ width: 150, image: h.logo, fit: [150, 56] }] : []),
                {
                  width: "*",
                  alignment: h.logo ? "right" : "left",
                  stack: [{ text: h.n || "", bold: true, fontSize: 12, color: BL }, ...(h.l || []).map((r) => ({ text: r, color: GRI, fontSize: 8 }))],
                },
              ],
            },
          ]
        : []),
      {
        layout: nudo(16, 14),
        table: {
          widths: ["*", 90],
          body: [
            [
              { fillColor: BL, stack: [{ text: D.tit, bold: true, fontSize: 17, color: "#fff" }, { text: `${D.cant}, ${it(D.d)}`, color: "#c4d3ef", margin: [0, 4, 0, 0] }, ...(D.com ? [{ text: `${D.comL}: ${D.com}`, color: "#c4d3ef" }] : [])] },
              { fillColor: BL, text: "N° " + D.n, bold: true, fontSize: 24, color: "#fff", alignment: "right" },
            ],
          ],
        },
      },
      { canvas: [{ type: "rect", x: 0, y: 0, w: 515, h: 3, color: AR }], margin: [0, 0, 0, 10] },
      {
        columnGap: 8,
        columns: D.sint.map(([n, t, al]) => ({
          width: "*",
          layout: nudo(10, 6),
          table: {
            widths: ["*"],
            body: [[{ fillColor: al ? COL[3] : CH, stack: [{ text: String(n), bold: true, fontSize: 17, lineHeight: 1, color: al ? "#fff" : BL }, { text: t, fontSize: 8.5, color: al ? "#fff" : GRI }] }]],
          },
        })),
      },
      ...corpo,
      { unbreakable: true, stack: [tit(String(D.sez.length + 1), "Firme"), ...coppie(D.fir.map(firma))] },
      ...(tutte.length
        ? [
            ...(([a, ...z]) => [{ unbreakable: true, stack: [tit("A", "Allegato fotografico"), a] }, ...z])(coppie(
              tutte.map((f, i) => ({
                width: "*",
                stack: [
                  images["f" + i] ? { image: "f" + i, fit: [248, 230] } : { text: "Foto non disponibile", color: GRI },
                  { text: [{ text: `Foto ${i + 1}. `, bold: true }, info(f).join(". ")], fontSize: 8.5, margin: [0, 3, 0, 0] },
                ],
              })),
            )),
          ]
        : []),
    ],
  };
  const nome = `Verbale_DL_${String(D.n).padStart(2, "0")}_${D.d}_${D.cant
    .replace(/[^\p{L}\p{N} _-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()}${bozza ? "_bozza" : ""}.pdf`;
  const car = { Plex: { normal: "PlexR.ttf", bold: "PlexB.ttf", italics: "PlexR.ttf", bolditalics: "PlexB.ttf" } };
  const blob = await new Promise((ok, no) => {
    const t = setTimeout(() => no(Error("tempo")), 60000);
    try {
      pdfMake.createPdf(def, null, car, F_.FONT_VERBALE).getBlob((b) => {
        clearTimeout(t);
        ok(b);
      });
    } catch (e) {
      clearTimeout(t);
      no(e);
    }
  });
  return { nome, blob };
}
