// @ts-nocheck
/* eslint-disable */
// Verbale di sopralluogo della direzione lavori: schermate, regole, firme.
// Disegna dentro lo ShadowRoot ricevuto. Non conosce Supabase: dati, foto, meteo e firma passano da `ctx` (archivio.ts).
import { apriInvio, collegaInvii, elencoInvii } from "@/lib/invio/finestra";
import { AREE, COM, FONTI, L, NORME } from "./lavorazioni";
import { firmeMancanti, oggi } from "./archivio";
import { adesso, CIELO, exif, info, posizione, riduci, timbra } from "./foto";

export const TELAIO = `<header><div class="w"><h1 id="tit"></h1><p class="mut"><span id="sta"></span> · <span id="salv" role="status"></span></p><div class="tabs" id="tabs"></div></div></header>
<main class="w" id="m"></main>
<dialog id="dlg" aria-label="Finestra"></dialog>
<nav><div class="w"><button class="ind" id="ind">Indietro</button><span id="conta" role="status"></span><button id="ava">Avanti</button></div></nav>`;
export const STILE_DL = `.seg{grid-template-columns:1.25fr 1.25fr 1fr .7fr}@media (max-width:360px){.seg button{font-size:13px}}.barra{height:10px;background:var(--soft);border-radius:5px;overflow:hidden;margin-top:6px}.barra i{display:block;height:100%;background:var(--blu)}.barra+.barra i{background:#ff9f1c}.fg .fgn{font-size:34px}.fg ul{margin:6px 0 0;padding-left:18px}.fg li{margin-top:3px}`;

export const COL = ["", "#4c5a73", "#b34700", "#c3221b"];
export const GR = ["", "Osservazione", "Non conformità", "Non conformità grave"];
const TERM = [0, 14, 7, 1],
  FASI = { P: "Prima", D: "Durante", F: "Dopo" },
  RED = { dl: "Direttore dei lavori", op: "Direttore operativo", isp: "Ispettore di cantiere" };
export const it = (s) => (s ? s.split("-").reverse().join("/") : "da fissare");
const E = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const pl = (n, a, b) => n + " " + (n == 1 ? a : b);
const gg = (n, b) => {
  const d = new Date((b || oggi()) + "T12:00");
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
const TIPO = (r) =>
  /^regola d/.test(r)
    ? "Regola d’arte"
    : /D\.P\.R|D\.Lgs|D\.M\.|D\.P\.C|R\.D\.|NTC|cod\. civ|codice civ|codice della|T\.U\.|[Ll]egge \d|[Rr]eg\. (UE|CE)|regolament|All\. II|artt?\. \d/i.test(r)
      ? "Legge"
      : /UNI|CEI|ISO/.test(r)
        ? "Norma tecnica"
        : "Linea guida";
const senza = (q) => q.replace(/\?$/, "");

/** Schede di controllo della lavorazione. Con `tutte` ignora quelle tolte a mano. */
export function schede(a, tutte) {
  const t = (a.t || "")
      .toLowerCase()
      .replace(/^[^a-zà-ù]+/, "")
      .replace(/^[a-z]{3} - /, ""),
    u = /rifac|ricostr|sostituz|nuov/.test(t) ? t.replace(/demoli\S*|rimozion\S*/g, "") : t;
  return L.filter((l) => {
    const w = l.id == "de" ? t : u;
    return (tutte || (a.on?.[l.id] === false && a.tt !== a.t) ? undefined : a.on?.[l.id]) ?? (l.sem?.test(w) || (l.k.test(w) && !(l.not && l.not.test(w))));
  });
}
/** Domande della lavorazione nelle fasi scelte. */
export function domande(a) {
  const v = new Set(),
    s = schede(a);
  return [
    ...COM.map((q, j) => ({ id: "x" + j, g: "Sempre", q })),
    ...s.flatMap((l) =>
      [...a.f].flatMap((f) => {
        let t = "",
          j = 0,
          sc = 0;
        const g3 = l[f].some((q) => q[2] === 3);
        return l[f].flatMap((q) =>
          typeof q == "string"
            ? ((t = q), l.id != "pf" && j++, [])
            : [{ id: l.id + "-" + f + (q[8] || j++), g: l.n + ", " + FASI[f].toLowerCase() + ": " + t, q, ch: !g3 && q[2] == 2 && sc++ < 2 }],
        );
      }),
    ),
  ]
    .filter((x) => !v.has(x.q[0]) && v.add(x.q[0]))
    .filter((x) => !a.rap || !s.length || x.q[2] == 3 || x.ch || a.a[x.id]);
}

export function avviaMotoreDl(root, ctx) {
  const $ = (i) => root.getElementById(i),
    v = ctx.v,
    cn = ctx.cantiere;
  const S = (v.dati = {
    ...{ reg: "pub", opera: "", com: "", ref: "", imp: "", sub: "", dl: "", cse: "", cseDl: false, chi: "dl", red: "", oi: "", of: "", met: "" },
    ...{ pres: [], lav: [], mat: [], av: [], man: [], prec: [], ult: false, sosp: "", peri: "", ris: "", note: "" },
    ...v.dati,
  });
  if (v.stato == "bozza" && !S.oi && v.d == oggi()) S.oi = adesso().slice(11);
  let st = ctx.studio || {};
  // firmato senza intestazione: si usa quella dell'account. Il testo firmato non cambia
  const testo_ = () => (v.doc ? { ...v.doc, hd: Object.keys(v.doc.hd || {}).length ? v.doc.hd : st } : documento());
  let tab = 0,
    ape = S.lav.length ? 0 : -1,
    msg = "";
  const pub = () => S.reg == "pub",
    boz = () => v.stato == "bozza";
  const rif = (r) => (typeof r == "string" ? r.split("//")[pub() || !r.includes("//") ? 0 : 1] : r[S.reg]);
  const DEC = () => [
    ["nota", "Solo nota a verbale"],
    ["disp", "Disposizione con termine"],
    ["ods", pub() ? "Ordine di servizio" : "Contestazione scritta"],
    ["rif", "Da rifare o rifiutare"],
  ];
  const nomeL = (a) => (a.t || "Lavorazione") + (a.z ? ", " + a.z : "");

  // ---- rilievi: risposte negative, materiali rifiutati, aggiunte a mano
  function rilievi() {
    const o = [];
    S.lav.forEach((a, k) =>
      domande(a).forEach((x) => {
        if (a.a[x.id] == "n") {
          const r = (a.r[x.id] ??= {});
          o.push({ b: `lav.${k}.r.${x.id}`, o: r, t: nomeL(a) + ": " + senza(x.q[0]), neg: 1, g: x.q[2], p: x.q[3], rf: rif(x.q[4]), x: x.q[5], i: a.i || S.imp, ph: r.ph });
        }
      }),
    );
    S.mat.forEach((m, k) => {
      if (m.e == "n")
        o.push({
          b: `mat.${k}.o`,
          o: (m.o ??= {}),
          t: "Materiale rifiutato: " + (m.n || "senza nome") + (m.ddt ? " (" + m.ddt + ")" : "") + (m.w ? ". " + m.w : ""),
          g: 2,
          p: "Rimuovere il materiale dal cantiere e sostituirlo con quello approvato.",
          rf: pub() ? "All. II.14, art. 4" : "NTC 2018, § 11.1 se strutturale; contratto",
          x: "mat",
          m,
          i: S.imp,
          ph: m.ph,
        });
    });
    S.man.forEach((m, k) => o.push({ b: `man.${k}`, o: m, t: m.t || "Rilievo da descrivere", g: +m.g || 1, p: m.p || "", rf: "", i: S.imp, man: k, ph: m.ph }));
    return o.map((x) => {
      const g = x.man == null ? +(x.o.g || x.g) : x.g;
      return { ...x, g, p: x.o.p ?? x.p, s: x.o.s || gg(TERM[g], v.d), dec: x.o.dec || (x.x == "mat" ? "rif" : g == 1 ? "nota" : "disp") };
    });
  }
  // ---- atti che la visita rende necessari
  function atti(N = rilievi()) {
    const o = [],
      p = pub(),
      R = p ? "RUP" : "committente",
      ad = (t, r) => o.some((x) => x[0] == t) || o.push([t, r]),
      ha = (f) => S.lav.some((a) => schede(a).some((l) => f(l, a)));
    if (p) ad("Annotare la visita sul giornale dei lavori, che resta un documento separato.", "All. II.14, art. 12");
    if (ha((l, a) => l.id == "ca" && a.f.includes("D"))) ad("Redigere il verbale di prelievo dei provini di calcestruzzo.", "NTC 2018, § 11.2.5.3");
    if (ha((l) => l.str)) ad("Vistare il giornale dei lavori delle strutture.", "art. 66 D.P.R. 380/2001");
    if (ha((l, a) => l.id == "le" && a.f.includes("P"))) ad("Documentare il controllo a campione degli elementi in legno (almeno il 5%).", "NTC 2018, § 11.7.10.2");
    N.forEach((x) => {
      if (x.x == "sub")
        ad(
          p ? "Segnalare al RUP l’impresa non autorizzata." : "Avvisare il committente: manca la sua autorizzazione al subappalto.",
          p ? "All. II.14, art. 1, c. 2, lett. m" : "art. 1656 c.c.",
        );
      if (x.x == "var")
        ad(
          p
            ? "Proporre la modifica al RUP: non si esegue prima dell’approvazione. Il DL può disporre solo modifiche di dettaglio che non cambiano l’importo, avvisando prima il RUP."
            : "Chiedere l’autorizzazione scritta del committente alla variazione.",
          p ? "art. 120 D.Lgs. 36/2023; All. II.14, art. 5" : "art. 1659 c.c.",
        );
      if (x.x == "tit")
        ad(
          "Contestare la violazione agli altri responsabili e comunicarla insieme, con motivazione, al dirigente comunale. Se la difformità è totale o essenziale il DL deve anche rinunciare all’incarico.",
          "art. 29, c. 2, D.P.R. 380/2001",
        );
      if (x.x == "mat")
        p
          ? ad(
              x.m.pos
                ? "Trascrivere il rifiuto del materiale già posato entro il " + it(gg(15, x.m.ds || v.d)) + " (15 giorni dalla scoperta)."
                : "Trascrivere il rifiuto del materiale sul giornale dei lavori o nel primo atto contabile utile.",
              "All. II.14, art. 4",
            )
          : ad("Comunicare per iscritto il rifiuto del materiale a impresa e committente.", "contratto");
      if (x.dec == "ods")
        ad(
          p ? "Emettere l’ordine di servizio, con motivazione, e comunicarlo al RUP." : "Inviare la contestazione scritta all’impresa e una copia al committente.",
          p ? "All. II.14, art. 1, c. 2, lett. e" : "art. 1662 c.c. e contratto",
        );
    });
    S.av.forEach((a) => a.p - a.r >= 10 && ad("Segnalare il ritardo su «" + (a.n || "attività") + "» a impresa e " + R + ".", "programma dei lavori"));
    if (S.sosp)
      ad(
        p
          ? "Redigere il verbale di sospensione, se possibile con l’esecutore: ragioni, stato dei lavori, personale e mezzi."
          : "Proporre la sospensione al committente e verbalizzarla secondo il contratto.",
        p ? "art. 121 D.Lgs. 36/2023; All. II.14, art. 8" : "contratto",
      );
    if (S.peri) ad(S.cseDl ? "Trattare il pericolo nel verbale del CSE." : "Segnalare subito il pericolo al CSE e al " + R + ".", "ruolo del CSE: D.Lgs. 81/2008, art. 92");
    if (S.ris) ad(p ? "Gestire le riserve nei documenti contabili." : "Riferire la contestazione al committente.", p ? "All. II.14, art. 1, c. 2, lett. v" : "contratto");
    if (S.ult) ad("Depositare la relazione a strutture ultimate entro il " + it(gg(60, v.d)) + ".", "art. 65 D.P.R. 380/2001");
    return o;
  }
  const manca = () => {
    const o = [];
    S.com || o.push(pub() ? "Stazione appaltante (scheda Dati)" : "Committente (scheda Dati)");
    S.dl || o.push("Direttore dei lavori (scheda Dati)");
    S.chi != "dl" && !S.red && o.push("Nome di chi compila");
    S.imp || o.push("Appaltatore (scheda Dati)");
    S.lav.length || S.mat.length || o.push("Almeno una lavorazione o un materiale");
    S.lav.forEach((a) => {
      const n = domande(a).filter((x) => !a.a[x.id]).length;
      a.t.trim() || o.push("Nome della lavorazione");
      a.f ? n && o.push(`${a.t || "Lavorazione"}: ${pl(n, "domanda senza risposta", "domande senza risposta")}`) : o.push((a.t || "Lavorazione") + ": scegli la fase");
    });
    S.mat.forEach((m) => {
      m.n || o.push("Nome del materiale");
      m.e == "n" && !m.w && o.push((m.n || "Materiale") + ": motivo del rifiuto");
    });
    S.man.forEach((m) => m.t?.trim() || o.push("Testo del rilievo aggiunto a mano"));
    const nd = S.prec.filter((p) => !p.e).length;
    nd && o.push("Decidi " + pl(nd, "punto rimasto aperto", "punti rimasti aperti") + " dal verbale precedente (scheda Decisioni)");
    S.prec.forEach((p) => p.e == "a" && p.tipo == "r" && (p.s2 || p.s) < v.d && o.push("Nuova scadenza: " + p.t));
    return [...new Set(o)];
  };

  // ---- il documento: struttura semplice che disegna anteprima e PDF. Alla prima firma si congela sul server.
  function documento() {
    const N = rilievi(),
      A = atti(N),
      sez = [],
      sz = (h, x) => x.r.length && sez.push({ h, ...x }),
      dn = (k) => DEC().find((d) => d[0] == k)[1],
      d2 = (...r) => r.filter((x) => x[1]).map(([a, b]) => [a, String(b)]);
    sz("Dati della visita", {
      t: "dati",
      r: d2(
        ["Opera", S.opera],
        ["Indirizzo", cn.indirizzo],
        ["Orario", S.oi + (S.of ? " - " + S.of : "")],
        ["Meteo", S.met],
        [pub() ? "RUP" : "Referente", S.ref],
        ["Appaltatore", S.imp],
        ["Subappaltatori autorizzati", S.sub],
        ["Direttore dei lavori", S.dl],
        [RED[S.chi], S.chi != "dl" && S.red],
        ["CSE", S.cseDl ? S.dl + " (anche DL)" : S.cse],
        ["Presenti per l’impresa", S.pres.join("; ") || "Nessuno: il verbale è trasmesso all’appaltatore"],
      ),
    });
    sz("Punti dal verbale precedente", {
      t: "tab",
      th: ["Punto", "Esito"],
      r: S.prec.map((p) => [
        p.t + (p.l ? ` (${pl(p.l.length, "controllo", "controlli")})` : "") + `\nVerbale N° ${p.n}`,
        (p.e == "s" ? (p.tipo == "v" ? "Verificato" : "Risolto") : p.e == "a" ? "Ancora aperto" + (p.tipo == "r" ? ", entro il " + it(p.s2 || p.s) : "") : "Da decidere") +
          (p.nota ? "\n" + p.nota : ""),
      ]),
    });
    sz("Lavorazioni controllate", {
      t: "lav",
      r: S.lav.map((a) => {
        const D = domande(a),
          c = (z) => D.filter((x) => a.a[x.id] == z).length;
        return {
          t: nomeL(a),
          s:
            `${a.i || S.imp || "Impresa non indicata"}, fase: ${[...a.f].map((f) => FASI[f].toLowerCase()).join(", ") || "da scegliere"}. Controlli positivi ${c("s")}, negativi ${c("n")}, da vedere ${c("v")}, non pertinenti ${c("x")}.` +
            (a.rap ? " Controllo limitato ai punti principali." : ""),
          cap: a.cap || "",
          pos: D.filter((x) => a.a[x.id] == "s").map((x) => ({ q: senza(x.q[0]), mis: a.r[x.id]?.mis || "", nota: a.r[x.id]?.nota || "", ph: a.r[x.id]?.ph || [] })),
        };
      }),
    });
    sz("Materiali", {
      t: "tab",
      th: ["Materiale", "Documento", "Esito"],
      r: S.mat.map((m) => [
        m.n + (m.f ? "\n" + m.f : ""),
        m.ddt || "non indicato",
        m.e == "s" ? "Accettato" : m.e == "n" ? "Rifiutato\n" + (m.w || "") : "Da decidere: non posare",
      ]),
    });
    sz("Avanzamento", { t: "tab", th: ["Attività", "Previsto", "Reale"], r: S.av.map((a) => [a.n || "Attività", +a.p + "%", +a.r + "%"]) });
    sz("Rilievi e decisioni", {
      t: "ril",
      r: N.length
        ? N.map((x, i) => ({
            n: i + 1,
            t: x.t + (x.neg ? ": non conforme" : ""),
            g: x.g,
            mis: x.o.mis || "",
            nota: x.o.nota || "",
            fare: x.dec != "nota" ? x.p : "",
            dati: d2(["Decisione del DL", dn(x.dec)], ["Entro", x.dec != "nota" && it(x.s)], ["Impresa", x.i], ["Riferimento", x.rf]),
            ph: x.ph || [],
          }))
        : [null],
    });
    const ve = S.lav.map((a) => ({ a, q: domande(a).filter((x) => a.a[x.id] == "v") })).filter((x) => x.q.length);
    sz("Da vedere alla prossima visita", {
      t: "lav",
      r: ve.map(({ a, q }) => ({ t: nomeL(a), s: "", cap: "", lab: "", pos: q.map((x) => ({ q: x.q[0], mis: "", nota: a.r[x.id]?.nota || "", ph: a.r[x.id]?.ph || [] })) })),
    });
    sz("Annotazioni", {
      t: "testo",
      r: [
        S.ult && { b: "Strutture", t: "Le strutture risultano ultimate." },
        S.sosp && { b: "Motivo di sospensione", t: S.sosp },
        S.peri && { b: "Pericoli segnalati al CSE", t: S.peri },
        S.ris && { b: (pub() ? "Riserve o contestazioni" : "Contestazioni") + " dell’impresa (non accettate con questo verbale)", t: S.ris },
        S.note && { b: "Note", t: S.note },
      ].filter(Boolean),
    });
    sz("Atti da fare", { t: "testo", r: A.map((a) => ({ t: a[0], s: a[1] })) });
    sz("Valore del verbale", {
      t: "testo",
      r: [
        {
          t:
            (pub()
              ? "Verbale redatto nell’ambito del controllo tecnico, contabile e amministrativo del direttore dei lavori (art. 114 D.Lgs. 36/2023 e Allegato II.14)."
              : "Verbale redatto nell’ambito dell’incarico di direzione lavori, secondo il contratto e il codice civile.") +
            " Non sostituisce il giornale dei lavori, la contabilità, i verbali di prelievo, sospensione e ripresa. Non approva varianti né nuovi prezzi. La sicurezza è trattata nel verbale del CSE. L’impresa firma per presa visione: la firma non vale come accettazione dell’opera.",
        },
      ],
    });
    // punti che passano al verbale successivo
    const ap = [
      ...S.prec.filter((p) => p.e == "a").map(({ e, nota, s2, ...p }) => ({ ...p, s: s2 || p.s })),
      ...N.filter((x) => x.dec != "nota").map((x) => ({ tipo: "r", t: x.t + (x.neg ? ": non conforme" : ""), p: x.p, s: x.s, g: x.g, i: x.i, n: v.n })),
      ...ve.map(({ a, q }) => ({ tipo: "v", t: nomeL(a) + ": controlli da vedere", l: q.map((x) => x.q[0]), n: v.n })),
    ];
    return {
      tit: "Verbale di sopralluogo della direzione lavori",
      n: v.n,
      d: v.d,
      hd: st,
      com: S.com,
      comL: pub() ? "Stazione appaltante" : "Committente",
      cant: cn.nome,
      ril: N.length,
      sint: [
        [S.lav.length, "lavorazioni"],
        [N.length, "rilievi", N.some((x) => x.g == 3)],
        [S.mat.filter((m) => m.e == "s").length + "/" + S.mat.length, "materiali accettati"],
        [A.length, "atti da fare"],
      ],
      sez,
      ap,
      fir: [
        ...(S.chi != "dl" ? [{ k: "red", n: S.red, r: RED[S.chi] + ", per i rilievi" }] : []),
        { k: "dl", n: S.dl, r: "Direttore dei lavori" },
        ...(S.pres.length ? [{ k: "imp", n: S.pres[0], r: "Per l’impresa, per presa visione", op: true }] : []),
      ],
    };
  }

  // ---- foto
  const URLF = new Map();
  async function idrata() {
    for (const i of root.querySelectorAll("img[data-ph]:not([src])")) {
      const k = i.dataset.ph;
      if (!URLF.has(k))
        try {
          const b = await ctx.foto.leggi(k);
          if (b) URLF.set(k, URL.createObjectURL(b));
        } catch {}
      if (URLF.has(k)) i.src = URLF.get(k);
      else i.alt = "Foto non disponibile su questo dispositivo";
    }
  }
  const via = (a) =>
    (a || []).forEach((f) => {
      const u = URLF.get(f.id);
      if (u) URL.revokeObjectURL(u);
      URLF.delete(f.id);
      void ctx.foto.elimina(f.id);
    });
  const viaLav = (a) => Object.values(a.r || {}).forEach((r) => via(r.ph));
  const mini = (f, p) =>
    `<figure><button class="ap" data-of="${E(f.id)}" ${p ? `data-p="${E(p)}"` : ""} aria-label="Apri la foto"><img data-ph="${E(f.id)}" ${URLF.has(f.id) ? `src="${URLF.get(f.id)}"` : ""} alt="Foto"></button><figcaption>${info(f).map(E).join("<br>")}</figcaption></figure>`;
  const foto = (p) =>
    `<div class="fo">${(leggi(p + ".ph") || []).map((f) => mini(f, p)).join("")}</div><div class="fo"><label class="agg"><span style="margin:0">Scatta foto</span><input type="file" accept="image/*" capture="environment" data-af="${p}" data-modo="s"></label><label class="agg"><span style="margin:0">Aggiungi foto</span><input type="file" accept="image/*" multiple data-af="${p}" data-modo="g"></label></div>`;
  function apriF(id, p) {
    const d = $("dlg"),
      a = p ? leggi(p + ".ph") : null,
      f = a?.find((x) => x.id == id);
    d.innerHTML = `<img data-ph="${E(id)}" alt="Foto">${f ? `<p class="mut" style="margin-top:10px">${info(f).map(E).join("<br>")}</p>` : ""}<div class="act"><button class="b pieno" id="dok">Chiudi</button>${f ? '<button class="b" id="del">Elimina foto</button>' : ""}</div>`;
    $("dok").onclick = () => d.close();
    if (f)
      $("del").onclick = () => {
        via(a.splice(a.indexOf(f), 1));
        d.close();
        mostra();
      };
    d.showModal();
    idrata();
  }
  async function prendi(p, files, modo) {
    if (!files.length) return;
    let no = "";
    const pos = modo == "s" ? posizione() : null;
    $("conta").textContent = modo == "s" ? "Salvo la foto e cerco la posizione…" : "Salvo le foto…";
    const dove = leggi(p) || (metti(p, {}), leggi(p));
    dove.ph ??= [];
    for (const x of files)
      try {
        const e = await exif(x),
          b = await riduci(x),
          id = ctx.foto.nuovo(),
          f = { id, ag: adesso(), o: modo };
        if (modo == "s") {
          f.q = f.ag;
          Object.assign(f, (await pos) || (e.la != null ? { la: e.la, lo: e.lo } : {}));
        } else Object.assign(f, e);
        const t = await timbra(b, [...info(f), cn.nome]);
        URLF.set(id, URL.createObjectURL(t));
        await ctx.foto.scrivi(id, t);
        dove.ph.push(f);
      } catch {
        no = "Una foto non si è aperta: prova con un’altra.";
      }
    mostra();
    if (no) avviso(no);
  }
  function avviso(t) {
    const d = $("dlg");
    d.innerHTML = `<p role="alert">${E(t)}</p><div class="act"><button class="b pieno" id="dok">Chiudi</button></div>`;
    $("dok").onclick = () => d.close();
    d.showModal();
  }
  // domanda di conferma con un'azione che può fallire
  function chiedi(titolo, testo, ok, fai) {
    const d = $("dlg");
    d.innerHTML = `<h3 style="margin:0">${titolo}</h3>${testo}<p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="dok">${ok}</button><button class="b" id="dno">Annulla</button></div>`;
    $("dno").onclick = () => d.close();
    $("dok").onclick = async () => {
      $("dok").disabled = $("dno").disabled = true;
      $("perr").textContent = "";
      d.oncancel = (e) => e.preventDefault();
      try {
        const e = await fai();
        if (e) throw new Error(e);
        d.oncancel = null;
        d.close();
      } catch (e) {
        d.oncancel = null;
        $("perr").textContent = e.message;
        $("dok").disabled = $("dno").disabled = false;
      }
    };
    d.showModal();
  }
  let meteoFatto = false;
  async function meteo() {
    if (meteoFatto || !boz() || v.d != oggi() || S.met) return;
    meteoFatto = true;
    try {
      const g = await posizione(),
        x = g && (await ctx.meteo(g.la, g.lo)),
        s = x && CIELO(x.simbolo || "");
      if (!s || !isFinite(x.temperatura) || S.met || !boz()) return;
      S.met = `${s}, ${Math.round(x.temperatura) || 0} °C (MET Norway)`;
      if ($("met")) $("met").value = S.met;
      ctx.salva();
    } catch {}
  }

  // ---- pezzi di schermata
  const leggi = (b) => (b == "d" ? v.d : b.split(".").reduce((o, x) => o?.[x], S));
  const metti = (b, x) => {
    if (b == "d") return void (x && (v.d = x));
    const p = b.split("."),
      u = p.pop();
    p.reduce((o, y) => (o[y] ??= {}), S)[u] = x;
  };
  const inp = (b, l, x = "") => `<label>${l}<input id="${b}" data-b="${b}" value="${E(leggi(b))}" ${x}></label>`,
    area = (b, l, t) => `<label>${l}<textarea id="${b}" data-b="${b}" rows="2">${E(t ?? leggi(b))}</textarea></label>`,
    chk = (b, l) => `<label class="chk"><input type="checkbox" id="${b}" data-b="${b}" ${leggi(b) ? "checked" : ""}><span>${l}</span></label>`,
    sel = (b, l, o, x) =>
      `<label>${l}<select id="${b}" data-b="${b}">${o.map(([k, t]) => `<option value="${E(k)}" ${String(x ?? leggi(b) ?? "") == k ? "selected" : ""}>${E(t)}</option>`).join("")}</select></label>`,
    btn = (z, t, c = "", x = "") => `<button class="b ${c}" data-z="${z}" ${x}>${t}</button>`;
  const svg = (s) =>
    `<svg viewBox="0 0 600 300" role="img" aria-label="Firma">${s.map((p) => `<path d="M${p.map((q) => q.join(" ")).join("L")}"/>`).join("")}</svg>`;

  function vDomanda(a, k, x) {
    const r = rif(x.q[4]),
      e = a.a[x.id],
      p = `lav.${k}.r.${x.id}`,
      y = a.r[x.id] || {};
    return `<div class="q"><b>${x.q[0]}</b>${x.q[6] ? `<p class="mut"><b>Riferimento:</b> ${x.q[6]}.</p>` : ""}<p class="mut">${x.q[1] == "D" ? "Documenti" : "In campo"} · <b>${TIPO(r)}${/progetto/.test(r) ? " e progetto" : ""}</b>: ${r.replace(/^regola d’arte \((.*)\)$/, "$1")}${x.q[5] == "c" ? " · da controllare prima di coprire" : ""}</p><div class="seg">${[
      ["s", "Conforme"],
      ["n", "Non conforme"],
      ["v", "Da vedere"],
      ["x", "N.P."],
    ]
      .map(([z, t]) => `<button class="${z == "x" ? "x_" : z}" data-z="ris.${k}.${x.id}.${z}" aria-pressed="${e == z}">${t}</button>`)
      .join("")}</div>${x.q[7] && /[sn]/.test(e || "") ? inp(p + ".mis", x.q[7] + " (facoltativo)") : ""}${
      e == "n"
        ? `<div class="ril">${sel(p + ".g", "Gravità", [1, 2, 3].map((g) => [g, GR[g]]), y.g || x.q[2])}${area(p + ".nota", "Che cosa hai visto")}${foto(p)}${x.q[5] == "c" ? '<p class="rosso" style="margin-top:10px"><b>Da non coprire</b> prima del nuovo controllo.</p>' : ""}</div>`
        : /[sv]/.test(e || "")
          ? `<details class="nf" ${y.nota || y.ph?.length ? "open" : ""}><summary>Nota e foto</summary>${area(p + ".nota", "Nota")}${foto(p)}</details>`
          : ""
    }</div>`;
  }
  function vLav(a, k) {
    const D = domande(a),
      att = schede(a),
      tolte = schede(a, 1).filter((l) => !att.includes(l));
    if (k != ape)
      return `<button class="vo" data-z="apri.${k}"><b>${E(a.t || "Lavorazione")}</b><span class="mut">${D.filter((x) => a.a[x.id]).length} di ${D.length} risposte, ${pl(D.filter((x) => a.a[x.id] == "n").length, "rilievo", "rilievi")}</span></button>`;
    return `<div class="card sel">${inp(`lav.${k}.t`, "Lavorazione", 'placeholder="es. getto solaio, cappotto, massetto, asfalto" data-r="1"')}<div class="two">${inp(`lav.${k}.z`, "Zona")}${inp(`lav.${k}.i`, "Impresa che esegue", 'list="imprese"')}</div>
<p style="font-size:14px;font-weight:600;margin-top:12px">A che punto è?</p><div class="gg" style="margin-top:4px">${Object.entries(FASI)
      .map(([f, t]) => `<button data-z="fase.${k}.${f}" aria-pressed="${a.f.includes(f)}">${t}</button>`)
      .join("")}</div>
<div class="gr"><p>Controlli attivi</p>${
      att.map((l) => `<button data-z="lib.${k}.${l.id}" aria-pressed="true" aria-label="Togli ${l.n}">${l.n} ×</button>`).join("") ||
      `<span class="mut">${a.t ? (tolte.length ? "Nessun controllo attivo." : "Nessuna scheda riconosciuta: sceglila qui sotto.") : "Scrivi la lavorazione o scegli una scheda."}</span>`
    }${tolte.map((l) => `<button data-z="lib.${k}.${l.id}" aria-pressed="false" aria-label="Rimetti ${l.n}">+ ${l.n}</button>`).join("")}</div>${
      !att.length && tolte.length
        ? `<p class="manca">Hai tolto i controlli di questa lavorazione: restano solo le domande comuni.</p><div class="act">${btn("rimetti." + k, "Rimetti i controlli", "pieno")}</div>`
        : ""
    }
<label>Aggiungi una scheda di controllo<select data-add="${k}"><option value="">Scegli tra ${L.length} schede</option>${AREE.map(
      (g) =>
        `<optgroup label="${g}">${L.filter((l) => l.ar == g && !att.includes(l))
          .sort((x, y) => x.n.localeCompare(y.n))
          .map((l) => `<option value="${l.id}">${l.n}</option>`)
          .join("")}</optgroup>`,
    ).join("")}</select></label>
${area(`lav.${k}.cap`, "Altre verifiche fatte dal DL")}
<div class="gg">${[
      ["", "Controllo completo"],
      ["1", "Solo punti principali"],
    ]
      .map(([z, t]) => `<button data-z="rap.${k}.${z}" aria-pressed="${!!a.rap == !!z}">${t}</button>`)
      .join("")}</div>
${a.f && D.some((x) => !a.a[x.id]) ? `<button class="b" style="width:100%;margin-top:14px" data-z="resto.${k}">Segna le domande senza risposta come «Da vedere»</button>` : ""}
${a.f ? "" : '<p class="manca">Scegli almeno una fase per vedere i controlli tecnici.</p>'}
<p class="mut" style="margin-top:12px">${pl(D.length, "domanda", "domande")}${a.rap && domande({ ...a, rap: false }).length > D.length ? " su " + domande({ ...a, rap: false }).length + ": stai vedendo solo i punti principali" : ""}.</p>
${D.map((x, j) => `${j && D[j - 1].g == x.g ? "" : `<h3>${x.g}</h3>`}${vDomanda(a, k, x)}`).join("")}
<div class="act">${btn("dlav." + k, "Elimina lavorazione")}</div></div>`;
  }
  const vPrec = () =>
    S.prec.length
      ? `<h3>Punti rimasti aperti</h3><p class="mut">Arrivano dal verbale precedente: decidi se sono risolti.</p>${S.prec
          .map(
            (p, i) =>
              `<div class="card"><p style="margin-top:12px"><b>${E(p.t)}</b></p><p class="mut">Verbale N° ${p.n}${p.tipo == "r" ? `, entro il ${it(p.s)}${p.s < v.d ? ' <b class="rosso">scaduto</b>' : ""}` : ""}${p.p ? ". " + E(p.p) : ""}</p>${p.l ? `<details class="nf"><summary>${pl(p.l.length, "controllo", "controlli")}</summary>${p.l.map((q) => `<p class="mut" style="margin-top:6px">${E(q)}</p>`).join("")}</details>` : ""}<div class="gg">${[
                ["s", p.tipo == "v" ? "Verificato" : "Risolto"],
                ["a", "Ancora aperto"],
              ]
                .map(([z, t]) => `<button data-z="prec.${i}.${z}" aria-pressed="${p.e == z}">${t}</button>`)
                .join("")}</div>${p.e ? inp(`prec.${i}.nota`, "Nota (facoltativa)") : ""}${p.e == "a" && p.tipo == "r" ? `<label>Entro<input type="date" id="prec.${i}.s2" data-b="prec.${i}.s2" value="${p.s2 || p.s}"></label>` : ""}</div>`,
          )
          .join("")}`
      : "";
  const TAB = ["Dati", "Lavorazioni", "Materiali", "Avanzamento", "Decisioni", "Firma", "Verbale"];
  const V = [
    () => `<h2>Dati</h2><datalist id="imprese">${[...new Set(cn.imprese.map((i) => i.nome))].map((n) => `<option value="${E(n)}">`).join("")}</datalist>
<h3>Committente</h3><p class="mut">Si scrive una volta: i verbali successivi lo riprendono.</p><div class="gg">${[
      ["pub", "Pubblico"],
      ["priv", "Privato"],
    ]
      .map(([k, t]) => `<button data-z="reg.${k}" aria-pressed="${S.reg == k}">${t}</button>`)
      .join("")}</div>
<div class="two">${inp("com", pub() ? "Stazione appaltante" : "Committente")}${inp("ref", pub() ? "RUP" : "Referente del committente (facoltativo)")}</div>
<h3>Lavori</h3>${inp("opera", "Opera (facoltativa)")}<div class="two">${inp("imp", "Appaltatore", 'list="imprese"')}${inp("sub", pub() ? "Subappaltatori autorizzati" : "Subappaltatori autorizzati dal committente")}</div>
<h3>Visita</h3><div class="two">${inp("d", "Data", 'type="date"')}${inp("oi", "Ora di inizio", 'type="time"')}${inp("of", "Ora di fine (facoltativa)", 'type="time"')}</div>${inp("met", "Meteo (si compila da solo, se disponibile)")}
<h3>Direzione lavori</h3><div class="two">${inp("dl", "Direttore dei lavori")}${sel("chi", "Chi compila", Object.entries(RED))}</div>${S.chi != "dl" ? inp("red", "Nome di chi compila") + '<p class="mut" style="margin-top:8px">Chi compila rileva e propone. Le decisioni valgono con la firma del DL.</p>' : ""}
${chk("cseDl", "Il DL è anche CSE")}${S.cseDl ? '<p class="mut">La sicurezza resta nel verbale del CSE, separato da questo.</p>' : inp("cse", "CSE")}
<h3>Presenti per l’impresa</h3><p class="mut">Il primo dell’elenco firma per presa visione. Se non c’è nessuno, il verbale si invia all’appaltatore.</p>${S.pres
      .map((p, i) => `<div class="riga"><span>${E(p)}</span><button class="x" data-z="dpres.${i}" aria-label="Togli ${E(p)}">×</button></div>`)
      .join("")}<label>Nome e ruolo<input id="np"></label><div class="act">${btn("apres", "Aggiungi")}</div>
${v.riap ? "" : `<div class="act">${btn("elimina", "Elimina questa bozza")}</div>`}`,
    () =>
      `<h2>Lavorazioni e controlli</h2><p class="mut">Scrivi la lavorazione e indica a che punto è: compaiono solo le domande utili.</p><datalist id="imprese">${cn.imprese.map((i) => `<option value="${E(i.nome)}">`).join("")}</datalist>${S.lav.map(vLav).join("")}<div class="act">${btn("alav", "Aggiungi lavorazione", "pieno")}</div><details><summary>Fonti delle domande</summary><p class="mut">Ogni domanda dice da dove nasce: <b>Legge</b> è un obbligo; <b>Norma tecnica</b> è una norma UNI, CEI o ISO, che la legge richiama o che descrive il lavoro ben fatto; <b>Regola d’arte</b> vuol dire che la legge non fissa un numero e decide il DL. <b>e progetto</b> vuol dire che la misura giusta è quella del progetto e il riferimento scritto è solo il minimo. I valori con «di solito» o «di regola» non sono limiti di legge.</p>${FONTI.map((f) => `<p style="margin-top:10px"><a href="${E(f[1])}" target="_blank" rel="noopener" style="color:var(--blu)">${f[0]}</a></p>`).join("")}</details>${NORME}`,
    () =>
      `<h2>Materiali</h2><p class="mut">Nessun materiale si posa prima dell’accettazione del DL.</p>${S.mat
        .map(
          (m, k) => `<div class="card">${inp(`mat.${k}.n`, "Materiale")}<div class="two">${inp(`mat.${k}.f`, "Fornitore")}${inp(`mat.${k}.ddt`, "Documento di trasporto")}</div>
${chk(`mat.${k}.c.a`, "Corrisponde al progetto e al prodotto approvato")}${chk(`mat.${k}.c.b`, "Marcatura CE e dichiarazione di prestazione, se previste")}${chk(`mat.${k}.c.c`, "Integro e ben conservato")}${pub() ? chk(`mat.${k}.c.d`, "Rispetta i criteri ambientali minimi del contratto") : ""}
${sel(`mat.${k}.e`, "Esito", [
  ["", "Da decidere: non posare"],
  ["s", "Accettato"],
  ["n", "Rifiutato"],
])}${m.e == "n" ? `<div class="ril">${area(`mat.${k}.w`, "Motivo del rifiuto")}${chk(`mat.${k}.pos`, "È già stato posato")}${m.pos ? inp(`mat.${k}.ds`, "Data della scoperta", 'type="date"') : ""}${foto("mat." + k)}</div>` : ""}<div class="act">${btn("dmat." + k, "Elimina")}</div></div>`,
        )
        .join("")}<div class="act">${btn("amat", "Aggiungi materiale", "pieno")}</div>`,
    () =>
      `<h2>Avanzamento</h2><p class="mut">Confronto con il programma dei lavori. Non è contabilità.</p>${S.av
        .map(
          (a, k) =>
            `<div class="card">${inp(`av.${k}.n`, "Attività")}<div class="two">${inp(`av.${k}.p`, "Previsto (%)", 'type="number" min="0" max="100" data-n="1" data-r="1"')}${inp(`av.${k}.r`, "Reale (%)", 'type="number" min="0" max="100" data-n="1" data-r="1"')}</div><div class="barra" style="margin-top:14px"><i style="width:${+a.p}%"></i></div><div class="barra"><i style="width:${+a.r}%"></i></div><p class="${a.p - a.r >= 10 ? "rosso" : "mut"}">${a.p > a.r ? pl(a.p - a.r, "punto", "punti") + " di ritardo" : "In linea con il programma"}</p><div class="act">${btn("dav." + k, "Elimina")}</div></div>`,
        )
        .join("")}<div class="act">${btn("aav", "Aggiungi attività", "pieno")}</div>
<h3>Situazioni particolari</h3>${chk("ult", "Con questa visita le strutture risultano ultimate")}${area("sosp", "Motivo per sospendere i lavori, se c’è")}`,
    () => {
      const N = rilievi();
      return `<h2>Decisioni</h2>${vPrec()}<h3>Rilievi di oggi</h3><p class="mut">${S.chi == "dl" ? "Per ogni rilievo decidi che cosa disporre." : "Proposte di chi compila: diventano decisioni con la firma del DL."}</p>${
        N.map(
          (x) =>
            `<div class="card"><p style="margin-top:12px"><span class="eti" style="background:${COL[x.g]}">${GR[x.g]}</span></p>${x.man != null ? area(x.b + ".t", "Rilievo") + sel(x.b + ".g", "Gravità", [1, 2, 3].map((g) => [g, GR[g]])) : `<p><b>${E(x.t)}</b>${x.neg ? ': <b class="rosso">no</b>' : ""}</p>`}${sel(x.b + ".dec", "Decisione", DEC(), x.dec)}${x.dec == "nota" ? "" : area(x.b + ".p", "Che cosa deve fare l’impresa", x.p) + `<label>Entro<input type="date" id="${x.b}.s" data-b="${x.b}.s" value="${x.s}"></label>`}${x.man != null ? foto(x.b) + `<div class="act">${btn("dman." + x.man, "Elimina")}</div>` : ""}</div>`,
        ).join("") || '<p style="margin-top:14px">Nessun rilievo.</p>'
      }<div class="act">${btn("aman", "Aggiungi un rilievo")}</div>
<h3>Altre annotazioni</h3>${area("peri", "Pericoli visti in cantiere")}<p class="mut">Il DL li segnala, non sostituisce il CSE.</p>${area("ris", pub() ? "Riserve o contestazioni dichiarate dall’impresa" : "Contestazioni dell’impresa")}<p class="mut">Annotarle non significa accettarle.</p>${area("note", "Note")}
<h3>Atti da fare dopo la visita</h3><p class="mut">Calcolati da quello che hai scritto.</p>${
        atti(N)
          .map((a) => `<div class="riga"><span>${E(a[0])}<br><span class="mut">${E(a[1])}</span></span></div>`)
          .join("") || "<p>Nessuno.</p>"
      }`;
    },
    () => {
      const B = boz() ? manca() : [],
        F = testo_().fir,
        m = firmeMancanti(v);
      return `<h2>Firme</h2>${B.length ? `<div class="manca"><b>Prima di firmare</b><ul>${B.map((b) => `<li>${E(b)}</li>`).join("")}</ul></div>` : boz() ? '<p class="mut">Il verbale è completo. Alla prima firma il testo si blocca.</p>' : '<p class="mut">Il testo è bloccato dalla firma.</p>'}
${F.map((f) => {
  const x = v.fi[f.k];
  return `<div class="rie"><div class="t"><span><b style="font-size:16px">${E(f.n || "Nome mancante")}</b><br><span class="mut">${E(f.r)}${x ? `, il ${it(x.d)} alle ${x.h}` : ""}</span></span>${x ? '<b class="verde" style="font-size:16px">Firmato</b>' : btn("firma." + f.k, "Firma", "pieno", B.length || v.inv ? "disabled" : "")}</div>${x ? `<div class="sig">${svg(x.s)}</div>` : ""}</div>`;
}).join("")}<p class="mut">L’impresa firma per presa visione: la firma non vale come accettazione dell’opera.</p>
${
  boz()
    ? ""
    : v.inv
      ? `<h3>Invio</h3>${elencoInvii(INV)}${v.inv.m && INV?.invii.length ? "" : `<p>Inviato il ${it(v.inv.d)} alle ${v.inv.h} a ${E(v.inv.a)}.</p>`}${INV?.attivo ? `<div class="act">${btn("spedisci", "Invia ad altri")}</div>` : ""}`
      : `<h3>Invio</h3><p class="mut">${m.obbligatorie.length ? "Prima servono le firme della direzione lavori." : m.impresa || !F.some((f) => f.op) ? INV?.attivo ? "L’impresa non ha firmato: invia il verbale e conserva la prova dell’invio." : "L’impresa non ha firmato: scarica il PDF, invialo e registra l’invio." : INV?.attivo ? "Il verbale è firmato: puoi inviarlo." : "Registra l’invio dopo aver mandato il PDF."}</p>${elencoInvii(INV)}<div class="act">${m.obbligatorie.length ? "" : (INV?.attivo ? btn("spedisci", "Invia per email", "pieno") : "") + btn("invio", INV?.attivo ? "Registra un invio già fatto" : "Registra l’invio")}${ctx.ultimo ? btn("riapri", "Riapri per correggere") : ""}</div>`
}`;
    },
    () =>
      foglio(testo_()) +
      `<div class="act">${btn("pdf", "Scarica il PDF", "pieno")}${!boz() && !firmeMancanti(v).obbligatorie.length ? btn("vaiInvio", v.inv ? "Invii" : "Invia") : ""}${navigator.canShare ? btn("condividi", "Condividi il PDF") : ""}${btn("copia", "Copia il testo")}</div>${boz() ? `<p class="mut">${st.n || st.logo ? "Logo e dati in testa vengono dalle" : "Per avere logo e dati in testa al verbale compila le"} <a href="/account#intestazione" target="_blank" rel="noopener">impostazioni account</a>.</p>` : ""}<p class="mut" id="msg" role="status">${E(msg)}</p>`,
  ];

  // ---- anteprima
  const dati = (r) => `<dl class="dati">${r.map(([a, b]) => `<div class="${b.length > 60 ? "lu" : ""}"><dt>${E(a)}</dt><dd>${E(b)}</dd></div>`).join("")}</dl>`;
  const fot = (p) => (p?.length ? `<div class="fo">${p.map((f) => mini(f)).join("")}</div>` : "");
  const righe = (c) => {
    const [a, ...b] = c.split("\n");
    return `<span>${E(a)}${b.map((x) => `<small>${E(x)}</small>`).join("")}</span>`;
  };
  const DIS = {
    dati: (s) => dati(s.r),
    tab: (s) =>
      `<table><thead><tr>${s.th.map((h) => `<th>${E(h)}</th>`).join("")}</tr></thead><tbody>${s.r.map((r) => `<tr>${r.map((c, i) => `<td data-l="${E(s.th[i])}">${righe(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`,
    lav: (s) =>
      s.r
        .map(
          (a) =>
            `<h4>${E(a.t)}</h4>${a.s ? `<p>${E(a.s)}</p>` : ""}${a.cap ? `<p><b>Altre verifiche del DL:</b> ${E(a.cap)}</p>` : ""}${a.pos.length ? `${a.lab === "" ? "" : "<p><b>Controlli positivi</b></p>"}<ul>${a.pos.map((p) => `<li>${E(p.q)}${p.mis ? " (" + E(p.mis) + ")" : ""}${p.nota ? `<small>${E(p.nota)}</small>` : ""}${fot(p.ph)}</li>`).join("")}</ul>` : ""}`,
        )
        .join(""),
    ril: (s) =>
      s.r
        .map((x) =>
          x
            ? `<div class="rl" style="--g:${COL[x.g]}"><div class="rn">${x.n}</div><div><div class="rlt"><p><b>${E(x.t)}</b></p><span><span class="eti" style="background:${COL[x.g]}">${GR[x.g]}</span></span></div>${x.mis ? `<p><b>Misura:</b> ${E(x.mis)}</p>` : ""}${x.nota ? `<p>${E(x.nota)}</p>` : ""}${x.fare ? `<p><b>Da fare:</b> ${E(x.fare)}</p>` : ""}${dati(x.dati)}${fot(x.ph)}</div></div>`
            : "<p>Nessun rilievo.</p>",
        )
        .join(""),
    testo: (s) => s.r.map((x) => `<p>${x.b ? `<b>${E(x.b)}:</b> ` : ""}${E(x.t)}${x.s ? `<small>${E(x.s)}</small>` : ""}</p>${fot(x.ph)}`).join(""),
  };
  const foglio = (D) =>
    `<article class="fg" id="fg"><div class="fgt">${D.hd?.logo ? `<img src="${E(D.hd.logo)}" alt="Logo">` : ""}${D.hd?.n || D.hd?.l ? `<div>${D.hd.n ? `<b>${E(D.hd.n)}</b>` : ""}${(D.hd.l || []).map((r) => `<small>${E(r)}</small>`).join("")}</div>` : ""}${boz() ? '<span class="boz">Bozza</span>' : ""}</div><div class="fgh"><div class="fgn">N° ${D.n}</div><div><p class="tdoc">${E(D.tit)}</p><small>${E(D.cant)}, ${it(D.d)}</small>${D.com ? `<small>${E(D.comL)}: ${E(D.com)}</small>` : ""}</div></div>
<div class="sint">${D.sint.map(([n, t, al]) => `<p class="${al ? "al" : ""}"><b>${n}</b>${t}</p>`).join("")}</div>
${D.sez.map((s, i) => `<h3><i>${i + 1}</i>${E(s.h)}</h3>${DIS[s.t](s)}`).join("")}
<h3><i>${D.sez.length + 1}</i>Firme</h3><div class="fir">${D.fir
      .map((f) => {
        const x = v.fi[f.k];
        return `<div><div class="ff">${x ? svg(x.s) : ""}</div><b>${E(f.n)}</b><small>${E(f.r)}${x ? `<br>Firmato il ${it(x.d)} alle ${x.h}` : ""}</small></div>`;
      })
      .join("")}</div></article>`;
  function testoSemplice(D) {
    const r = (s) =>
      s.t == "dati"
        ? s.r.map((x) => x.join(": "))
        : s.t == "tab"
          ? s.r.map((x) => x.map((c, i) => s.th[i] + ": " + c.replace(/\n/g, ". ")).join(" · "))
          : s.t == "lav"
            ? s.r.flatMap((a) => [a.t, ...(a.s ? [a.s] : []), ...(a.cap ? ["Altre verifiche del DL: " + a.cap] : []), ...a.pos.map((p) => "- " + p.q + (p.mis ? " (" + p.mis + ")" : "") + (p.nota ? ". " + p.nota : ""))])
            : s.t == "ril"
              ? s.r.flatMap((x) =>
                  x
                    ? [`${x.n}. ${x.t} [${GR[x.g]}]`, ...[x.mis && "Misura: " + x.mis, x.nota, x.fare && "Da fare: " + x.fare].filter(Boolean), x.dati.map((y) => y.join(": ")).join(" · ")]
                    : ["Nessun rilievo."],
                )
              : s.r.map((x) => (x.b ? x.b + ": " : "") + x.t + (x.s ? " (" + x.s + ")" : ""));
    return [
      ...(D.hd?.n ? [D.hd.n, ...(D.hd.l || []), ""] : []),
      `${D.tit} N° ${D.n}`.toUpperCase(),
      ...(boz() ? ["BOZZA"] : []),
      `${D.cant}, ${it(D.d)}. ${D.comL}: ${D.com}`,
      ...D.sez.flatMap((s, i) => ["", `${i + 1}. ${s.h}`.toUpperCase(), ...r(s)]),
      "",
      `${D.sez.length + 1}. FIRME`,
      ...D.fir.map((f) => `${f.n}, ${f.r}: ${v.fi[f.k] ? "firmato il " + it(v.fi[f.k].d) : "manca"}`),
    ].join("\n");
  }

  // ---- azioni
  async function generaPdf() {
    const { pdfDl } = await import("./pdf");
    return pdfDl(testo_(), { bozza: boz(), firme: v.fi, foto: ctx.foto.leggi });
  }
  async function conMsg(b, durante, f) {
    b.disabled = true;
    $("msg").textContent = durante;
    try {
      $("msg").textContent = (await f()) || "";
    } catch (e) {
      if (e?.name != "AbortError") console.error(e);
      $("msg").textContent = e?.name == "AbortError" ? "" : "PDF non riuscito: riprova.";
    }
    b.disabled = false;
  }
  const tieni = Symbol(); // l'azione ha già aggiornato lo schermo
  const Z = {
    reg: (k) => void (S.reg = k),
    apres() {
      const x = $("np").value.trim();
      x && S.pres.push(x);
    },
    dpres: (i) => void S.pres.splice(i, 1),
    apri: (k) => void (ape = +k),
    alav() {
      S.lav.push({ t: "", z: "", i: S.imp, f: "D", a: {}, r: {}, cap: "" });
      ape = S.lav.length - 1;
    },
    dlav(k) {
      const a = S.lav[k],
        fai = () => {
          viaLav(a);
          S.lav.splice(k, 1);
          ape = S.lav.length ? 0 : -1;
          mostra();
        };
      if (!Object.values(a.a).some(Boolean)) return fai(), tieni;
      chiedi(`Elimino «${E(a.t || "Lavorazione")}»?`, '<p style="margin-top:8px">Risposte, note e foto di questa lavorazione vanno perse.</p>', "Elimina", fai);
      return tieni;
    },
    fase(k, f) {
      const a = S.lav[k];
      a.f = a.f.includes(f) ? a.f.replace(f, "") : [..."PDF"].filter((x) => x == f || a.f.includes(x)).join("");
    },
    resto(k) {
      const a = S.lav[k];
      domande(a).forEach((x) => (a.a[x.id] ||= "v"));
    },
    rap: (k, x) => void (S.lav[k].rap = !!x),
    rimetti(k) {
      delete S.lav[k].on;
      S.lav[k].rap = false;
    },
    lib(k, id) {
      const a = S.lav[k];
      if (a.tt !== a.t) {
        for (const i in a.on || {}) if (a.on[i] === false) delete a.on[i];
        a.tt = a.t;
      }
      const on = schede(a).some((l) => l.id == id);
      (a.on ??= {})[id] = !on;
    },
    ris(k, q, x) {
      const a = S.lav[k];
      a.a[q] = a.a[q] == x ? "" : x;
      a.r[q] ??= {};
    },
    prec(i, x) {
      S.prec[i].e = S.prec[i].e == x ? "" : x;
    },
    amat: () => void S.mat.push({ n: "", f: "", ddt: "", c: {}, e: "", w: "" }),
    dmat(k) {
      via(S.mat[k].ph);
      S.mat.splice(k, 1);
    },
    aav: () => void S.av.push({ n: "", p: 0, r: 0 }),
    dav: (k) => void S.av.splice(k, 1),
    aman: () => void S.man.push({ t: "", g: 1, p: "" }),
    dman(k) {
      via(S.man[k].ph);
      S.man.splice(k, 1);
    },
    firma(k) {
      if (!boz()) return pad(k), tieni;
      chiedi(
        "Blocco il testo e firmo?",
        '<p style="margin-top:8px">Dalla prima firma il verbale non si modifica più. Per correggerlo c’è «Riapri per correggere», finché non lo invii.</p>',
        "Blocca e firma",
        async () => {
          await ctx.emetti(documento());
          setTimeout(() => (mostra(), pad(k)));
        },
      );
      return tieni;
    },
    riapri() {
      const n = Object.keys(v.fi).length;
      chiedi(
        `Riapro il verbale N° ${v.n}?`,
        `<p style="margin-top:8px">Torna in bozza con lo stesso numero: risposte, note e foto restano.${n ? " Le firme già raccolte si annullano e vanno rifatte." : ""} Nello storico restano il testo di prima e chi aveva firmato.</p><p class="manca">Se hai già mandato il PDF a qualcuno non riaprirlo: registra l’invio e correggi con un nuovo verbale.</p>`,
        "Riapri",
        () => ctx.riapri(),
      );
      return tieni;
    },
    vaiInvio: () => ((tab = 5), mostra(1), tieni),
    spedisci() {
      const n = v.doc.ril || 0;
      apriInvio($("dlg"), {
        st: INV,
        titolo: `${v.doc.tit} N° ${v.n}`,
        data: it(v.d),
        cantiere: cn.nome,
        righe: n ? `Il verbale contiene ${pl(n, "rilievo", "rilievi")}, con le azioni richieste e i termini. Vi chiediamo di darci riscontro entro le scadenze indicate.\n\n` : "",
        primo: !v.inv,
        pdf: generaPdf,
        spedisci: ctx.spedisci,
        fatto() {
          INV = undefined;
          mostra();
        },
      });
      return tieni;
    },
    invio() {
      chiedi(
        "Registro l’invio",
        '<p style="margin-top:8px">Dopo, il verbale non si riapre più.</p><label>Inviato a (nome o indirizzo)<input id="ina"></label>',
        "Registra",
        () => {
          const a = $("ina").value.trim();
          if (!a) return "Scrivi a chi l’hai inviato.";
          v.inv = { d: oggi(), h: adesso().slice(11), a };
          setTimeout(mostra);
        },
      );
      return tieni;
    },
    elimina() {
      chiedi(
        `Elimino la bozza N° ${v.n}?`,
        '<p style="margin-top:8px">Risposte, note e foto di questa visita vanno perse. I verbali già firmati restano.</p>',
        "Elimina",
        async () => {
          await ctx.elimina();
          ctx.esci();
        },
      );
      return tieni;
    },
    pdf(_, b) {
      void conMsg(b, "Preparo il PDF…", async () => {
        const { blob, nome } = await generaPdf(),
          a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = nome;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        return "PDF scaricato.";
      });
      return tieni;
    },
    condividi(_, b) {
      void conMsg(b, "Preparo il PDF…", async () => {
        const { blob, nome } = await generaPdf(),
          f = new File([blob], nome, { type: "application/pdf" });
        if (!navigator.canShare({ files: [f] })) return "Su questo dispositivo usa «Scarica il PDF».";
        try {
          await navigator.share({ files: [f], title: nome });
        } catch (e) {
          if (e.name == "NotAllowedError") return "PDF pronto: tocca di nuovo «Condividi il PDF».";
          throw e;
        }
      });
      return tieni;
    },
    copia() {
      navigator.clipboard.writeText(testoSemplice(testo_())).then(
        () => ($("msg").textContent = "Testo copiato."),
        () => ($("msg").textContent = "Copia non riuscita su questo dispositivo."),
      );
      return tieni;
    },
  };
  function pad(k) {
    const f = v.doc.fir.find((x) => x.k == k),
      d = $("dlg");
    let T = [],
      c = null;
    d.innerHTML = `<h3 style="margin:0">${E(f.n)}</h3><p class="mut">${E(f.r)}. Verbale N° ${v.n} del ${it(v.d)}, ${pl(v.doc.ril, "rilievo", "rilievi")}.</p><p style="font-size:14px;font-weight:600;margin-top:12px">Firma qui con il dito</p><svg id="pad" viewBox="0 0 600 300" role="img" aria-label="Riquadro per la firma"><path class="rigo" d="M40 235H560"/><g id="tr"></g></svg><p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="pok">Conferma</button><button class="b" id="pcan">Rifai</button><button class="b" id="pno">Annulla</button></div>`;
    const P = $("pad"),
      xy = (e) => {
        const b = P.getBoundingClientRect(),
          q = Math.min(b.width / 600, b.height / 300);
        return [
          Math.max(0, Math.min(600, Math.round((e.clientX - b.left - (b.width - 600 * q) / 2) / q))),
          Math.max(0, Math.min(300, Math.round((e.clientY - b.top - (b.height - 300 * q) / 2) / q))),
        ];
      },
      dis = () => ($("tr").innerHTML = T.map((p) => `<path d="M${p.map((q) => q.join(" ")).join("L")}"/>`).join(""));
    P.onpointerdown = (e) => {
      e.preventDefault();
      P.setPointerCapture(e.pointerId);
      c = e.pointerId;
      T.push([xy(e)]);
    };
    P.onpointermove = (e) => {
      if (c != e.pointerId) return;
      T.at(-1).push(xy(e));
      dis();
    };
    P.onpointerup = P.onpointercancel = () => (c = null);
    $("pcan").onclick = () => ((T = []), dis());
    $("pno").onclick = () => d.close();
    $("pok").onclick = () => {
      const xs = T.flat().map((p) => p[0]);
      if (xs.length < 8 || Math.max(...xs) - Math.min(...xs) < 50) return void ($("perr").textContent = "Manca la firma nel riquadro.");
      v.fi = { ...v.fi, [k]: { n: f.n, q: f.r, d: oggi(), h: adesso().slice(11), s: T } };
      d.close();
      mostra();
    };
    d.showModal();
  }
  const stato = () => {
    if (boz()) return v.riap ? "bozza riaperta, da rifirmare" : "bozza";
    const m = firmeMancanti(v);
    return (m.obbligatorie.length ? "firme in corso" : m.impresa ? "manca la firma dell’impresa" : "firmato") + (v.inv ? ", inviato" : "");
  };
  // invii per email: si leggono quando si apre la scheda Firma di un verbale firmato
  let INV;
  async function leggiInvii() {
    if (tab != 5 || boz() || !ctx.statoInvio) return;
    if (INV !== undefined) return collegaInvii(root, INV);
    INV = null;
    try {
      INV = await ctx.statoInvio();
      if (tab == 5 && !$("dlg").open) mostra();
    } catch {
      INV = undefined; // senza rete: resta la registrazione a mano, si riprova alla prossima apertura
    }
  }
  function mostra(su) {
    if (!boz() && tab < 5) tab = 5;
    const y = scrollY,
      fuoco = root.activeElement?.id;
    $("tit").textContent = "Verbale direzione lavori N° " + v.n;
    $("sta").textContent = cn.nome + " · committente " + (pub() ? "pubblico" : "privato") + " · " + stato();
    $("tabs").innerHTML = TAB.map((t, i) => (!boz() && i < 5 ? "" : `<button data-t="${i}" ${i == tab ? 'aria-current="step"' : ""}>${t}</button>`)).join("");
    $("m").innerHTML = V[tab]();
    conta();
    $("ind").style.visibility = tab > (boz() ? 0 : 5) ? "" : "hidden";
    $("ava").style.visibility = tab < 6 ? "" : "hidden";
    const a = $("tabs").querySelector("[aria-current]");
    $("tabs").scrollLeft = a.offsetLeft - 60;
    idrata();
    ctx.salva();
    void meteo();
    void leggiInvii();
    if (tab == 6)
      import("@/lib/sopralluoghi/font")
        .then((f) => f.caricaFont())
        .catch(() => {});
    scrollTo(0, su ? 0 : y);
    if (!su && fuoco) $(fuoco)?.focus({ preventScroll: true });
  }
  const conta = () =>
    ($("conta").textContent = boz() ? pl(rilievi().length, "rilievo", "rilievi") + ", " + pl(atti().length, "atto", "atti") : stato());

  root.addEventListener("click", (e) => {
    const b = e.target.closest?.("button");
    if (!b || b.disabled) return;
    if (b.dataset.t) {
      tab = +b.dataset.t;
      msg = "";
      mostra(1);
    } else if (b.dataset.of) apriF(b.dataset.of, b.dataset.p);
    else if (b.dataset.z) {
      const [a, ...p] = b.dataset.z.split(".");
      if (Z[a](...(p.length ? p : ["", b])) !== tieni) mostra();
    }
  });
  $("ava").onclick = () => (tab++, mostra(1));
  $("ind").onclick = () => (tab--, mostra(1));
  const M = $("m");
  M.addEventListener("input", (e) => {
    const x = e.target,
      b = x.dataset.b;
    if (!b || x.type == "checkbox" || x.type == "date" || x.tagName == "SELECT") return;
    metti(b, x.dataset.n ? Math.max(0, Math.min(100, +x.value || 0)) : x.value);
    ctx.salva();
  });
  M.addEventListener("change", (e) => {
    const x = e.target,
      b = x.dataset.b;
    if (x.dataset.add) {
      if (x.value) {
        Z.lib(x.dataset.add, x.value);
        mostra();
      }
      return;
    }
    if (x.dataset.af) return void prendi(x.dataset.af, [...x.files], x.dataset.modo);
    if (!b) return;
    if (x.type == "checkbox") metti(b, x.checked);
    else if (x.tagName == "SELECT" || x.type == "date") {
      metti(b, x.value);
      if (/\.g$/.test(b)) {
        // cambia la gravità: termine e decisione proposti si ricalcolano
        const o = leggi(b.slice(0, -2));
        delete o.s;
        delete o.dec;
      }
    } else if (!x.dataset.r) return conta();
    setTimeout(() => mostra());
  });
  if (!boz()) tab = v.inv || (!firmeMancanti(v).obbligatorie.length && !firmeMancanti(v).impresa) ? 6 : 5;
  mostra(1);
  // tornando dalle impostazioni account l'intestazione è già quella nuova
  const rientro = async () => {
    if (document.visibilityState != "visible") return;
    const x = await ctx.intestazione().catch(() => null);
    if (!x || JSON.stringify(x) == JSON.stringify(st)) return;
    st = x;
    if (tab == 6 && !$("dlg")?.open) mostra();
  };
  document.addEventListener("visibilitychange", rientro);
  return {
    chiudi() {
      document.removeEventListener("visibilitychange", rientro);
      URLF.forEach((u) => URL.revokeObjectURL(u));
      URLF.clear();
    },
  };
}
