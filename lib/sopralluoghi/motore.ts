// @ts-nocheck
/* eslint-disable */
// Verbale di coordinamento e sopralluogo: schermate, regole, firme e PDF.
// Disegna dentro lo ShadowRoot ricevuto. Non conosce Supabase: dati, foto, meteo ed emissione passano da `ctx` (archivio.ts).
import { L, CC, gruppi, REG } from "./lavorazioni";

export const TELAIO = `<header><div class="w"><div class="hd"><div><h1 id="tit"></h1><p class="mut"><span id="sta"></span> · <span id="salv" role="status"></span></p></div><select id="scelta" aria-label="Scegli il verbale"></select></div><div class="tabs" id="tabs"></div></div></header>
<main class="w" id="m"></main>
<dialog id="dlg" aria-label="Finestra"></dialog>
<nav><div class="w"><button class="ind" id="ind">Indietro</button><span id="conta" role="status"></span><button id="ava">Avanti</button></div></nav>`;

export function avviaMotore(root, ctx) {
  const $ = (i) => root.getElementById(i),
    E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt() + ";");
  const giorno = (n, d = new Date()) => {
    d = new Date(d);
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  const it = (s) => (s ? s.split("-").reverse().join("/") : "da fissare"),
    gg = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5),
    pl = (n, a, b) => n + " " + (n == 1 ? a : b);
  const G = ["", "Osservazione", "Da adeguare", "Inosservanza grave", "Pericolo grave e imminente"],
    GG = [0, 14, 7, 1, 0];
  const TIPI = ["Rilievo", "Richiesta documenti", "Verifica positiva", "Comunicazione"],
    GR = ["Committente", "Direzione Lavori e CSE", "Appaltatore e imprese esecutrici"];
  const nuovaA = (t = "", i = "") => ({ t, z: "", i, on: {}, a: {}, r: {}, c: {}, nq: {} });
  const vuoto = (n, id) => ({
    id,
    n,
    d: giorno(0),
    stato: "bozza",
    l: "",
    me: "",
    part: [],
    imp: [],
    att: [],
    pros: [],
    arg: [],
    pa: {},
    rie: [{}, {}, {}],
    psc: "",
    pscm: "",
    nx: { d: giorno(7), l: "", o: "" },
    fi: {},
  });
  // la bozza legge sempre nomi e imprese dalla rubrica e dal database: nel verbale restano solo le spunte
  function sync(v) {
    if (v.stato != "bozza") return;
    v.l = S.cn;
    S.db.forEach((d) => {
      d.aff = d.id == S.aff;
      d.ru = d.aff ? "Affidataria" : d.man ? d.rm || "Subappaltatrice" : "Impresa esecutrice";
    });
    if (v.d == giorno(0)) v.oi ??= adesso().slice(11);
    v.part = S.rub.map((p) => ({ ...p, p: !!v.part.find((x) => x.id == p.id)?.p }));
    v.imp = S.db.map((d) => {
      const o = v.imp.find((x) => x.id == d.id);
      return { ...d, p: !!o?.p };
    });
  }
  let W = { st: ctx.studio },
    S = ctx.stato,
    edp = null,
    edo = "",
    apri = 0,
    conf = false,
    msg = "",
    firmo = null;
  const aperte = new Set(),
    piu = new Set();
  const V = () => S.v[S.i],
    salva = () => ctx.salva(S, V(), W.st);
  // riconoscimento per singola attività
  const vede = (l, A) => {
    const t = A.t.toLowerCase();
    if (l.id == "ge") return !!t.trim() && !L.some((x) => x.id != "ge" && (A.on[x.id] || vede(x, A))) && !gruppi(A).length;
    return l.k.test(t) && (!l.and || l.and.test(t)) && (!l.not || !l.not.test(t));
  };
  const att = (l, A) => A.on[l.id] ?? vede(l, A);
  // stessa domanda in due lavorazioni selezionate insieme: resta la più specifica (a sinistra), salvo risposta già data
  const DUP =
    "ktn0:sc0,tr0 tr0:sc0 ktn2:sc3 ktn3:sc1 ktn5:tr5 ksb0:sc0 ksb1:sc1,sc2 sc5:tr2 kpz0:tr4 kae0:am0 kae4:am4 kae5:am5 ksd0:af0 ksd3:af1 ksd2:st4 kso1:st3 ca3:kfo2 kcb1:ie1 kqu0:ie0 kid1:ii2 kid0:kai4 kdm0:de0 kst0:de2 kst3:de4 pm7:psm5 kpl1:qu4 kpl0:qu3 gu4:fv0 kft1:gu4,fv0 kft0:co20 kfa1:kos0 kfa2:kos1 kfa4:kos3,sr3 kpm0:sr2 kpm4:sr4 kma3:ksp3 kmx3:sl1 kai0:pc1 kpt2:ta2"
      .split(" ")
      .map((x) => x.split(":"))
      .flatMap(([a, b]) => b.split(",").map((y) => [y, a]));
  const Q = (A) => {
    const q = L.filter((l) => att(l, A)).flatMap((l) => l.q.map((q, i) => ({ l, q, id: l.id + i }))),
      c = new Set(q.map((x) => x.id));
    return q.filter((x) => A.a[x.id] || !DUP.some(([y, a]) => y == x.id && c.has(a)));
  };
  const affid = (v) => (v.imp.find((i) => i.aff) || { n: "" }).n;
  const rnew = (g, p, i) => ({ g, p, s: giorno(GG[g]), i, f: false, m: "", so: false, h: "" });
  // tutti i punti del verbale, qualunque sia l'origine
  const aff = (q) => q.replace(/\?$/, "");
  const punto = (t) => {
    t = (t || "").trim();
    return t && !/[.?!:]$/.test(t) ? t + "." : t;
  };
  function punti(v) {
    const o = [];
    v.att.forEach((A, x) =>
      Q(A).forEach((q) => {
        const a = A.a[q.id],
          nt = A.nq[q.id] || {},
          nota = punto(nt.t),
          ph = nt.ph || [],
          D = q.q[1] == "D",
          dove = [A.z, q.l.n].filter(Boolean).join(", ");
        if (!a || a == "x") {
          if (nota || ph.length)
            o.push({ tipo: "Nota", t: "«" + aff(q.q[0]) + "»: " + (a ? "non applicabile." : "non verificato."), nota, ph, dove });
          return;
        }
        if (a == "n") {
          const r = (A.r[q.id] ??= rnew(q.q[2], q.q[3], A.i || affid(v)));
          o.push({
            tipo: D ? "Richiesta documenti" : "Rilievo",
            t:
              (D ? "Documento o verifica mancante: «" : "Requisito non rispettato: «") +
              aff(q.q[0]) +
              "»." +
              (nota ? " Nota: " + nota : ""),
            dove,
            rif: q.q[4],
            r,
            ph,
            path: `att.${x}.r.${q.id}`,
            np: `att.${x}.nq.${q.id}`,
          });
        } else
          o.push({
            tipo: a == "v" ? "Da vedere" : "Verifica positiva",
            t: a == "v" ? "Da verificare: «" + aff(q.q[0]) + "»." : aff(q.q[0]) + ".",
            nota,
            ph,
            dove,
            rif: q.q[4],
          });
      }),
    );
    v.arg.forEach((a, x) =>
      o.push({
        tipo: a.tipo,
        t: punto(a.t) || "(testo da scrivere)",
        dove: "",
        rif: "",
        r: x >= 0 && (a.tipo == "Rilievo" || a.tipo == "Richiesta documenti") ? a.r : null,
        path: `arg.${x}.r`,
        ph: a.r ? a.r.ph : a.ph,
        man: x,
      }),
    );
    return o;
  }
  const aperti = (v) => S.p.filter((p) => p.n < v.n && (!p.ch || p.ch >= v.n));
  function calc(v) {
    const P = punti(v),
      ri = P.filter((p) => p.r),
      pa = aperti(v),
      re = pa.filter((p) => v.pa[p.id]?.e != "c" && p.tipo != "Da vedere");
    const qq = v.att.flatMap((A) => Q(A).map((q) => A.a[q.id])),
      man = qq.filter((a) => !a).length,
      ved = P.filter((p) => p.tipo == "Da vedere").length,
      nd = pa.filter((p) => !v.pa[p.id]?.e).length;
    const in_ = ri.filter((p) => p.r.g >= 2).length + re.filter((p) => p.g >= 2).length,
      g4 = ri.filter((p) => p.r.g == 4),
      a4 = g4.filter((p) => !p.r.f).length + re.filter((p) => p.g == 4).length;
    const inc = [
      !v.att.length && "nessuna attività inserita",
      man && pl(man, "domanda senza risposta", "domande senza risposta"),
      ved && pl(ved, "punto da vedere", "punti da vedere"),
      nd && pl(nd, "punto precedente da decidere", "punti precedenti da decidere"),
    ]
      .filter(Boolean)
      .join(", ");
    const c = [in_ ? "No" : inc ? "" : "Sì", in_ ? "Sì" : inc ? "" : "No", a4 ? "Sì" : g4.length ? "Sì, rimosso" : inc ? "" : "No"];
    const chi = [
      ...new Set([...ri.filter((p) => p.r.g >= 2).map((p) => p.r.i), ...re.filter((p) => p.g >= 2).map((p) => p.i)].filter(Boolean)),
    ].join(", ");
    const perche = [
      in_ ? pl(in_, "punto da adeguare o più grave.", "punti da adeguare o più gravi.") + (chi ? " Riguarda: " + chi + "." : "") : "",
      in_ ? "Discende dai rilievi e dai punti ancora aperti." : "",
      a4 ? pl(a4, "pericolo da rimuovere.", "pericoli da rimuovere.") : g4.length ? "Rimosso durante il sopralluogo." : "",
    ];
    const T = [
      "Le imprese applicano il PSC e le relative procedure di lavoro",
      "Ricorrono inosservanze degli artt. 94, 95, 96 e 97, comma 1, del D.Lgs. 81/08 o del PSC",
      "Esistono situazioni di pericolo grave e imminente",
    ];
    const R = T.map((t, i) => {
      const o = v.rie[i];
      return {
        t,
        chi: i < 2 && in_ ? chi : "",
        c: c[i],
        v: o.v || c[i],
        div: !!o.v && !!c[i] && o.v != c[i], // diverso dai rilievi: si segnala, non blocca la firma
        m: o.m || "",
        w: perche[i] || (inc ? "Incompleto: " + inc + "." : ""),
      };
    });
    const bl = [];
    if (!firme(v).coord.length) bl.push("Nella scheda Dati segna presente il CSE o il suo assistente");
    if (!v.imp.some((i) => i.aff)) bl.push("Nella scheda Dati scegli l'impresa affidataria");
    if (!v.att.length && !v.arg.length) bl.push("Inserisci almeno un'attività o un argomento");
    if (nd) bl.push("Decidi " + pl(nd, "punto rimasto aperto", "punti rimasti aperti") + " dai verbali precedenti");
    pa.forEach((p) => {
      if (v.pa[p.id]?.e == "c" && !v.pa[p.id].m?.trim()) bl.push("Scrivi come è stato risolto: " + p.t);
    });
    pa.forEach((p) => {
      const d = v.pa[p.id];
      if (d?.e == "a" && p.g >= 2 && p.s && p.s < v.d && !(d.s >= v.d)) bl.push("Indica la nuova scadenza: " + p.t);
    });
    pa.forEach((p) => {
      if (p.g == 4 && v.pa[p.id]?.e == "a" && !v.pa[p.id].m?.trim())
        bl.push("Pericolo grave ancora aperto: scrivi nella nota se la lavorazione è sospesa. " + p.t);
    });
    ri.forEach((p) => {
      if (p.r.f && !p.r.m.trim()) bl.push("Scrivi come è stato risolto: " + p.t);
      else if (p.r.so && !p.r.f && p.r.g == 4 && !cseQui(v) && !p.r.q?.trim())
        bl.push("CSE non presente: scrivi chi ha deciso la sospensione e come. " + p.t);
      else if (p.r.g == 4 && !p.r.f && !p.r.so) bl.push("Pericolo grave: indica la sospensione o come è stato rimosso. " + p.t);
    });
    v.arg.forEach((a) => {
      if (!a.t.trim() || /^controllo maestranze:?$/i.test(a.t.trim()))
        bl.push(a.t.trim() ? "Completa la riga sul controllo maestranze" : "Scrivi il testo dell'argomento aggiunto a mano");
    });
    R.forEach((r) => {
      if (!r.v) bl.push("Riepilogo da decidere: " + r.t);
    });
    {
      const n = interf(v).filter((x) => !x.s?.e).length;
      if (n) bl.push("Valuta " + pl(n, "interferenza", "interferenze") + " della prossima settimana");
      if (interf(v).some((x) => x.s?.e == "s" && !x.s.m.trim())) bl.push("Scrivi la misura per ogni interferenza");
    }
    if (!v.psc) bl.push("Decidi se serve una revisione del PSC");
    return { P, ri, pa, R, bl: [...new Set(bl)], man, tot: qq.length };
  }
  // il documento: sezioni con i numeri del verbale in uso, le righe vuote non compaiono
  // Ogni riga del verbale tiene il testo semplice in t (copia, ricerche) e, se serve, la forma: kv, tr con th, ril.
  // La stessa struttura disegna l'anteprima e il PDF. Resta congelata in v.doc alla prima firma.
  function documento(v) {
    const c = calc(v),
      D = [],
      S_ = (h, r) => {
        r = r.filter(Boolean);
        if (r.length) D.push([h, r]);
      };
    let nf = 0;
    const cf = (x, ...a) => {
      if (!x) return x;
      const f = a.flatMap((y) => y || []);
      if (typeof x == "string") {
        if (!f.length) return x;
        x = { t: x };
      }
      if (f.length) x.f = f.map((y) => ({ ...y, n: ++nf }));
      return x;
    };
    const kv = (l, x) => x && { t: `${l}: ${x}`, kv: [l, String(x)] },
      tr = (th, ...c) => ({
        t: c
          .map((x) => String(x || "").replace(/\n/g, ". "))
          .filter(Boolean)
          .join(" · ")
          .replace(/([.?!:])\. /g, "$1 "),
        th,
        tr: c.map((x) => x || ""),
      });
    const hd = S.hd || {},
      ap = affid(v),
      num = (t) => c.P.filter((p) => p.tipo == t),
      conNota = (p) => p.t + (p.nota ? "\nNota: " + p.nota : "");
    S_("1. Verbale numero", [
      kv("Verbale", `N° ${v.n}`),
      kv("Data e ora", it(v.d) + (v.oi ? `, dalle ${v.oi}` : "") + (v.of ? ` alle ${v.of}` : "")),
      kv("Cantiere", v.l),
      kv("Indirizzo", hd.ind),
      kv("Commessa", hd.cod),
      kv("Committente", hd.com),
      kv("Impresa affidataria", ap),
      v.mt?.d == v.d && kv("Meteo", `${v.mt.t}, alle ${v.mt.a.slice(11)} (fonte: ${v.mt.f})`),
      !cseQui(v) &&
        v.part.some((p) => p.p && eAss(p)) &&
        "Sopralluogo svolto dall'assistente per conto del CSE nominato, a cui il verbale è trasmesso.",
      "Il verbale riporta quanto verificato nelle zone e nelle lavorazioni indicate, alla data e nell'orario del sopralluogo. Non sostituisce la vigilanza dei datori di lavoro, dei dirigenti e dei preposti.",
    ]);
    S_(
      "2. Partecipanti e imprese: presenti",
      GR.flatMap((g, i) => v.part.filter((p) => p.g == i && p.p && p.n).map((p) => tr(["Nome", "Ruolo", "Per"], p.n, p.r, g))),
    );
    S_(
      "2. Partecipanti e imprese: imprese in cantiere",
      v.imp.filter((i) => i.p).map((i) => tr(["Impresa", "Ruolo"], i.n, i.aff ? "Affidataria" : i.ru || "Esecutrice")),
    );
    S_(
      "3. Attività in corso",
      v.att.map((A) => {
        const q = Q(A),
          n = q.filter((x) => !A.a[x.id]).length,
          k = q.filter((x) => A.a[x.id] == "x").length;
        return (
          A.t &&
          cf(
            tr(
              ["Zona", "Attività e lavorazioni controllate", "Impresa"],
              A.z || "Non indicata",
              `${maiu(A.t)}\n${
                L.filter((l) => att(l, A))
                  .map((l) => l.n)
                  .join(", ") || "Nessuna lavorazione controllata"
              }.${k ? ` Controlli non applicabili: ${k}.` : ""}${n ? ` Controlli non verificati: ${n} di ${q.length}.` : ""}`,
              A.i || "Non indicata",
            ),
            A.ph,
          )
        );
      }),
    );
    S_(
      `4. Attività previste ${sett(v)}`,
      v.pros.map(
        (x) => x.t.trim() && tr(["Zona", "Attività", "Impresa", "Giorni"], x.z || "Non indicata", x.t, x.i || "Da definire", ggT(x.g)),
      ),
    );
    S_(
      "4. Interferenze previste e misure",
      interf(v)
        .filter((x) => x.s?.e != "n")
        .map((x) =>
          tr(
            ["Lavorazioni interferenti", "Rischio", "Misura"],
            `${x.a.t} (${x.a.i || "impresa da definire"}) e ${x.b.t} (${x.b.i || "impresa da definire"})\n${x.z}, ${ggT(x.g)}`,
            x.r,
            x.s?.e == "s" ? punto(x.s.m) : "Da valutare.",
          ),
        )
        .concat(
          interf(v).some((x) => x.s?.e == "s")
            ? [
                "Il presente verbale aggiorna e integra il PSC per le interferenze e le misure sopra indicate (art. 92, c. 1, lett. b, del D.Lgs. 81/08). Le imprese interessate le applicano e, se necessario, adeguano i propri POS.",
              ]
            : [],
        ),
    );
    S_(
      "5. Argomenti trattati: punti aperti dai verbali precedenti",
      c.pa.map((p) => {
        const d = v.pa[p.id] || {};
        return cf(
          {
            ...tr(
              ["Verbale", "Punto", "Impresa", "Esito"],
              `N° ${p.n}\n${it(p.d)}`,
              p.t + (d.e == "a" && p.p ? "\n" + p.p : ""),
              p.i,
              d.e == "c"
                ? "Risolto" + (d.m ? "\n" + maiu(punto(d.m)) : "")
                : d.e == "a"
                  ? `Ancora aperto\nDopo ${pl(gg(p.d, v.d), "giorno", "giorni")}${p.s && p.s < v.d ? ", scadenza " + it(p.s) + " superata" : ""}.${d.s ? " Nuova scadenza: " + it(d.s) + "." : ""}${d.m ? " " + punto(d.m) : ""}`
                  : "Da decidere",
            ),
            pa: d.e || "a",
          },
          d.e && d.ph,
        );
      }),
    );
    let k = 0;
    S_(
      "5. Argomenti trattati: rilievi e richieste",
      c.ri
        .sort((a, b) => b.r.g - a.r.g)
        .map((p) => {
          const r = p.r,
            ferma =
              r.g == 4 && r.so && !r.f
                ? (cseQui(v)
                    ? `Lavorazione sospesa dal CSE${r.h ? " alle ore " + r.h : ""}`
                    : `Lavorazione fermata${r.h ? " alle ore " + r.h : ""}, CSE non presente (${r.q || "da precisare"})`) +
                  `. Riprende solo dopo la verifica dell'adeguamento.`
                : "";
          const x = [
            ["Dove", p.dove],
            ["Riscontro", p.t],
            ["Prescrizione", r.p],
            ["Sospensione", ferma],
            ["A cura di", r.f ? "" : `${ap || "impresa appaltatrice"}${r.i && r.i != ap ? " per " + r.i : ""}`],
            ["Entro", r.f ? "" : it(r.s)],
            ["Risolto sul posto", r.f ? maiu(punto(r.m || "motivazione mancante")) : ""],
            ["Riferimento", p.rif],
          ].filter((y) => y[1]);
          ++k;
          return cf(
            {
              t: `${k}. ${p.tipo}. ${G[r.g]}. ${x.map(([l, y]) => l + ": " + punto(y)).join(" ")}`,
              ril: { k, tipo: p.tipo, g: r.g, ap: !r.f, so: !!ferma, x },
            },
            p.ph,
            r.f && r.ph2,
          );
        })
        .concat(
          c.ri.some((p) => !p.r.f)
            ? `L'impresa appaltatrice riceve i rilievi anche per i propri subappaltatori e ne cura l'adeguamento.`
            : [],
        ),
    );
    S_(
      "5. Argomenti trattati: comunicazioni",
      num("Comunicazione").map((p) => cf(p.t, p.ph)),
    );
    S_(
      "5. Argomenti trattati: da vedere al prossimo sopralluogo",
      num("Da vedere").map((p) =>
        cf(tr(["Dove", "Che cosa verificare"], p.dove || "Cantiere", conNota(p).replace(/^Da verificare: «(.*)»\./, "$1.")), p.ph),
      ),
    );
    S_(
      "5. Argomenti trattati: verifiche positive",
      Object.entries(
        num("Verifica positiva")
          .filter((p) => !p.nota && !p.ph?.length)
          .reduce((o, p) => ((o[p.dove] ??= []).push(p.t), o), {}),
      )
        .map(([d, x]) => tr(["Dove", "Controlli con esito positivo"], d || "Cantiere", x.join(" ")))
        .concat(
          num("Verifica positiva")
            .filter((p) => p.nota || p.ph?.length)
            .map((p) => cf(tr(["Dove", "Controlli con esito positivo"], p.dove || "Cantiere", conNota(p)), p.ph)),
        ),
    );
    S_(
      "5. Argomenti trattati: altre note",
      num("Nota").map((p) => cf((p.dove ? p.dove + ": " : "") + p.t + (p.nota ? " Nota: " + p.nota : ""), p.ph)),
    );
    S_("6. Riepilogo", [
      ...c.R.map((r) =>
        tr(
          ["Verifica", "Esito", "Note"],
          r.t,
          r.v || "Da decidere",
          (r.chi && !r.div ? "Riguarda: " + r.chi + "." : "") + (r.m.trim() ? (r.chi && !r.div ? " " : "") + "Nota del CSE: " + punto(r.m) : ""),
        ),
      ),
      tr(["Verifica", "Esito", "Note"], "Oltre al presente verbale, serve una revisione del PSC", v.psc || "Da decidere", v.pscm),
    ]);
    S_("7. Prossima riunione", [v.nx.d && kv("Data", it(v.nx.d.slice(0, 10))), kv("Luogo", v.nx.l), kv("Ordine del giorno", v.nx.o)]);
    return D;
  }
  // Raggruppa le righe in blocchi da disegnare: p, kv, tab, ril. I verbali vecchi hanno solo testo e restano leggibili.
  function blocchi(D) {
    const o = [],
      F = [];
    let u = "";
    D.forEach(([h, r]) => {
      const m = h.match(/^(\d+)\. (.*)$/) || [0, "", h],
        i = m[2].indexOf(": "),
        a = i < 0 ? m[2] : m[2].slice(0, i),
        b = i < 0 ? "" : m[2].slice(i + 2),
        nuovo = m[1] != u;
      u = m[1];
      const s = { n: nuovo ? m[1] : "", h: nuovo ? a : "", sub: nuovo ? b : b || a, b: [] };
      o.push(s);
      r.forEach((x) => {
        const y = typeof x == "string" ? { t: x } : x,
          l = s.b.at(-1),
          rif = y.f?.length ? "Foto " + y.f.map((f) => f.n).join(", ") : "";
        (y.f || []).forEach((f) => F.push({ ...f, di: y.ril ? `${y.ril.tipo} ${y.ril.k}` : y.tr ? y.tr[0].split("\n")[0] : s.sub || a }));
        if (y.kv) l?.k == "kv" ? l.r.push(y.kv) : s.b.push({ k: "kv", r: [y.kv] });
        else if (y.tr) {
          const c = [...y.tr];
          if (rif) c[1] += "\n" + rif;
          l?.k == "tab" && l.th.join() == y.th.join() ? l.r.push(c) : s.b.push({ k: "tab", th: y.th, r: [c] });
        } else if (y.ril)
          s.b.push({ ...y.ril, k: "ril", f: (y.f || []).slice(), n: y.ril.k, x: rif ? [...y.ril.x, ["Foto", rif.slice(5)]] : y.ril.x });
        else s.b.push({ k: "p", t: y.t + (rif ? ` (${rif})` : "") });
      });
    });
    return { o, F };
  }
  const sintesi = (D) => {
    const r = D.flatMap((x) => x[1]),
      R = r.filter((x) => x.ril?.ap).map((x) => x.ril);
    return r.some((x) => x.kv)
      ? [
          [R.length, R.length == 1 ? "rilievo aperto" : "rilievi aperti"],
          [R.filter((x) => x.g == 4).length, "pericoli gravi"],
          [R.filter((x) => x.so).length, "lavorazioni ferme"],
          [r.filter((x) => x.pa == "a").length, "punti ancora aperti"],
        ]
      : [];
  };
  const testaDoc = (v) => v.hd || { ...(W.st || {}) };
  // Firme: i nomi sono quelli dei presenti. Obbligatorie: CSE e assistente, se presenti, e una firma per l'impresa.
  // Se l'impresa è assente o rifiuta, basta la firma di CSE o assistente e il verbale si invia.
  const eAss = (p) => p.g == 1 && /assist/i.test(p.r) && /\bcse\b|coordinat|sicurezza/i.test(p.r),
    eCse = (p) => p.g == 1 && !/assist/i.test(p.r) && /\bcse\b|coordinat\w*[^,]*esec/i.test(p.r);
  function firme(v) {
    const pr = v.part.filter((p) => p.p && p.n).map((p, i) => ({ ...p, id: p.id || "p" + i })),
      fi = v.fi,
      ok = (p) => !!(fi[p.id]?.s || fi[p.id]?.inv);
    const ext = Object.entries(fi)
      .filter(([k, f]) => !pr.some((p) => p.id == k) && (f.s || f.inv))
      .map(([k, f]) => ({
        id: k,
        n: f.n,
        r: f.q || ["Impresa appaltatrice", "Committente", "Direttore dei Lavori", "CSE o suo assistente"][k] || "",
        g: f.g ?? { 0: 2, 1: 0, 2: 1, 3: 1 }[k] ?? 2,
        c: k == "3",
      }));
    const cse = pr.filter(eCse),
      ass = pr.filter(eAss),
      x3 = ext.filter((e) => e.c || (e.g == 1 && /cse/i.test(e.r))),
      im = [...pr.filter((p) => p.g == 2), ...ext.filter((e) => e.g == 2)],
      alt = [...pr.filter((p) => p.g != 2 && !eCse(p) && !eAss(p)), ...ext.filter((e) => e.g != 2 && !x3.includes(e))];
    const imOk = im.some(ok),
      imNo = !im.length ? { t: "assente" } : v.im,
      coord = [...cse, ...ass, ...x3],
      m = [];
    if (!coord.length) m.push("CSE o assistente");
    cse.forEach((p) => ok(p) || m.push(p.n));
    if (ass.length && !ass.some(ok)) m.push(ass.map((p) => p.n).join(" o "));
    if (!imOk && !imNo) m.push("impresa");
    return {
      coord,
      im,
      alt,
      imOk,
      imNo: imOk ? null : imNo,
      manca: m,
      ok,
      unCoord: coord.some(ok),
      cseFirma: [...cse, ...x3.filter((e) => !/assist/i.test(e.r))].some(ok),
    };
  }
  const pronto = (f) => !f.manca.length;
  // si riapre solo l’ultimo verbale firmato e solo prima dell’invio; una bozza successiva mai firmata si può eliminare
  const riapribile = (v) => {
    const i = S.v.indexOf(v),
      x = S.v[i + 1];
    return v.stato != "bozza" && !v.inv && (!x || (i + 2 == S.v.length && x.stato == "bozza" && !x.riap));
  };
  const vuota = (v) => !v.att.length && !v.pros.length && !v.arg.length && !Object.keys(v.pa).length && !v.pscm && !v.nx.o && ![...v.part, ...v.imp].some((p) => p.p);
  const titolo = (v) => "Verbale di Coordinamento e Sopralluogo N° " + v.n;
  const stato = (v) => {
    if (v.stato == "bozza") return v.riap ? "Riaperto: da correggere e rifirmare" : "Bozza";
    const f = firme(v),
      p = S.p.filter((p) => p.n == v.n && !p.ch).length,
      t = f.manca.length
        ? pl(f.manca.length, "firma mancante", "firme mancanti")
        : f.imNo
          ? f.imNo.t == "rifiuta"
            ? "impresa non firma"
            : "impresa assente"
          : "firmato";
    return !f.manca.length && (f.imOk || v.inv) && !p
      ? "Chiuso"
      : "Emesso, " + t + (v.inv ? ", inviato" : "") + (p ? ", " + pl(p, "punto aperto", "punti aperti") : "");
  };
  // ---- meteo automatico e gratuito (MET Norway, licenza CC BY 4.0): solo il giorno stesso; se manca, la riga non c'è
  const CIELO = (c) =>
    /thunder/.test(c)
      ? "temporale"
      : /sleet/.test(c)
        ? "nevischio"
        : /snow/.test(c)
          ? "neve"
          : /heavyrain/.test(c)
            ? "pioggia forte"
            : /lightrain/.test(c)
              ? "pioggia debole"
              : /rain/.test(c)
                ? "pioggia"
                : /fog/.test(c)
                  ? "nebbia"
                  : /partlycloudy/.test(c)
                    ? "parzialmente nuvoloso"
                    : /cloudy/.test(c)
                      ? "coperto"
                      : /fair/.test(c)
                        ? "poco nuvoloso"
                        : /clearsky/.test(c)
                          ? "sereno"
                          : "";
  const mFatto = new Set();
  async function meteo(v) {
    const k = v.id + "|" + v.d;
    if (v.stato != "bozza" || v.d != giorno(0) || v.mt?.d == v.d || mFatto.has(k)) return;
    mFatto.add(k);
    const d = v.d;
    try {
      const g = await posizione();
      if (!g) return;
      const x = await ctx.meteo(g.la, g.lo);
      if (!x) return;
      const s = CIELO(x.simbolo || "");
      if (!s || !isFinite(x.temperatura) || !isFinite(x.vento)) return;
      if (v.stato == "bozza" && v.d == d) {
        v.mt = {
          d,
          f: "MET Norway",
          a: adesso(),
          t: `${s}, ${Math.round(x.temperatura) || 0} °C, vento ${Math.round(x.vento * 3.6)} km/h`,
        };
        if ($("mt") && V() == v) $("mt").innerHTML = meteoV(v);
        salva();
      }
    } catch {}
  }
  const meteoV = (v) =>
    v.mt?.d == v.d ? `<p class="mut" style="margin-top:8px">Meteo alle ${v.mt.a.slice(11)}: ${E(v.mt.t)} (${E(v.mt.f)})</p>` : "";
  // ---- foto: ridotte sul telefono e tenute in un archivio separato dal testo
  const URLF = new Map();
  async function riduci(file) {
    const u = URL.createObjectURL(file);
    try {
      const i = new Image();
      i.src = u;
      await i.decode();
      const k = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)),
        c = document.createElement("canvas");
      c.width = Math.round(i.naturalWidth * k);
      c.height = Math.round(i.naturalHeight * k);
      c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
      return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.78));
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  // dati della foto: letti dal file originale prima di ridurlo (EXIF: data 0x9003, GPS 0x8825)
  async function exif(file) {
    const o = {};
    try {
      const d = new DataView(await file.slice(0, 262144).arrayBuffer());
      if (d.getUint16(0) != 0xffd8) return o;
      let p = 2;
      while (p < d.byteLength - 10) {
        const m = d.getUint16(p),
          n = d.getUint16(p + 2);
        if (m == 0xffe1 && d.getUint32(p + 4) == 0x45786966) {
          const b = p + 10,
            le = d.getUint16(b) == 0x4949,
            u2 = (x) => d.getUint16(x, le),
            u4 = (x) => d.getUint32(x, le);
          const ifd = (x) => {
              const t = {};
              for (let i = 0, c = u2(x); i < c; i++) {
                const e = x + 2 + i * 12;
                t[u2(e)] = e;
              }
              return t;
            },
            txt = (e) => {
              let c = u4(e + 4),
                a = c > 4 ? b + u4(e + 8) : e + 8,
                t = "";
              while (c-- > 0) {
                const k = d.getUint8(a++);
                if (!k) break;
                t += String.fromCharCode(k);
              }
              return t;
            },
            rz = (e) => {
              const a = b + u4(e + 8);
              return [0, 1, 2].map((i) => u4(a + i * 8) / (u4(a + i * 8 + 4) || 1));
            };
          const z = ifd(b + u4(b + 4));
          if (z[0x8769]) {
            const x = ifd(b + u4(z[0x8769] + 8)),
              e = x[0x9003] || x[0x9004];
            if (e) {
              const t = txt(e).match(/^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/);
              if (t && +t[1]) o.q = `${t[1]}-${t[2]}-${t[3]} ${t[4]}`;
            }
          }
          if (z[0x8825]) {
            const g = ifd(b + u4(z[0x8825] + 8));
            if (g[2] && g[4]) {
              const f = (e, r) => {
                  const [a, m, c] = rz(e);
                  return (a + m / 60 + c / 3600) * (/[SW]/.test(txt(r)) ? -1 : 1);
                },
                la = f(g[2], g[1]),
                lo = f(g[4], g[3]);
              if (isFinite(la) && isFinite(lo) && (la || lo)) {
                o.la = la;
                o.lo = lo;
              }
            }
          }
          return o;
        }
        if ((m & 0xff00) != 0xff00 || m == 0xffda) break;
        p += 2 + n;
      }
    } catch {}
    return o;
  }
  const posizione = () =>
    new Promise((ok) => {
      if (!navigator.geolocation) return ok(null);
      const t = setTimeout(() => ok(null), 9000),
        f = (x) => {
          clearTimeout(t);
          ok(x);
        };
      try {
        navigator.geolocation.getCurrentPosition(
          (p) => f({ la: p.coords.latitude, lo: p.coords.longitude, ac: Math.round(p.coords.accuracy) }),
          () => f(null),
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
        );
      } catch {
        f(null);
      }
    });
  const adesso = () => {
    const d = new Date();
    return giorno(0) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };
  const quando = (q) => it(q.slice(0, 10)) + " alle " + q.slice(11);
  const grd = (x, p, n) => Math.abs(x).toFixed(5) + "° " + (x < 0 ? n : p);
  const info = (f) => [
    f.q
      ? "Scattata il " + quando(f.q) + (f.qm ? " (data inserita a mano)" : "")
      : "Data di scatto non disponibile" + (f.ag ? ", aggiunta il " + quando(f.ag) : ""),
    f.la != null
      ? `Coordinate ${grd(f.la, "N", "S")}, ${grd(f.lo, "E", "O")}` + (f.ac ? ` (± ${f.ac} m)` : "") + (f.gm ? " (inserite a mano)" : "")
      : "Coordinate non disponibili",
  ];
  // la fascia con i dati sta sotto l'immagine, dentro il file: segue la foto ovunque vada
  async function timbra(b, righe) {
    const u = URL.createObjectURL(b);
    try {
      const i = new Image();
      i.src = u;
      await i.decode();
      const w = i.naturalWidth,
        c = document.createElement("canvas"),
        x = c.getContext("2d");
      let z = Math.max(16, Math.round(w / 32));
      const font = () => (x.font = `600 ${z}px Inter,system-ui,sans-serif`);
      font();
      const mx = Math.max(...righe.map((t) => x.measureText(t).width));
      if (mx > w * 0.95) {
        z = Math.floor((z * w * 0.95) / mx);
      }
      const h = Math.round(z * 1.45),
        pad = Math.round(z * 0.6);
      c.width = w;
      c.height = i.naturalHeight + pad * 2 + h * righe.length;
      x.fillStyle = "#10234a";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(i, 0, 0);
      x.fillStyle = "#fff";
      font();
      x.textBaseline = "middle";
      righe.forEach((t, k) => x.fillText(t, w * 0.025, i.naturalHeight + pad + h * (k + 0.5)));
      return await new Promise((ok, no) => c.toBlob((q) => (q ? ok(q) : no()), "image/jpeg", 0.82));
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  async function rifai(f) {
    const o = await ctx.foto.leggi(f.id + "_o");
    if (!o) return;
    const b = await timbra(o, [...info(f), S.cn]);
    await ctx.foto.scrivi(f.id, b);
    const u = URLF.get(f.id);
    URLF.set(f.id, URL.createObjectURL(b));
    if (u) URL.revokeObjectURL(u);
  }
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
  const via_f = (a) =>
    (a || []).forEach((f) => {
      const u = URLF.get(f.id);
      if (u) URL.revokeObjectURL(u);
      URLF.delete(f.id);
      ctx.foto.elimina(f.id);
    });
  const mini = (f, az, n) =>
    `<figure><button class="ap" ${az} aria-label="Apri ${E(n || "foto")}"><img data-ph="${f.id}" ${URLF.has(f.id) ? `src="${URLF.get(f.id)}"` : ""} alt="${E(f.d || n || "Foto")}"></button><figcaption>${n || f.d ? `<b>${E([n, f.d].filter(Boolean).join(". "))}</b><br>` : ""}${info(f).map(E).join("<br>")}</figcaption></figure>`;
  const foto = (p, a, t = "") =>
    `${t ? `<p style="font-size:14px;font-weight:600;margin-top:14px">${t}</p>` : ""}<div class="fo">${(a || []).map((f, i) => mini(f, `data-of="${p}.${i}"`, "")).join("")}</div><div class="fo"><label class="agg"><span style="margin:0">Scatta foto</span><input type="file" accept="image/*" capture="environment" id="af.${p}" data-af="${p}" data-modo="s"></label><label class="agg"><span style="margin:0">Aggiungi foto</span><input type="file" accept="image/*" multiple id="ag.${p}" data-af="${p}" data-modo="g"></label></div>`;
  const ferme = (a, n = "") =>
    a?.length
      ? `<div class="fo">${a.map((f) => mini(f, `data-solo="${f.id}" data-t="${E([f.d, ...info(f)].filter(Boolean).join(". "))}"`, f.n ? "Foto " + f.n : n)).join("")}</div>`
      : "";
  function apriF(p, solo, t) {
    const d = $("dlg"),
      f = p ? leggi(p) : { id: solo, d: t };
    let cambia = false;
    d.innerHTML = `<img data-ph="${f.id}" alt="${E(f.d || "Foto")}">${p ? `<p class="mut" id="dinf" style="margin-top:10px">${info(f).map(E).join("<br>")}</p><label>Didascalia<input id="did" value="${E(f.d || "")}" placeholder="es. lato nord, terzo piano"></label>${!f.q || f.qm ? `<label>Data e ora dello scatto<input type="datetime-local" id="dq" value="${f.q ? f.q.replace(" ", "T") : ""}"></label>` : ""}${f.la == null || f.gm ? `<label>Coordinate, copiate da una mappa<input id="dg" value="${f.la != null ? f.la + ", " + f.lo : ""}" placeholder="45.07031, 7.68686"></label><p class="mut rosso" id="dge" role="status"></p><p class="mut">Se manca la posizione, consenti a SafetyTrader di usarla nelle impostazioni del browser.</p>` : ""}` : `<p style="margin-top:10px">${E(t)}</p>`}<div class="act"><button class="b pieno" id="dok">Chiudi</button>${p ? '<button class="b" id="del">Elimina foto</button>' : ""}</div>`;
    $("dok").onclick = () => d.close();
    if (p) {
      $("did").oninput = (e) => {
        f.d = e.target.value;
        salva();
      };
      if ($("dq"))
        $("dq").onchange = (e) => {
          const x = e.target.value;
          if (x) {
            f.q = x.slice(0, 16).replace("T", " ");
            f.qm = 1;
          } else {
            delete f.q;
            delete f.qm;
          }
          cambia = true;
          $("dinf").innerHTML = info(f).map(E).join("<br>");
          salva();
        };
      if ($("dg"))
        $("dg").onchange = (e) => {
          const x = e.target.value.trim(),
            m = x.replace(/^(-?\d+),(\d{2,})[,;\s]+(-?\d+),(\d{2,})$/, "$1.$2,$3.$4").match(/^(-?\d+\.\d{2,})[,;\s]+(-?\d+\.\d{2,})$/),
            ok = m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180;
          $("dge").textContent = x && !ok ? "Servono due numeri con i decimali, per esempio 45.07031, 7.68686" : "";
          if (ok) {
            f.la = +m[1];
            f.lo = +m[2];
            f.gm = 1;
          } else {
            delete f.la;
            delete f.lo;
            delete f.gm;
          }
          cambia = true;
          $("dinf").innerHTML = info(f).map(E).join("<br>");
          salva();
        };
      $("del").onclick = () => {
        const k = p.split("."),
          i = +k.pop(),
          a = leggi(k.join("."));
        cambia = false;
        via_f(a.splice(i, 1));
        d.close();
      };
    }
    d.onclose = async () => {
      if (cambia)
        try {
          await rifai(f);
        } catch {}
      if (p) mostra();
    };
    d.showModal();
    idrata();
  }
  async function prendi(p, files, modo) {
    if (!files.length) return;
    let no = 0;
    const v = V(),
      dove = leggi(p) || (metti(p, []), leggi(p)),
      pos = modo == "s" ? posizione() : null;
    $("conta").textContent = modo == "s" ? "Salvo la foto e cerco la posizione…" : "Salvo le foto…";
    for (const x of files)
      try {
        const e = await exif(x),
          b = await riduci(x),
          id = ctx.foto.nuovo(v.id),
          f = { id, d: "", ag: adesso(), o: modo };
        if (modo == "s") {
          f.q = f.ag;
          const g = (await pos) || (e.la != null ? { la: e.la, lo: e.lo } : null);
          if (g) Object.assign(f, g);
        } else {
          if (e.q) f.q = e.q;
          if (e.la != null) {
            f.la = e.la;
            f.lo = e.lo;
          }
        }
        const t = await timbra(b, [...info(f), S.cn]);
        URLF.set(id, URL.createObjectURL(t));
        try {
          await ctx.foto.scrivi(id + "_o", b);
          await ctx.foto.scrivi(id, t);
        } catch {
          no = 2;
        }
        dove.push(f);
      } catch {
        no = 1;
      }
    mostra();
    if (no) {
      const d = $("dlg");
      d.onclose = null;
      d.innerHTML = `<p role="alert">${no == 1 ? "Una foto non si è aperta: prova con un'altra." : "Archivio pieno o non disponibile: la foto si vede ora ma non resta salvata."}</p><div class="act"><button class="b pieno" id="dok">Chiudi</button></div>`;
      $("dok").onclick = () => d.close();
      d.showModal();
    }
  }
  // ---- prossima settimana: attività previste e interferenze tra loro, separate dalle attività in corso
  const GS = ["lun", "mar", "mer", "gio", "ven", "sab"],
    lunedi = (v) => {
      const d = new Date(v.d + "T12:00");
      return giorno((8 - d.getDay()) % 7 || 7, d);
    };
  const sett = (v) => {
    const l = lunedi(v);
    return `dal ${it(l)} al ${it(giorno(5, l + "T12:00"))}`;
  };
  const ggT = (g) => {
    const x = [0, 1, 2, 3, 4, 5].filter((i) => g[i]);
    if (!x.length) return "giorni da definire";
    return x.length > 2 && x.at(-1) - x[0] == x.length - 1 ? `da ${GS[x[0]]} a ${GS[x.at(-1)]}` : x.map((i) => GS[i]).join(", ");
  };
  // [prima attività, seconda attività, rischio, misura proposta]; null = qualunque lavoro nella stessa zona

  const zn = (z) =>
      (z || "")
        .toLowerCase()
        .replace(/[^a-z0-9àèéìòù]+/g, " ")
        .trim(),
    stessa = (a, b) => {
      const x = zn(a),
        y = zn(b);
      return !x || !y
        ? "zona da precisare"
        : (" " + x + " ").includes(" " + y + " ")
          ? a
          : (" " + y + " ").includes(" " + x + " ")
            ? b
            : "";
    };
  function interf(v) {
    const P = v.pros.filter((x) => x.t.trim()),
      o = [];
    P.forEach((a, i) =>
      P.slice(i + 1).forEach((b) => {
        const g = a.g.map((x, k) => x && b.g[k]),
          z = stessa(a.z, b.z);
        if (!g.some(Boolean) || !z) return;
        const A = a.t.toLowerCase(),
          B = b.t.toLowerCase(),
          q = REG.find(([x, y]) => (x.test(A) && (!y || y.test(B))) || (x.test(B) && (!y || y.test(A))));
        const k = a.k + "_" + b.k;
        o.push({
          k,
          a,
          b,
          g,
          z,
          r: q ? q[2] : "Due squadre nella stessa zona negli stessi giorni.",
          p: q ? q[3] : "Zone o orari separati, percorsi liberi e un referente per squadra.",
          s: v.int?.[k],
        });
      }),
    );
    return o;
  }
  // ---- viste
  const inp = (p, val, l, x = "") => `<label>${l}<input id="${p}" data-b="${p}" value="${E(val)}" ${x}></label>`;
  const area = (p, val, l, x = "") => `<label>${l}<textarea id="${p}" data-b="${p}" rows="2" ${x}>${E(val)}</textarea></label>`;
  const chk = (p, val, l) =>
    `<label class="chk"><input type="checkbox" id="${p}" data-b="${p}" data-rr ${val ? "checked" : ""}><span>${l}</span></label>`;
  const sel = (p, val, l, o) =>
    `<label>${l}<select id="${p}" data-b="${p}" data-rr>${o.map(([k, n]) => `<option value="${E(k)}" ${String(k) == String(val) ? "selected" : ""}>${E(n)}</option>`).join("")}</select></label>`;
  const impO = (v, x) => {
    const a = v.imp.filter((i) => i.p && i.n).map((i) => [i.n, i.n]);
    if (x && !a.some((b) => b[0] == x)) a.unshift([x, x]);
    return [["", "Scegli impresa"], ...a];
  };
  const btn = (az, t, k = "") => `<button class="b ${k}" id="z${az.replace(/\W/g, "_")}" data-z="${az}">${t}</button>`;
  const notaF = (np, x) =>
    area(np + ".t", x?.t || "", "Nota", 'placeholder="Descrivi il fatto: chi, dove, quale mezzo"') + foto(np + ".ph", x?.ph);
  const cseQui = (v) => v.part.some((p) => p.p && eCse(p));
  const formR = (p, r, v, np = p) =>
    `<div class="ril">${np ? notaF(np, leggi(np)) : ""}${area(p + ".p", r.p, "Prescrizione")}<div class="two">${sel(
      p + ".g",
      r.g,
      "Gravità proposta",
      [1, 2, 3, 4].map((g) => [g, G[g]]),
    )}${inp(p + ".s", r.s, "Entro", 'type="date"')}</div>${sel(p + ".i", r.i, "Impresa", impO(v, r.i))}${chk(p + ".f", r.f, "Risolto durante il sopralluogo")}${r.f ? inp(p + ".m", r.m, "Come è stato risolto") + foto(p + ".ph2", r.ph2, "Foto del ripristino") : ""}${r.g == 4 && !r.f ? chk(p + ".so", r.so, "Lavorazione sospesa (art. 92, c. 1, lett. f)") + (r.so ? inp(p + ".h", r.h, "Ora della sospensione", 'type="time"') + (cseQui(v) ? "" : inp(p + ".q", r.q || "", "CSE non presente: chi ha deciso e come", 'placeholder="es. il CSE, per telefono alle 10:35"')) : "") : ""}</div>`;
  const interfV = (v) => {
    const I = interf(v),
      n = v.pros.filter((x) => x.t.trim()).length;
    return n < 2
      ? '<p class="mut">Con almeno due attività previste compaiono qui le possibili interferenze.</p>'
      : `<h3>Possibili interferenze (${I.length})</h3>${I.length ? '<p class="mut">Stessa zona e stessi giorni. Per ognuna decidi la misura oppure segna che non interferisce.</p>' : '<p class="mut">Nessuna: zone o giorni sono diversi.</p>'}${I.map(
          (x) =>
            `<div class="q"><p><b>${E(x.a.t)}</b>${x.a.i ? ` (${E(x.a.i)})` : ""} e <b>${E(x.b.t)}</b>${x.b.i ? ` (${E(x.b.i)})` : ""}</p><p class="mut">${E(x.z)}, ${ggT(x.g)}</p><p style="margin:4px 0 10px">${E(x.r)}</p><div class="seg tre">${[
              ["s", "Interferenza", "n"],
              ["n", "Non interferisce", "s"],
            ]
              .map(
                ([k, t, c]) =>
                  `<button class="${c}" id="if${x.k}${k}" data-z="intf.${x.k}.${k}" aria-pressed="${x.s?.e == k}">${t}</button>`,
              )
              .join("")}</div>${x.s?.e == "s" ? area(`int.${x.k}.m`, x.s.m, "Misura concordata") : ""}</div>`,
        ).join("")}`;
  };
  const VI = [
    function (v) {
      const pr = S.v[S.v.indexOf(v) - 1];
      return `${pr && riapribile(pr) ? `<div class="manca"><b>Il verbale N° ${pr.n} non risulta inviato.</b> Puoi ancora correggerlo.<div class="act" style="margin:8px 0 0">${btn("riapri." + (S.i - 1), `Riapri il N° ${pr.n} per correggere`)}</div></div>` : ""}<h2>Dati e presenti</h2><p class="mut" style="margin-top:6px">${E(S.cn)}</p>${inp("d", v.d, "Data", 'type="date"')}<div class="two">${inp("oi", v.oi || "", "Ora di inizio", 'type="time"')}${inp("of", v.of || "", "Ora di fine", 'type="time"')}</div><div id="mt">${meteoV(v)}</div>
 <h3>Partecipanti</h3><p class="mut">Spunta chi è presente. I nomi restano in elenco per tutti i verbali.</p>${GR.map((g, k) => `<p style="margin-top:16px;font-weight:600">${g}</p>` + v.part.map((p, i) => (p.g != k ? "" : edp == p.id ? `<div class="card sel">${inp(`S.rub.${i}.n`, p.n, "Nome")}${inp(`S.rub.${i}.r`, p.r, "Ruolo e azienda")}<div class="act">${btn("fatto", "Fatto", "pieno")}${btn("delpart." + i, "Elimina dall'elenco")}</div></div>` : `<div class="riga">${chk(`part.${i}.p`, p.p, E(p.n || "Senza nome") + (p.r ? `<br><span class="mut">${E(p.r)}</span>` : ""))}<button class="mod" id="mo${p.id}" data-z="edita.${p.id}" aria-label="Modifica ${E(p.n)}">Modifica</button></div>`)).join("") + `<details><summary class="mut">Aggiungi persona</summary><div class="two"><label>Nome<input id="pn${k}"></label><label>Ruolo e azienda<input id="pr${k}" placeholder="${["es. RUP", "es. CSE, Assistente CSE", "es. Capocantiere, Impresa Rossi"][k]}"></label></div><div class="act">${btn("addpart." + k, "Aggiungi")}</div></details>`).join("")}
 <h3>Imprese presenti</h3><p class="mut">Metti solo la spunta: l\'elenco è quello delle imprese del cantiere. Se ne manca una, la aggiungi sotto.</p>${S.db.length ? `<label>Impresa affidataria<select id="aff"><option value="">Da scegliere</option>${S.db.map((d) => `<option value="${E(d.id)}" ${d.id == S.aff ? "selected" : ""}>${E(d.n)}</option>`).join("")}</select></label>` : '<p style="margin-top:10px">Nessuna impresa nel cantiere: aggiungile da SafetyTrader o qui sotto.</p>'}${v.imp.map((I, i) => (edp == I.id ? `<div class="card sel">${inp(`S.db.${i}.n`, I.n, "Nome")}<div class="act">${btn("fatto", "Fatto", "pieno")}${btn("deldb." + i, "Elimina dall'elenco")}</div></div>` : `<div class="card"><div class="hdi">${chk(`imp.${i}.p`, I.p, `<b>${E(I.n)}</b><br><span class="mut">${E(I.ru || "")}${I.man ? ", aggiunta a mano" : ""}</span>`)}${I.man ? `<button class="mod" id="mo${I.id}" data-z="edita.${I.id}" aria-label="Modifica ${E(I.n)}">Modifica</button>` : ""}</div></div>`)).join("")}
 <details><summary class="mut">Aggiungi impresa a mano</summary><label>Nome<input id="in"></label><label>Ruolo<select id="ir"><option>Subappaltatrice</option><option>Affidataria</option><option>Lavoratore autonomo</option><option>Fornitore</option></select></label><label class="chk"><input type="checkbox" id="iril"><span>Crea anche un rilievo: non risulta tra le imprese del cantiere</span></label><div class="act">${btn("addimp", "Aggiungi")}</div></details>${msg ? `<p role="status">${E(msg)}</p>` : ""}`;
    },
    function (v) {
      const A = v.att[apri];
      return `<h2>Attività in corso</h2><p class="mut">Una scheda per ogni lavorazione vista in cantiere. Nelle foto evita volti e documenti.</p>${v.att
        .map((a, i) =>
          i == apri
            ? `<div class="card sel">${area(`att.${i}.t`, a.t, "Che cosa si sta facendo", 'placeholder="es. ponteggio, scavo, getto solaio" data-att')}<div class="two">${inp(`att.${i}.z`, a.z, "Zona", 'placeholder="es. Edificio B, piano 1"')}${sel(`att.${i}.i`, a.i, "Impresa", impO(v, a.i))}</div>${foto(`att.${i}.ph`, a.ph, "Foto dell'attività")}<p class="mut" id="ric" aria-live="polite" style="margin-top:12px"></p><div id="chips"></div><details id="tutte"><summary>Tutte le lavorazioni (${L.length})</summary><label for="cerca">Cerca<input id="cerca" type="search" placeholder="es. guaina, gru, amianto"></label><div id="lista"></div></details><div id="dom"></div><div class="act">${btn("chiudi", "Chiudi scheda")}${btn("delatt." + i, "Elimina")}</div></div>`
            : (() => {
                const q = Q(a),
                  f = q.filter((x) => a.a[x.id]).length,
                  n = q.filter((x) => a.a[x.id] == "n").length;
                return `<button class="vo" data-z="apri.${i}" id="ap${i}"><b>${E([a.z, a.t || "Senza descrizione"].filter(Boolean).join(": "))}</b><span class="mut">${E(a.i || "Impresa da scegliere")} · ${f} di ${q.length} risposte${n ? ` · <span class="rosso">${pl(n, "rilievo", "rilievi")}</span>` : ""}</span></button>`;
              })(),
        )
        .join("")}
 <div class="act">${btn("addatt", "Aggiungi attività", v.att.length ? "" : "pieno")}</div>`;
    },
    function (v) {
      const I = interf(v),
        zone = [...new Set([...v.pros, ...v.att].map((x) => x.z).filter(Boolean))];
      return `<h2>Attività prossima settimana</h2><p class="mut">Attività previste ${sett(v)}. Servono solo a trovare le interferenze: non toccano le attività in corso.</p><datalist id="zone">${zone.map((z) => `<option value="${E(z)}">`).join("")}</datalist>
 ${v.pros.map((x, i) => `<div class="card">${inp(`pros.${i}.t`, x.t, "Attività prevista", 'placeholder="es. getto solaio" data-pr')}<div class="two">${inp(`pros.${i}.z`, x.z, "Zona", 'placeholder="es. Edificio B" list="zone" data-pr')}${sel(`pros.${i}.i`, x.i, "Impresa", [["", "Scegli impresa"], ...[...new Set([...S.db.map((d) => d.n), x.i].filter(Boolean))].map((n) => [n, n])])}</div><div class="gg" role="group" aria-label="Giorni">${GS.map((d, k) => `<button id="gg${i}_${k}" data-z="gio.${i}.${k}" aria-pressed="${!!x.g[k]}">${d}</button>`).join("")}</div><div class="act" style="margin:12px 0 0">${btn("delpros." + i, "Elimina")}</div></div>`).join("")}
 <div class="act">${btn("addpros", "Aggiungi attività prevista", v.pros.length ? "" : "pieno")}</div><div id="intf">${interfV(v)}</div>`;
    },
    function (v) {
      const c = calc(v),
        si = c.P.filter((p) => p.tipo == "Verifica positiva" && p.man === undefined),
        ve = c.P.filter((p) => p.tipo == "Da vedere");
      return `<h2>Argomenti trattati</h2>
 <h3>Rimasti aperti (${c.pa.length})</h3><p class="mut">Tornano da soli dai verbali precedenti.</p>${
   c.pa
     .map((p) => {
       const d = v.pa[p.id] || {},
         t = gg(p.d, v.d),
         sc = p.s ? gg(p.s, v.d) : 0;
       return `<div class="q"><p><b>${E(p.t)}</b></p><p class="mut">Verbale ${p.n} del ${it(p.d)} · ${E(p.i || "")} · aperto da ${pl(t, "giorno", "giorni")}${p.s ? (sc > 0 ? ` · <span class="rosso">scaduto da ${pl(sc, "giorno", "giorni")}</span>` : ` · entro ${it(p.s)}`) : ""}</p>${ferme(p.ph, "Prima")}<div class="seg tre" style="margin-top:10px">${[
         ["c", "Risolto", "s"],
         ["a", "Ancora aperto", "n"],
       ]
         .map(([k, n, cl]) => `<button class="${cl}" id="pa${p.id}${k}" data-z="pa.${p.id}.${k}" aria-pressed="${d.e == k}">${n}</button>`)
         .join(
           "",
         )}</div>${d.e ? inp(`pa.${p.id}.m`, d.m, d.e == "c" ? "Come è stato risolto" : "Nota (facoltativa)") + foto(`pa.${p.id}.ph`, d.ph, d.e == "c" ? "Foto del ripristino" : "Foto di oggi") + (d.e == "a" && p.g >= 2 ? inp(`pa.${p.id}.s`, d.s || "", "Nuova scadenza", 'type="date"') : "") : ""}${p.so ? '<p class="mut" style="margin-top:8px">Lavorazione sospesa: riprende solo dopo la verifica dell\'adeguamento.</p>' : ""}${d.e == "a" && sc > 0 && p.g >= 3 ? '<p class="mut" style="margin-top:8px">Grave e scaduto: il CSE valuta la contestazione scritta all\'appaltatore e all\'impresa interessata, poi la segnalazione al committente. Se il committente non interviene e non lo motiva, il CSE lo comunica ad ASL e Ispettorato (art. 92, c. 1, lett. e).</p>' : ""}</div>`;
     })
     .join("") || '<p style="padding:10px 0">Nessuno.</p>'
 }
 <h3>Rilievi e richieste di oggi (${c.ri.length})</h3>${
   c.ri
     .map(
       (p) =>
         `<div class="q"><p class="mut">${p.tipo}${p.dove ? " · " + E(p.dove) : ""}</p>${
           p.man !== undefined
             ? area(`arg.${p.man}.t`, v.arg[p.man].t, "Testo") +
               sel(
                 `arg.${p.man}.tipo`,
                 p.tipo,
                 "Tipo di argomento",
                 TIPI.map((t) => [t, t]),
               ) +
               foto(p.path + ".ph", p.ph)
             : `<p><b>${E(p.t)}</b></p>`
         }<details ${p.man !== undefined || p.r.g == 4 || p.r.f ? "open" : ""}><summary><span class="${p.r.g >= 3 ? "rosso" : ""}">${G[p.r.g]}, ${p.r.f ? "risolto" : "entro " + it(p.r.s)}</span></summary>${formR(p.path, p.r, v, p.np || "")}</details>${p.man !== undefined ? `<div class="act">${btn("delarg." + p.man, "Elimina")}</div>` : ""}</div>`,
     )
     .join("") || '<p style="padding:10px 0">Nessuno.</p>'
 }
 ${v.arg.some((a) => a.r == null) ? "<h3>Altri argomenti</h3>" : ""}${v.arg
   .map((a, i) =>
     a.r
       ? ""
       : `<div class="q">${area(`arg.${i}.t`, a.t, "Testo")}${sel(
           `arg.${i}.tipo`,
           a.tipo,
           "Tipo di argomento",
           TIPI.map((t) => [t, t]),
         )}${foto(`arg.${i}.ph`, a.ph)}<div class="act">${btn("delarg." + i, "Elimina")}</div></div>`,
   )
   .join("")}
 <h3>Aggiungi a mano</h3><div class="act">${btn("maestr", "Controllo maestranze")}${TIPI.map((t, i) => btn("addarg." + i, t)).join("")}</div>
 <details><summary>Da vedere al prossimo sopralluogo (${ve.length})</summary>${ve.map((p) => `<p class="riga">${E(p.dove)}: ${E(p.t)}</p>`).join("")}</details><details><summary>Verifiche positive (${si.length})</summary>${si.map((p) => `<p class="riga">${E(p.dove)}: ${E(p.t)}</p>`).join("")}</details>`;
    },
    function (v) {
      const c = calc(v);
      return `<h2>Riepilogo</h2><p class="mut">Calcolato da domande, rilievi e punti aperti. Il CSE può cambiarlo. La motivazione è facoltativa.</p>${c.R.map(
        (r, i) =>
          `<div class="rie"><div class="t"><span>${r.t}</span><b class="${(i == 0 ? r.v == "No" : /^Sì/.test(r.v)) ? "rosso" : ""}">${r.v || "Incompleto"}</b></div>${r.w ? `<p class="mut">${r.w}</p>` : ""}${sel(
            `rie.${i}.v`,
            v.rie[i].v || "",
            "Decisione del CSE",
            [
              ["", r.c ? "Come calcolato: " + r.c : "Da decidere"],
              ["Sì", "Sì"],
              ["No", "No"],
            ],
          )}${r.div ? `<p class="mut">Diverso da quanto risulta dai rilievi (${r.c}). Puoi firmare lo stesso.</p>` : ""}${v.rie[i].v || r.m ? area(`rie.${i}.m`, r.m, "Motivazione (facoltativa)") : ""}</div>`,
      ).join("")}
 <div class="rie">${sel("psc", v.psc, "Oltre a questo verbale, serve una revisione del PSC?", [
   ["", "Da decidere"],
   ["Sì", "Sì"],
   ["No", "No"],
 ])}${v.psc == "Sì" ? area("pscm", v.pscm, "Che cosa va rivisto") : ""}${((q) => (q.length ? `<p class="mut"><b>Controlli su pericoli gravi non verificati (${q.length}):</b> ${q.map((x) => E(aff(x.q[0]))).join("; ")}.</p>` : ""))(v.att.flatMap((A) => Q(A).filter((x) => x.q[2] == 4 && (!A.a[x.id] || A.a[x.id] == "v"))))}</div>
 <h2>Prossima riunione</h2><div class="two">${inp("nx.d", v.nx.d, "Data", 'type="date"')}${inp("nx.l", v.nx.l, "Luogo")}</div>${area("nx.o", v.nx.o, "Ordine del giorno")}<div class="act">${btn("odg", "Inserisci i punti aperti")}</div>`;
    },
    function (v) {
      const em = v.stato != "bozza",
        c = em ? null : calc(v),
        n = em ? 0 : c.bl.length;
      return `<h2>Firme</h2>${em ? '<p class="mut">Il testo è bloccato. Tocca «Firma» e passa il dispositivo a chi deve firmare. Il testo è nella scheda Verbale.</p>' : n ? `<div class="manca" id="blocchi" tabindex="-1"><b>Prima di firmare (${n})</b><ul>${c.bl.map((b) => `<li>${E(b)}</li>`).join("")}</ul></div>` : '<p class="mut">Il verbale è completo. Alla prima firma il testo si blocca. Finché non registri l’invio puoi riaprirlo per correggerlo, ma le firme vanno rifatte. Per rileggerlo apri Anteprima.</p>'}
 ${(() => {
   const f = firme(v),
     riga = (p, nota) => {
       const x = v.fi[p.id],
         si = f.ok(p);
       return `<div class="rie"><div class="t"><span><b style="font-size:16px">${E(p.n)}</b><br><span class="mut">${E(p.r || "")}${si ? `${p.r ? ". " : ""}${it(x.d)}${x.h ? " alle " + x.h : ""}${x.m ? ". " + E(x.m) : ""}` : nota ? `${p.r ? ". " : ""}${nota}` : ""}</span></span>${si ? `<b class="verde" style="font-size:16px">${x.inv ? "Trasmesso" : "Firmato"}</b>` : v.inv ? '<span class="mut">Non firmato</span>' : `<button class="b ${nota != "Facoltativa" && !n ? "pieno" : ""}" id="zfirma_${p.id}" data-z="firma.${p.id}">Firma</button>`}</div>${x?.s ? `<div class="sig">${firmaSvg(x.s, "Firma di " + x.n)}</div>` : ""}</div>`;
     };
   return `<h3>Coordinamento</h3>${f.coord.map((p) => riga(p, "Obbligatoria")).join("") || '<p class="mut">Nessun CSE o assistente tra i presenti. Segnalo nella scheda Dati: nel ruolo deve comparire «CSE».</p>'}
  <h3>Impresa</h3>${f.im.map((p) => riga(p, f.imOk || f.imNo ? "Facoltativa" : f.im.length > 1 ? "Basta una firma per l’impresa" : "Obbligatoria")).join("")}${f.imNo ? `<div class="manca">${f.imNo.t == "rifiuta" ? "L’impresa ha rifiutato di firmare" : f.im.length ? "L’impresa non è più presente" : "Nessuno dell’impresa è segnato tra i presenti"}${f.imNo.m ? ": " + E(f.imNo.m) : ""}. Il verbale si invia con la sola firma del CSE o dell’assistente.${v.im && !v.inv ? `<div class="act" style="margin:8px 0 0">${btn("imsi", "Annulla, l’impresa firma")}</div>` : ""}</div>` : ""}
  ${em && !v.inv ? `<div class="act">${!f.imOk && !f.imNo ? btn("imno", "L’impresa non c’è o non firma") : ""}${!f.imOk ? btn("firma.altro", "Firma un’altra persona dell’impresa") : ""}</div>` : ""}
  ${f.alt.length ? `<h3>Altri presenti</h3>${f.alt.map((p) => riga(p, "Facoltativa")).join("")}` : ""}
  ${em ? `<h3>Invio</h3>${v.inv ? `<p>Inviato il ${it(v.inv.d)} alle ${v.inv.h} a ${E(v.inv.a)}. ${E(v.inv.c)}.</p>` : pronto(f) ? `<p class="mut">${f.imOk ? "Il verbale è firmato: puoi inviarlo." : "L’impresa non ha firmato: conserva la ricevuta dell’invio."}</p><div class="act">${btn("invia", "Invia il verbale", "pieno")}</div>` : `<p class="mut">Per inviare manca ancora: ${E(f.manca.join(", "))}.${f.imOk || f.imNo ? "" : " Se l’impresa non c’è o rifiuta, segnalo qui sopra."}</p>`}` : ""}
  ${em && f.unCoord && !f.cseFirma ? '<p class="mut">Ha firmato solo l’assistente: fai convalidare il verbale dal CSE nominato, per iscritto.</p>' : ""}${em && f.unCoord && !f.cseFirma && JSON.stringify(v.doc).includes("Lavorazione fermata") ? '<p class="manca">Il verbale contiene una sospensione e ha firmato solo l’assistente. La sospensione spetta al CSE nominato: fatti confermare per iscritto.</p>' : ""}`;
 })()}
 <div class="act">${btn("copia", "Copia il testo")}${em && S.i == S.v.length - 1 ? btn("nuovo", "Nuovo sopralluogo", "pieno") : ""}${riapribile(v) ? btn("riapri", "Riapri per correggere") : ""}${em || v.riap ? "" : btn("elimina", "Elimina bozza")}</div><p class="mut" role="status">${E(msg)}</p>`;
    },
    function (v) {
      const em = v.stato != "bozza",
        D = em ? v.doc : documento(v),
        n = em ? 0 : calc(v).bl.length,
        h = testaDoc(v);
      return `<p class="mut" style="margin-top:20px">${em ? (riapribile(v) ? "Testo bloccato dalla firma. Finché non registri l’invio puoi riaprirlo per correggerlo." : "Testo bloccato: non si modifica più.") : n ? `Bozza: ${pl(n, "punto da completare", "punti da completare")} prima di firmare. L’elenco è nella scheda Firma.` : "Bozza completa: puoi firmarla nella scheda Firma."}</p><div class="act">${btn("esporta", "Esporta PDF", "pieno")}${riapribile(v) ? btn("riapri", "Riapri per correggere") : ""}${em && v.hd ? "" : btn("testata", h.n || h.logo ? "Modifica intestazione" : "Aggiungi logo e intestazione")}${btn("copia", "Copia il testo")}</div><p class="mut" id="esito" role="status">${E(msg)}</p>${foglio(v, D)}`;
    },
  ];
  // ---- firma con il dito: tratti salvati come punti su un foglio 600x300, sempre nitidi
  const trac = (p) => (p.length == 1 ? `M${p[0]}h.1` : "M" + p.map((q) => q.join(" ")).join("L"));
  const firmaSvg = (s, t) =>
    `<svg viewBox="0 0 600 300" role="img" aria-label="${E(t)}">${s.map((p) => `<path d="${trac(p)}"/>`).join("")}</svg>`;
  // ---- anteprima e PDF: stessa struttura, stessi dati
  const COL = ["", "#4c5a73", "#7a5c00", "#b34700", "#c3221b"],
    BL = "#10234a";
  // inquadra i tratti, senza ingrandire troppo una firma piccola
  const quadro = (s) => {
    const p = s.flat(),
      X = p.map((q) => q[0]),
      Y = p.map((q) => q[1]),
      x = Math.min(...X),
      y = Math.min(...Y),
      w = Math.max(200, Math.max(...X) - x) + 24,
      h = Math.max(100, Math.max(...Y) - y) + 24;
    return [x - 12, y - 12, w, h].map(Math.round);
  };
  const maiu = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
  function firmeDati(v) {
    const f = firme(v);
    return {
      r: [...f.coord, ...f.im, ...f.alt]
        .filter((p) => f.ok(p) || f.coord.includes(p) || (f.im.includes(p) && !f.imOk && !f.imNo && f.im.length == 1))
        .map((p) => {
          const x = v.fi[p.id];
          return {
            n: p.n,
            r: p.r,
            s: x?.s,
            q: f.ok(p) ? `${x.inv ? "Trasmesso" : "Firmato"} il ${it(x.d)}${x.h ? " alle " + x.h : ""}` : "Da firmare",
            m: f.ok(p) && x.m ? "Nota: " + punto(x.m) : "",
          };
        }),
      t: [
        f.imNo &&
          (f.imNo.t == "rifiuta" ? "L’impresa ha rifiutato di firmare" : "Impresa non presente alla firma") +
            (f.imNo.m ? ": " + punto(f.imNo.m) : "."),
        v.inv && `Inviato il ${it(v.inv.d)} alle ${v.inv.h} a ${v.inv.a}. ${punto(v.inv.c)}`,
      ].filter(Boolean),
    };
  }
  const cella = (c) => {
    const [a, ...b] = c.split("\n");
    return b.length ? `<b>${E(a)}</b>${b.map((x) => `<small>${E(x)}</small>`).join("")}` : E(a);
  };
  // colore dell'esito: rosso se c'è un problema, verde se va bene, grigio se è neutro
  const esito = (r, c) => {
    const [a] = c.split("\n");
    return /^Ancora aperto/.test(a)
      ? "#b34700"
      : /^Risolto/.test(a)
        ? "#0b6b57"
        : /^Da decidere/.test(a)
          ? "#7a5c00"
          : /^(Sì|No)$/.test(a)
            ? /^Le imprese applicano/.test(r[0])
              ? a == "Sì"
                ? "#0b6b57"
                : "#c3221b"
              : /^(Ricorrono|Esistono)/.test(r[0])
                ? a == "No"
                  ? "#0b6b57"
                  : "#c3221b"
                : "#4c5a73"
            : "";
  };
  const lungo = (x) => x.length > 70;
  function foglio(v, D) {
    const h = testaDoc(v),
      { o, F } = blocchi(D),
      fi = firmeDati(v),
      em = v.stato != "bozza",
      eti = (t, c) => `<span class="eti" style="background:${c}">${E(t)}</span>`;
    const cel = (b, r, c, i) => {
      const e = b.th[i] == "Esito" && esito(r, c);
      if (!e) return cella(c);
      const [a, ...z] = c.split("\n");
      return eti(a, e) + z.map((x) => `<small>${E(x)}</small>`).join("");
    };
    const dati = (r) =>
      `<dl class="dati">${r.map(([l, x]) => `<div${lungo(x) ? ' class="lu"' : ""}><dt>${E(l)}</dt><dd>${E(x)}</dd></div>`).join("")}</dl>`;
    const ril = (b) => {
      const g = Object.fromEntries(b.x),
        ris = g["Risolto sul posto"];
      return `<section class="rl" style="--g:${COL[b.g]}"><b class="rn">${b.n}</b><div><div class="rlt"><p><small>${E(b.tipo)}</small><b>${E(g.Dove || "Cantiere")}</b></p><span>${eti(G[b.g], COL[b.g])}${ris ? eti("Risolto sul posto", "#0b6b57") : ""}</span></div><p>${E(g.Riscontro || "")}</p>${g.Prescrizione ? `<p><small>Prescrizione</small>${E(g.Prescrizione)}</p>` : ""}${g.Sospensione ? `<p class="sosp">${E(g.Sospensione)}</p>` : ""}${ris ? `<p><small>Come è stato risolto</small>${E(ris)}</p>` : ""}${b.f?.length ? `<div class="mf">${b.f.map((f) => `<button class="ap" data-solo="${f.id}" data-t="${E([f.d, ...info(f)].filter(Boolean).join(". "))}" aria-label="Apri foto ${f.n}"><img data-ph="${f.id}" ${URLF.has(f.id) ? `src="${URLF.get(f.id)}"` : ""} alt="Foto ${f.n}"><span>${f.n}</span></button>`).join("")}</div>` : ""}<dl class="dati">${[
        "A cura di",
        "Entro",
        "Riferimento",
      ]
        .filter((l) => g[l])
        .map((l) => `<div><dt>${l}</dt><dd>${E(g[l])}</dd></div>`)
        .join("")}</dl></div></section>`;
    };
    return `<article class="fg"><div class="fgt">${h.logo ? `<img src="${E(h.logo)}" alt="Logo">` : ""}<div>${h.n ? `<b>${E(h.n)}</b>` : ""}${h.r ? `<small>${E(h.r)}</small>` : ""}</div>${em ? "" : '<span class="boz">Bozza</span>'}</div>
 <div class="fgh"><p class="fgn">N° ${v.n}</p><div><p class="tdoc">Verbale di Coordinamento e Sopralluogo</p><small>${E(v.l)}, ${it(v.d)}</small></div></div>
 ${((s) => (s.length ? `<div class="sint">${s.map(([n, t], i) => `<p class="${n && (i == 1 || i == 2) ? "al" : ""}"><b>${n}</b>${t}</p>`).join("")}</div>` : ""))(sintesi(D))}
 ${o.map((s) => `${s.h ? `<h3><i>${s.n}</i>${E(s.h)}</h3>` : ""}${s.sub ? `<h4>${E(maiu(s.sub))}</h4>` : ""}${s.b.map((b) => (b.k == "p" ? `<p>${E(b.t)}</p>` : b.k == "kv" ? dati(b.r) : b.k == "tab" ? `<table><thead><tr>${b.th.map((t) => `<th>${E(t)}</th>`).join("")}</tr></thead><tbody>${b.r.map((r) => `<tr>${r.map((c, i) => `<td data-l="${E(b.th[i])}">${cel(b, r, c, i)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : ril(b))).join("")}`).join("")}
 <h3><i>8</i>Firme</h3><div class="fir">${fi.r.map((p) => `<div><b>${E(p.n)}</b><small>${E(p.r || "")}</small><div class="ff">${p.s ? firmaSvg(p.s, "Firma di " + p.n).replace("0 0 600 300", quadro(p.s).join(" ")) : ""}</div><small>${E(p.q)}${p.m ? "<br>" + E(p.m) : ""}</small></div>`).join("")}</div>${fi.t.map((t) => `<p>${E(t)}</p>`).join("")}
 ${F.length ? `<h3><i>A</i>Allegato fotografico</h3><div class="fo">${F.map((f) => mini(f, `data-solo="${f.id}" data-t="${E([f.d, ...info(f)].filter(Boolean).join(". "))}"`, `Foto ${f.n}, ${f.di}`)).join("")}</div>` : ""}</article>`;
  }
  async function ridotta(id) {
    const b = await ctx.foto.leggi(id);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    try {
      const i = new Image();
      i.src = u;
      await i.decode();
      const k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)),
        c = document.createElement("canvas");
      c.width = i.naturalWidth * k;
      c.height = i.naturalHeight * k;
      c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.8);
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  async function pdf(v) {
    const [M_, F_] = await Promise.all([import("pdfmake/build/pdfmake"), import("./font")]),
      pdfMake = M_.default || M_;
    const D = v.doc || documento(v),
      h = testaDoc(v),
      { o, F } = blocchi(D),
      fi = firmeDati(v),
      em = v.stato != "bozza",
      W_ = 515,
      GRI = "#4c5a73",
      LN = "#cfd8e6",
      CH = "#eef3fb",
      AR = "#ff9f1c",
      PX = F_.FONT_VERBALE;
    const car = PX ? [null, { Plex: { normal: "PlexR.ttf", bold: "PlexB.ttf", italics: "PlexR.ttf", bolditalics: "PlexB.ttf" } }, PX] : [];
    const nudo = {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 0,
        paddingRight: () => 0,
        paddingTop: () => 0,
        paddingBottom: () => 0,
      },
      pad_ = (a, b) => ({ ...nudo, paddingLeft: () => a, paddingRight: () => a, paddingTop: () => b, paddingBottom: () => b });
    const righe = {
      ...pad_(0, 5),
      paddingRight: (i, n) => (i < n.table.widths.length - 1 ? 12 : 0),
      hLineWidth: (i) => (i == 0 ? 0 : i == 1 ? 1 : 0.5),
      hLineColor: (i) => (i == 1 ? BL : LN),
    };
    const eti = (t, c) => ({
      layout: pad_(6, 2),
      table: { widths: ["auto"], body: [[{ text: t, bold: true, fontSize: 8.5, color: "#fff", fillColor: c, noWrap: true }]] },
    });
    const pic = (l, x, p = {}) => ({
      stack: [
        { text: l, color: GRI, fontSize: 8 },
        { text: x, ...p },
      ],
    });
    const cel = (c, i) => {
      const [a, ...b] = c.split("\n");
      return {
        stack: [
          { text: a, ...(b.length || (!i && !/^(Le imprese applicano|Ricorrono|Esistono|Oltre al)/.test(a)) ? { bold: true } : {}) },
          ...b.map((x) => ({ text: x, color: GRI, fontSize: 8.5, margin: [0, 1, 0, 0] })),
        ],
      };
    };
    const celE = (r, c) => {
      const e = esito(r, c),
        [a, ...b] = c.split("\n");
      return e ? { stack: [eti(a, e), ...b.map((x) => ({ text: x, color: GRI, fontSize: 8.5, margin: [0, 2, 0, 0] }))] } : cel(c, 1);
    };
    // dati in griglia: tre per riga, quelli lunghi a tutta larghezza
    const griglia = (r) => {
      const c = r.filter((x) => !lungo(x[1])),
        l = r.filter((x) => lungo(x[1])),
        b = [];
      for (let i = 0; i < c.length; i += 3) b.push([0, 1, 2].map((k) => (c[i + k] ? pic(...c[i + k], { bold: true, fontSize: 10 }) : "")));
      return {
        margin: [0, 2, 0, 6],
        stack: [
          ...(b.length
            ? [
                {
                  layout: {
                    ...pad_(0, 5),
                    paddingRight: () => 12,
                    hLineWidth: (i, n) => (i && i < n.table.body.length ? 0.5 : 0),
                    hLineColor: () => LN,
                  },
                  table: { widths: ["*", "*", "*"], body: b },
                },
              ]
            : []),
          ...l.map((x) => ({ ...pic(...x), margin: [0, 5, 0, 3] })),
        ],
      };
    };
    const LARG = {
      "Nome,Ruolo,Per": ["*", "*", "*"],
      "Impresa,Ruolo": ["*", 338],
      "Zona,Attività e lavorazioni controllate,Impresa": [95, "*", 95],
      "Zona,Attività,Impresa,Giorni": [95, "*", 95, 75],
      "Lavorazioni interferenti,Rischio,Misura": ["*", 130, 150],
      "Verbale,Punto,Impresa,Esito": [58, "*", 75, 135],
      "Dove,Che cosa verificare": [145, "*"],
      "Dove,Controlli con esito positivo": [145, "*"],
      "Verifica,Esito,Note": ["*", 70, 165],
    };
    const mini_ = {};
    for (const f of F) mini_[f.id] = await ridotta(f.id).catch(() => null);
    const images = {};
    F.forEach((f) => {
      if (mini_[f.id]) images["f" + f.id] = mini_[f.id];
    });
    const ril = (b) => {
      const g = Object.fromEntries(b.x),
        ris = g["Risolto sul posto"],
        c = COL[b.g],
        ph = (b.f || []).filter((f) => mini_[f.id]).slice(0, 4),
        pie = ["A cura di", "Entro", "Riferimento"].filter((l) => g[l]);
      return {
        unbreakable: true,
        margin: [0, 3, 0, 9],
        layout: {
          ...nudo,
          hLineWidth: () => 0.7,
          vLineWidth: (i) => (i == 1 ? 0 : 0.7),
          hLineColor: () => LN,
          vLineColor: () => LN,
          paddingLeft: (i) => (i ? 12 : 0),
          paddingRight: (i) => (i ? 12 : 0),
          paddingTop: () => 9,
          paddingBottom: () => 8,
        },
        table: {
          widths: [30, "*"],
          body: [
            [
              { text: String(b.n), bold: true, fontSize: 17, color: "#fff", alignment: "center", fillColor: c },
              {
                stack: [
                  {
                    columns: [
                      {
                        width: "*",
                        stack: [
                          { text: b.tipo, color: GRI, fontSize: 8 },
                          { text: g.Dove || "Cantiere", bold: true, fontSize: 11 },
                        ],
                      },
                      { width: "auto", ...eti(G[b.g], c) },
                    ],
                    columnGap: 10,
                  },
                  ...(ris ? [{ margin: [0, 5, 0, 0], ...eti("Risolto sul posto", "#0b6b57") }] : []),
                  { text: g.Riscontro || "", margin: [0, 6, 0, 0] },
                  ...(g.Prescrizione ? [{ ...pic("Prescrizione", g.Prescrizione), margin: [0, 6, 0, 0] }] : []),
                  ...(g.Sospensione
                    ? [
                        {
                          margin: [0, 7, 0, 0],
                          layout: pad_(8, 5),
                          table: { widths: ["*"], body: [[{ text: g.Sospensione, bold: true, color: COL[4], fillColor: "#fdeceb" }]] },
                        },
                      ]
                    : []),
                  ...(ris ? [{ ...pic("Come è stato risolto", ris), margin: [0, 6, 0, 0] }] : []),
                  ...(ph.length
                    ? [
                        {
                          margin: [0, 8, 0, 0],
                          columnGap: 8,
                          columns: ph.map((f) => ({
                            width: "auto",
                            stack: [
                              { image: "f" + f.id, fit: [104, 84] },
                              { text: "Foto " + f.n, fontSize: 8, color: GRI, margin: [0, 2, 0, 0] },
                            ],
                          })),
                        },
                      ]
                    : []),
                  ...(pie.length
                    ? [
                        {
                          margin: [0, 8, 0, 0],
                          layout: { ...pad_(0, 0), paddingTop: () => 5, hLineWidth: (i) => (i ? 0 : 0.5), hLineColor: () => LN },
                          table: {
                            widths: pie.map((l) => (l == "Entro" ? 90 : l == "Riferimento" && pie.length > 1 ? 150 : "*")),
                            body: [
                              pie.map((l) =>
                                pic(l, g[l], l == "Riferimento" ? {} : { bold: true, ...(l == "Entro" ? { color: c, fontSize: 11 } : {}) }),
                              ),
                            ],
                          },
                        },
                      ]
                    : []),
                ],
              },
            ],
          ],
        },
      };
    };
    const corpo = (b) =>
      b.k == "p"
        ? { text: b.t, margin: [0, 2, 0, 5] }
        : b.k == "kv"
          ? griglia(b.r)
          : b.k == "ril"
            ? ril(b)
            : {
                margin: [0, 0, 0, 9],
                layout: righe,
                table: {
                  headerRows: 1,
                  dontBreakRows: true,
                  keepWithHeaderRows: 1,
                  widths: LARG[b.th.join()] || b.th.map(() => "*"),
                  body: [
                    b.th.map((t) => ({ text: t, color: BL, bold: true, fontSize: 8.5 })),
                    ...b.r.map((r) => r.map((c, i) => (b.th[i] == "Esito" ? celE(r, c) : cel(c, i)))),
                  ],
                },
              };
    const coppie = (a) =>
      a.reduce(
        (o, x, i) => (
          i % 2
            ? (o.at(-1).columns[1] = x)
            : o.push({ unbreakable: true, columnGap: 15, margin: [0, 0, 0, 14], columns: [x, { width: "*", text: "" }] }),
          o
        ),
        [],
      );
    const img = F.map((f) => ({
      width: "*",
      stack: [
        {
          layout: nudo,
          table: {
            widths: ["*"],
            heights: [190],
            body: [
              [
                mini_[f.id]
                  ? { image: "f" + f.id, fit: [250, 190], alignment: "center", fillColor: CH }
                  : {
                      text: "Foto non disponibile su questo dispositivo",
                      color: GRI,
                      alignment: "center",
                      margin: [10, 86, 10, 0],
                      fillColor: CH,
                    },
              ],
            ],
          },
        },
        { text: [{ text: `Foto ${f.n}. `, bold: true }, f.di + (f.d ? ". " + f.d : "")], fontSize: 8.5, margin: [0, 4, 0, 0] },
        ...(mini_[f.id] ? [] : [{ text: info(f).join(". "), fontSize: 8.5, color: GRI }]),
      ],
    }));
    const tit = (n, t) => ({
      margin: [0, 12, 0, 7],
      layout: nudo,
      table: {
        widths: [n ? 22 : 0, "*"],
        heights: [20],
        body: [
          [
            n ? { text: n, bold: true, fontSize: 11, color: "#fff", fillColor: BL, alignment: "center", margin: [0, 3, 0, 0] } : "",
            { text: t, bold: true, fontSize: 14.5, color: BL, margin: [n ? 10 : 0, 0, 0, 0] },
          ],
        ],
      },
    });
    const testo = (s) => [
      ...(s.h ? [tit(s.n, s.h)] : []),
      ...(s.sub ? [{ text: maiu(s.sub), bold: true, fontSize: 10.5, color: BL, margin: [0, s.h ? 0 : 7, 0, 2] }] : []),
    ];
    // il titolo resta attaccato al primo blocco, quando il blocco è corto
    const sez = (s) => {
      const t = testo(s),
        [a, ...r] = s.b,
        corto = a && (a.k != "tab" || a.r.length < 5);
      return corto ? [{ unbreakable: true, stack: [...t, corpo(a)] }, ...r.map(corpo)] : [...t, ...s.b.map(corpo)];
    };
    const si = sintesi(D),
      fir = fi.r.map((p) => ({
        width: "*",
        layout: { ...pad_(12, 9), hLineWidth: () => 0.7, vLineWidth: () => 0.7, hLineColor: () => LN, vLineColor: () => LN },
        table: {
          widths: ["*"],
          body: [
            [
              {
                stack: [
                  { text: p.n, bold: true, fontSize: 10.5 },
                  { text: p.r || " ", color: GRI, fontSize: 8.5 },
                  p.s
                    ? {
                        margin: [0, 4, 0, 0],
                        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${quadro(p.s).join(" ")}" width="${quadro(p.s)[2]}" height="${quadro(p.s)[3]}">${p.s.map((q) => `<path d="${q.length == 1 ? `M${q[0]} l1 1` : trac(q)}" fill="none" stroke="${BL}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</svg>`,
                        fit: [150, 52],
                      }
                    : { text: " ", margin: [0, 0, 0, 42] },
                  { canvas: [{ type: "line", x1: 0, y1: 3, x2: 222, y2: 3, lineWidth: 0.7, lineColor: GRI }] },
                  { text: p.q + (p.m ? ". " + p.m : ""), color: GRI, fontSize: 8.5, margin: [0, 4, 0, 0] },
                ],
              },
            ],
          ],
        },
      }));
    // le firme non restano mai sole su una pagina: la prossima riunione le accompagna
    const ult = o.at(-1)?.n == "7" ? o.at(-1) : null;
    const corta = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
    const def = {
      pageSize: "A4",
      pageMargins: [40, 54, 40, 50],
      images,
      info: { title: `${titolo(v)}, ${v.l}`, author: h.n || "" },
      defaultStyle: { fontSize: 9.5, lineHeight: 1.15, color: "#101a2e", ...(PX ? { font: "Plex" } : {}) },
      ...(em ? {} : { watermark: { text: "BOZZA", color: BL, opacity: 0.05, bold: true } }),
      // fascia a tutta pagina sulla prima; i testi hanno altezze fisse e ci cadono sopra
      background: (p) =>
        p == 1
          ? {
              canvas: [
                { type: "rect", x: 0, y: 92, w: 595.28, h: 86, color: BL },
                { type: "rect", x: 0, y: 178, w: 595.28, h: 4, color: AR },
              ],
            }
          : { canvas: [{ type: "rect", x: 0, y: 0, w: 595.28, h: 6, color: BL }] },
      header: (p) =>
        p == 1
          ? null
          : {
              margin: [40, 22, 40, 0],
              columns: [
                { text: [{ text: `Verbale N° ${v.n}`, bold: true, color: BL }, ` del ${it(v.d)}`], fontSize: 8.5, color: GRI },
                { text: corta(v.l, 60), fontSize: 8.5, color: GRI, alignment: "right" },
              ],
            },
      footer: (p, t) => ({
        margin: [40, 12, 40, 0],
        stack: [
          { canvas: [{ type: "line", x1: 0, y1: 0, x2: W_, y2: 0, lineWidth: 0.5, lineColor: LN }] },
          {
            margin: [0, 6, 0, 0],
            columns: [
              { width: "*", text: corta([h.n, h.r].filter(Boolean).join(" · "), 95), fontSize: 8, color: GRI },
              { width: 80, text: `Pagina ${p} di ${t}`, fontSize: 8, color: GRI, alignment: "right" },
            ],
          },
        ],
      }),
      content: [
        {
          absolutePosition: { x: 40, y: 28 },
          columnGap: 14,
          columns: [
            ...(h.logo ? [{ width: 150, image: h.logo, fit: [150, 50] }] : []),
            {
              width: "*",
              alignment: h.logo ? "right" : "left",
              margin: [0, 8, 0, 0],
              stack: [
                { text: corta(h.n || "", 60), bold: true, fontSize: 12, color: BL },
                { text: corta(h.r || "", 90), fontSize: 8.5, color: GRI },
              ],
            },
          ],
        },
        {
          absolutePosition: { x: 40, y: 110 },
          columnGap: 14,
          columns: [
            {
              width: "*",
              stack: [
                { text: "Verbale di Coordinamento e Sopralluogo", bold: true, fontSize: 19, color: "#fff" },
                { text: `${corta(v.l, 58)}, ${it(v.d)}`, fontSize: 10.5, color: "#c4d3ef", margin: [0, 3, 0, 0] },
              ],
            },
            { width: 100, text: "N° " + v.n, bold: true, fontSize: 32, color: "#fff", alignment: "right" },
          ],
        },
        { text: "", margin: [0, 0, 0, 140] },
        ...(si.length
          ? [
              {
                columnGap: 8,
                columns: si.map(([n, t], i) => {
                  const al = n && (i == 1 || i == 2);
                  return {
                    width: "*",
                    layout: pad_(11, 6),
                    table: {
                      widths: ["*"],
                      body: [
                        [
                          {
                            fillColor: al ? COL[4] : CH,
                            stack: [
                              { text: String(n), bold: true, fontSize: 20, lineHeight: 1, color: al ? "#fff" : BL },
                              { text: t, fontSize: 8.5, color: al ? "#fff" : GRI },
                            ],
                          },
                        ],
                      ],
                    },
                  };
                }),
              },
            ]
          : []),
        ...o.filter((s) => s != ult).flatMap(sez),
        {
          unbreakable: true,
          stack: [...(ult ? sez(ult) : []), tit("8", "Firme"), ...coppie(fir), ...fi.t.map((t) => ({ text: t, margin: [0, 2, 0, 2] }))],
        },
        ...(img.length ? (([a, ...z]) => [{ unbreakable: true, stack: [tit("A", "Allegato fotografico"), a] }, ...z])(coppie(img)) : []),
      ],
    };
    const nome = `Verbale_${String(v.n).padStart(2, "0")}_${v.d}_${v.l
      .replace(/[^\p{L}\p{N} _-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()}${em ? "" : "_bozza"}.pdf`;
    return {
      nome,
      blob: await new Promise((ok, no) => {
        const t = setTimeout(() => no(Error("tempo")), 60000);
        try {
          pdfMake.createPdf(def, ...car).getBlob((b) => {
            clearTimeout(t);
            ok(b);
          });
        } catch (e) {
          clearTimeout(t);
          no(e);
        }
      }),
    };
  }
  function pad(k) {
    const v = V(),
      d = $("dlg"),
      f = firme(v),
      p = [...f.coord, ...f.im, ...f.alt].find((p) => p.id == k),
      ril = v.doc.find((x) => /rilievi e richieste/.test(x[0]))?.[1].filter((x) => /^\d+\./.test(x.t || x)).length || 0;
    let S_ = [],
      cur = null;
    d.innerHTML = `<h3 style="margin:0">${p ? E(p.n) : "Firma per l’impresa"}</h3><p class="mut">${p?.r ? E(p.r) + ". " : ""}${E(titolo(v))} del ${it(v.d)}, ${E(S.cn)}. ${ril ? pl(ril, "rilievo o richiesta", "rilievi o richieste") : "Nessun rilievo"}.</p>${p ? "" : '<div class="two"><label>Nome e cognome<input id="fn"></label><label>Ruolo e azienda<input id="fr"></label></div>'}
 <p style="font-size:14px;font-weight:600;margin-top:12px">Firma qui con il dito</p><svg id="pad" viewBox="0 0 600 300" role="img" aria-label="Riquadro per la firma"><path class="rigo" d="M40 235H560"/><g id="tr"></g></svg>
 <details><summary class="mut">Nota o riserva</summary><label>Nota<input id="fm" placeholder="es. firma con riserva sul punto 2"></label></details>
 <p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="pok">Conferma</button><button class="b" id="pcan">Rifai</button><button class="b" id="pno">Annulla</button></div>`;
    const P = $("pad"),
      T = $("tr"),
      dis = () => (T.innerHTML = S_.map((p) => `<path d="${trac(p)}"/>`).join("")),
      xy = (e) => {
        const b = P.getBoundingClientRect(),
          k = Math.min(b.width / 600, b.height / 300);
        return [
          Math.round((e.clientX - b.left - (b.width - 600 * k) / 2) / k),
          Math.round((e.clientY - b.top - (b.height - 300 * k) / 2) / k),
        ].map((n, j) => Math.max(0, Math.min(j ? 300 : 600, n)));
      };
    P.onpointerdown = (e) => {
      e.preventDefault();
      P.setPointerCapture(e.pointerId);
      cur = e.pointerId;
      S_.push([xy(e)]);
      $("perr").textContent = "";
      dis();
    };
    P.onpointermove = (e) => {
      if (cur != e.pointerId) return;
      e.preventDefault();
      const l = S_.at(-1);
      for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
        const q = xy(x),
          u = l.at(-1);
        if (Math.hypot(q[0] - u[0], q[1] - u[1]) >= 3) l.push(q);
      }
      dis();
    };
    P.onpointerup = P.onpointercancel = (e) => {
      if (cur == e.pointerId) cur = null;
    };
    const nome = () => p?.n || $("fn").value.trim();
    $("pcan").onclick = () => {
      S_ = [];
      dis();
      $("perr").textContent = "";
    };
    $("pno").onclick = () => d.close();
    $("pok").onclick = () => {
      const pt = S_.flat(),
        xs = pt.map((p) => p[0]);
      if (!nome()) {
        $("perr").textContent = "Scrivi il nome di chi firma.";
        return $("fn").focus();
      }
      if (pt.length < 8 || Math.max(...xs) - Math.min(...xs) < 50) {
        $("perr").textContent = "Manca la firma nel riquadro.";
        return;
      }
      v.fi[p ? p.id : "e" + Date.now()] = {
        n: nome(),
        q: p ? p.r : $("fr").value.trim(),
        g: p ? p.g : 2,
        d: giorno(0),
        h: adesso().slice(11),
        m: $("fm").value.trim(),
        s: S_,
      };
      if (p ? p.g == 2 : true) delete v.im;
      salva();
      d.close();
    };
    d.onclose = () => mostra();
    d.showModal();
    $(p ? "pok" : "fn").focus({ preventScroll: true });
  }
  function modulo(t, corpo, ok, fatto) {
    const d = $("dlg");
    d.innerHTML = `<h3 style="margin:0">${t}</h3>${corpo}<p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="dok">${ok}</button><button class="b" id="dno">Annulla</button></div>`;
    d.onclose = () => mostra();
    $("dno").onclick = () => d.close();
    $("dok").onclick = () => {
      const e = fatto();
      if (e) {
        $("perr").textContent = e;
        return;
      }
      salva();
      d.close();
    };
    d.showModal();
  }
  const TAB = ["Dati", "Attività in corso", "Attività prossima settimana", "Argomenti trattati", "Riepilogo", "Firma", "Anteprima"];
  function testata() {
    const v = V(),
      em = v.stato != "bozza";
    $("tit").textContent = titolo(v);
    $("sta").textContent = stato(v);
    $("scelta").innerHTML = S.v
      .map((x, i) => `<option value="${i}" ${i == S.i ? "selected" : ""}>N. ${x.n}, ${it(x.d)}</option>`)
      .reverse()
      .join("");
    if (em && S.tab < 5) S.tab = 5;
    $("tabs").innerHTML = TAB.map((t, i) =>
      em && i < 5 ? "" : `<button data-t="${i}" ${i == S.tab ? 'aria-current="step"' : ""}>${em && i == 6 ? "Verbale" : t}</button>`,
    ).join("");
    {
      const a = $("tabs").querySelector("[aria-current]");
      if (a) $("tabs").scrollLeft = a.offsetLeft - $("tabs").clientWidth / 2 + a.offsetWidth / 2;
    }
    conta();
  }
  function conta() {
    const v = V(),
      em = v.stato != "bozza";
    $("ind").style.visibility = S.tab == (em ? 5 : 0) ? "hidden" : "";
    $("ava").style.visibility = S.tab == 6 ? "hidden" : "";
    if (em) {
      $("conta").textContent = stato(v);
      return;
    }
    const c = calc(v);
    $("conta").textContent = `${c.tot - c.man} di ${c.tot} risposte, ${pl(c.ri.length, "rilievo", "rilievi")}`;
  }
  function mostra(su) {
    const v = V();
    sync(v);
    const f = root.activeElement?.id,
      y = scrollY;
    testata();
    $("m").innerHTML = VI[S.tab](v);
    if (v.stato == "bozza" && S.tab == 1 && v.att[apri]) {
      testa();
      domande();
    }
    idrata();
    salva();
    meteo(v);
    if (su) scrollTo(0, 0);
    else {
      scrollTo(0, y);
      if (f) $(f)?.focus({ preventScroll: true });
    }
  }
  // scheda attività
  function testa() {
    const A = V().att[apri],
      on = L.filter((l) => att(l, A)),
      g = gruppi(A),
      in_ = new Set(g.flatMap((x) => x[1].map((l) => l.id))),
      nm = (l, n) => {
        const x = l.n.startsWith(n + ": ") ? l.n.slice(n.length + 2) : l.n;
        return x[0].toUpperCase() + x.slice(1);
      },
      B = (l, n) => {
        const a = att(l, A);
        return `<button data-l="${l.id}" id="h${l.id}" aria-pressed="${a}">${a ? "✓ " : "+ "}${E(nm(l, n))}</button>`;
      };
    const vis = (x, n) => (g.length < 2 || piu.has(n) || x.length < 8 ? x : x.filter((l, i) => i < 5 || att(l, A))),
      resto = on.filter((l) => !in_.has(l.id));
    $("chips").innerHTML = (resto.length ? [["Selezionate", resto], ...g] : g)
      .map(
        ([n, x]) =>
          `<div class="gr" role="group" aria-label="${n}"><p>${n}</p>${vis(x, n)
            .map((l) => B(l, n))
            .join("")}${x.length > vis(x, n).length ? `<button data-m="${n}">Altre ${x.length - vis(x, n).length}</button>` : ""}</div>`,
      )
      .join("");
    $("ric").textContent =
      !A.t.trim() && !on.length
        ? "Scrivi l'attività o scegli dall'elenco."
        : on.length == 1 && on[0].id == "ge"
          ? "Attività non riconosciuta: uso i controlli generali. Puoi scegliere la lavorazione dall'elenco."
          : on.length
            ? `${on.length > 1 ? on.length + " lavorazioni selezionate" : "1 lavorazione selezionata"}. Tocca per aggiungere o togliere.`
            : "Che cosa si sta facendo? Tocca una o più voci.";
    elenco();
  }
  function elenco() {
    const A = V().att[apri],
      f = $("cerca").value.trim().toLowerCase();
    $("lista").innerHTML =
      CC.map((c) => {
        const x = L.filter((l) => l.c == c && (!f || (l.n + " " + c).toLowerCase().includes(f) || l.k.test(f)));
        return x.length
          ? `<h4>${c}</h4>` +
              x
                .map(
                  (l) =>
                    `<label class="chk"><input type="checkbox" id="e${l.id}" data-e="${l.id}" ${att(l, A) ? "checked" : ""}><span>${l.n}</span></label>`,
                )
                .join("")
          : "";
      }).join("") || "<p>Nessuna lavorazione trovata.</p>";
  }
  function domande() {
    const v = V(),
      A = v.att[apri];
    const qq = Q(A);
    $("dom").innerHTML = L.filter((l) => att(l, A))
      .map((l) => [l, qq.filter((x) => x.l == l)])
      .filter((x) => x[1].length)
      .map(
        ([l, qs]) =>
          `<details class="lav" data-d="${l.id}" ${A.c[l.id] ? "" : "open"}><summary><h3>${l.n}</h3><span class="mut">${qs.filter((x) => A.a[x.id]).length} di ${qs.length}</span></summary>${qs
            .map(({ q, id }) => {
              const a = A.a[id];
              if (a == "n") A.r[id] ??= rnew(q[2], q[3], A.i || affid(v));
              return `<div class="q"><p id="t${id}"><b>${E(q[0])}</b></p><p class="mut">${q[1] == "D" ? "Sui documenti" : "In campo"} · ${E(q[4])}</p><div class="seg" role="group" aria-labelledby="t${id}">${[
                ["s", "Sì", "s"],
                ["n", "No", "n"],
                ["v", "Da vedere", "v"],
                ["x", "N.A.", "x_"],
              ]
                .map(
                  ([k, n, c]) => `<button class="${c}" id="b${id}${k}" data-q="${id}" data-a="${k}" aria-pressed="${a == k}">${n}</button>`,
                )
                .join("")}</div>${(() => {
                const x = A.nq[id],
                  np = `att.${apri}.nq.${id}`,
                  k = [x?.t?.trim() && "nota", x?.ph?.length && pl(x.ph.length, "foto", "foto")].filter(Boolean).join(", ");
                return `<details class="nf" data-n="${np}" ${k || a == "n" || aperte.has(np) ? "open" : ""}><summary>Nota e foto${k ? ` <span class="mut">${k}</span>` : ""}</summary>${notaF(np, x)}</details>`;
              })()}${a == "n" ? formR(`att.${apri}.r.${id}`, A.r[id], v, "") : ""}</div>`;
            })
            .join("")}</details>`,
      )
      .join("");
    idrata();
  }
  // ---- azioni
  const metti = (p, val) => {
    const k = p.split(".");
    let o = V();
    if (k[0] == "S") {
      o = S;
      k.shift();
    }
    for (const x of k.slice(0, -1)) o = o[x] ??= {};
    o[k.at(-1)] = val;
  };
  const leggi = (p) => p.split(".").reduce((o, x) => o?.[x], V());
  const cambia = (a) => {
    const serve = a.tipo == "Rilievo" || a.tipo == "Richiesta documenti";
    if (serve && !a.r) {
      a.r = rnew(
        3,
        /^controllo maestranze/i.test(a.t)
          ? "I lavoratori interessati non operano in cantiere finché l'impresa non trasmette i documenti mancanti."
          : "",
        affid(V()),
      );
      a.r.ph = a.ph;
      delete a.ph;
    } else if (!serve && a.r) {
      a.ph = [...(a.r.ph || []), ...(a.r.ph2 || [])];
      a.r = null;
    }
  };
  const Z = {
    testata() {
      const v = V(),
        a = W.st || {},
        c = S.hd || {};
      let logo = a.logo || "";
      const c_ = (i, t, x, p) => `<label>${t}<input id="${i}" value="${E(x || "")}" placeholder="${p}"></label>`;
      modulo(
        "Intestazione del verbale",
        `<p class="mut">La scrivi una volta: vale per tutti i verbali.</p>${c_("hn", "Studio o società", a.n, "es. Studio Rossi Ingegneria")}${c_("hr", "Recapiti", a.r, "es. Via Roma 1, Torino, P. IVA, PEC")}<label>Logo<input type="file" accept="image/*" id="hl"></label><div id="hlv"></div><h3>Questo cantiere</h3>${c_("hi", "Indirizzo", c.ind, "es. Via Sardorella, Genova")}${c_("hc", "Commessa", c.cod, "es. PRJ001")}${c_("hm", "Committente", c.com, "es. Comune di Genova")}`,
        "Salva",
        () => {
          const x = (i) => $(i).value.trim();
          W.st = { n: x("hn"), r: x("hr"), logo };
          S.hd = { ind: x("hi"), cod: x("hc"), com: x("hm") };
        },
      );
      const ved = () => {
        $("hlv").innerHTML = logo
          ? `<img src="${E(logo)}" alt="Logo scelto" style="width:auto;max-width:180px;max-height:80px;background:#fff;margin-top:8px"><button class="mod" id="hlx">Togli il logo</button>`
          : "";
        if (logo)
          $("hlx").onclick = () => {
            logo = "";
            $("hl").value = "";
            ved();
          };
      };
      ved();
      $("hl").onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const u = URL.createObjectURL(f);
        try {
          const i = new Image();
          i.src = u;
          await i.decode();
          const w = i.naturalWidth || 400,
            h = i.naturalHeight || 200,
            k = Math.min(1, 480 / w, 200 / h),
            q = document.createElement("canvas");
          q.width = Math.max(1, Math.round(w * k));
          q.height = Math.max(1, Math.round(h * k));
          q.getContext("2d").drawImage(i, 0, 0, q.width, q.height);
          logo = q.toDataURL("image/png");
          $("perr").textContent = "";
          ved();
        } catch {
          $("perr").textContent = "Non riesco a leggere questa immagine: usa PNG o JPG.";
        } finally {
          URL.revokeObjectURL(u);
        }
      };
      return false;
    },
    async esporta() {
      const v = V(),
        b = $("zesporta"),
        m = (t) => {
          if ($("esito")) $("esito").textContent = t;
        };
      b.disabled = true;
      m("Preparo il PDF…");
      try {
        const { nome, blob } = await pdf(v),
          u = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = u;
        a.download = nome;
        root.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 60000);
        m("PDF pronto: " + nome);
      } catch (e) {
        console.error("PDF sopralluogo:", e);
        m("PDF non riuscito. Controlla la rete e riprova.");
      } finally {
        b.disabled = false;
      }
    },
    addpart(k) {
      const n = $("pn" + k).value.trim(),
        id = "p" + Date.now();
      if (n) {
        S.rub.push({ id, g: +k, n, r: $("pr" + k).value.trim() });
        V().part.push({ id, p: true });
      }
    },
    delpart(i) {
      S.rub.splice(i, 1);
      edp = null;
    },
    edita(id) {
      edp = id;
      edo = S.db.find((d) => d.id == id)?.n || "";
      const i = S.rub.findIndex((p) => p.id == id);
      queueMicrotask(() => $(i < 0 ? `S.db.${S.db.findIndex((d) => d.id == id)}.n` : `S.rub.${i}.n`)?.focus());
    },
    fatto() {
      const n = S.db.find((d) => d.id == edp)?.n;
      if (edo && n) V().arg.forEach((a) => (a.t = a.t.replaceAll(edo, n)));
      edp = null;
    },
    addimp() {
      const n = $("in").value.trim(),
        ru = $("ir").value,
        ril = $("iril").checked;
      if (!n) return ($("in").focus(), false);
      const g = S.db.find((d) => d.n.toLowerCase() == n.toLowerCase());
      if (g) {
        V().imp.find((i) => i.id == g.id).p = true;
        msg = g.n + " era già in elenco: ho messo la spunta.";
        return;
      }
      const id = "m" + Date.now(),
        af = affid(V());
      S.db.push({ id, n, rm: ru == "Affidataria" ? "" : ru, man: true });
      if (ru == "Affidataria") S.aff = id;
      V().imp.push({ id, p: true });
      if (ril)
        V().arg.push({
          tipo: "Rilievo",
          t: `In cantiere è presente ${n}, che non risulta tra le imprese del cantiere.`,
          r: rnew(3, "L'impresa non opera in cantiere fino alla verifica dei documenti e all'autorizzazione.", af),
        });
      msg = n + " aggiunta e segnata presente." + (ril ? " Trovi il rilievo in Argomenti trattati." : "");
    },
    deldb(i) {
      const v = V(),
        d = S.db[i];
      S.db.splice(i, 1);
      if (S.aff == d.id) S.aff = "";
      v.att.forEach((a) => {
        if (a.i == d.n) a.i = "";
      });
      edp = null;
    },
    addatt() {
      V().att.push(nuovaA());
      apri = V().att.length - 1;
      queueMicrotask(() => $(`att.${apri}.t`)?.focus());
    },
    delatt(i) {
      const a = V().att[i];
      via_f(a.ph);
      Object.values(a.nq).forEach((x) => via_f(x.ph));
      aperte.clear();
      Object.values(a.r).forEach((r) => {
        via_f(r.ph);
        via_f(r.ph2);
      });
      V().att.splice(i, 1);
      apri = -1;
    },
    apri(i) {
      apri = +i;
      piu.clear();
    },
    chiudi() {
      apri = -1;
    },
    addpros() {
      V().pros.push({ k: "k" + Date.now().toString(36) + V().pros.length, t: "", z: "", i: "", g: [1, 1, 1, 1, 1, 0] });
      queueMicrotask(() => $(`pros.${V().pros.length - 1}.t`)?.focus());
    },
    delpros(i) {
      V().pros.splice(i, 1);
    },
    gio(i, k) {
      const g = V().pros[i].g;
      g[k] = g[k] ? 0 : 1;
    },
    intf(k, e) {
      const v = V(),
        o = ((v.int ??= {})[k] ??= { m: interf(v).find((x) => x.k == k).p });
      o.e = o.e == e ? "" : e;
    },
    pa(id, k) {
      const o = (V().pa[id] ??= { m: "" });
      o.e = o.e == k ? "" : k;
    },
    maestr() {
      V().arg.push({ tipo: "Verifica positiva", t: "Controllo maestranze: ", r: null });
      queueMicrotask(() => {
        const e = $(`arg.${V().arg.length - 1}.t`);
        e?.focus();
        e?.setSelectionRange(99, 99);
      });
    },
    addarg(i) {
      const tipo = TIPI[i],
        r = i < 2 ? rnew(2, "", affid(V())) : null;
      V().arg.push({ tipo, t: "", r });
      queueMicrotask(() => $(`arg.${V().arg.length - 1}.t`)?.focus());
    },
    delarg(i) {
      const a = V().arg[i];
      via_f(a.ph);
      via_f(a.r?.ph);
      via_f(a.r?.ph2);
      V().arg.splice(i, 1);
    },
    odg() {
      const v = V(),
        c = calc(v),
        x = [
          ...c.pa.filter((p) => v.pa[p.id]?.e != "c").map((p) => p.t),
          ...c.ri
            .filter((p) => !p.r.f)
            .map((p) => p.t.replace(/^(Requisito non rispettato|Documento o verifica mancante): «|».*$/gs, "") + "."),
        ];
      v.nx.o = x.length ? "Verifica dei punti aperti: " + x.join(" ") : "Avanzamento dei lavori e coordinamento";
    },

    emetti() {
      const v = V(),
        c = calc(v);
      if (c.bl.length) return;
      v.doc = documento(v);
      v.hd = { ...(W.st || {}) };
      v.stato = "emesso";
      conf = false;
      c.pa.forEach((p) => {
        const d = v.pa[p.id];
        if (d.e == "c") p.ch = v.n;
        else if (d.s) p.s = d.s;
      });
      let k = 0;
      c.P.forEach((p) => {
        if (p.r && !p.r.f)
          S.p.push({
            id: v.n + "-" + ++k,
            n: v.n,
            d: v.d,
            tipo: p.tipo,
            t: (p.dove ? p.dove + ": " : "") + p.t,
            p: p.r.p,
            i: p.r.i,
            g: p.r.g,
            s: p.r.s,
            so: !!p.r.so && p.r.g == 4,
            ph: (p.ph || []).map((f) => ({ ...f })),
          });
        else if (p.tipo == "Da vedere")
          S.p.push({
            id: v.n + "-" + ++k,
            n: v.n,
            d: v.d,
            tipo: p.tipo,
            t: (p.dove ? p.dove + ": " : "") + p.t + (p.nota ? " Nota: " + p.nota : ""),
            p: "",
            i: "",
            g: 0,
            s: "",
            ph: (p.ph || []).map((f) => ({ ...f })),
          });
      });
      msg = "Verbale emesso.";
    },
    imsi() {
      delete V().im;
    },
    imno() {
      modulo(
        "L’impresa non firma",
        '<label>Motivo<select id="im"><option value="rifiuta">Rifiuta di firmare</option><option value="assente">Non è più presente</option></select></label><label>Nota (facoltativa)<input id="imn" placeholder="es. il capocantiere contesta il punto 1"></label>',
        "Conferma",
        () => {
          V().im = { t: $("im").value, m: $("imn").value.trim(), d: giorno(0), h: adesso().slice(11) };
        },
      );
      return false;
    },
    invia() {
      const v = V(),
        ap = affid(v);
      modulo(
        "Invia il verbale",
        `<label>Destinatari<input id="ia" value="${E([ap || "Impresa appaltatrice", "Committente", "Direttore dei Lavori"].join(", "))}"></label><label>Come<select id="ic"><option>PEC</option><option>Email</option><option>Protocollo o piattaforma</option><option>Consegna a mano</option></select></label><label>Riferimento (facoltativo)<input id="ir" placeholder="es. numero di protocollo"></label><p class="mut" style="margin-top:10px">SafetyTrader non spedisce: esporta il PDF dalla scheda Verbale, mandalo tu e registra qui l’invio.</p>`,
        "Registra l’invio",
        () => {
          const a = $("ia").value.trim();
          if (!a) return "Scrivi almeno un destinatario.";
          v.inv = { a, c: $("ic").value + ($("ir").value.trim() ? ", " + $("ir").value.trim() : ""), d: giorno(0), h: adesso().slice(11) };
        },
      );
      return false;
    },
    firma(i) {
      const v = V();
      if (v.stato != "bozza") {
        pad(i);
        return false;
      }
      const c = calc(v);
      if (c.bl.length) {
        $("blocchi").scrollIntoView({ block: "center" });
        $("blocchi").focus({ preventScroll: true });
        return false;
      }
      const d = $("dlg");
      d.innerHTML = `<h3 style="margin:0">Blocco il testo e firmo?</h3><p style="margin-top:8px">Per correggerlo dovrai riaprirlo e rifare le firme; dopo l’invio non si riapre più. Rilievi e punti da vedere passano al prossimo sopralluogo.</p><p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="dok">Blocca e firma</button><button class="b" id="dno">Torna al verbale</button></div>`;
      d.onclose = null;
      $("dno").onclick = () => d.close();
      $("dok").onclick = async () => {
        const prima = JSON.stringify([v, S.p]),
          aperti_ = new Set(S.p.filter((p) => !p.ch).map((p) => p.id));
        $("dok").disabled = $("dno").disabled = true;
        $("perr").textContent = "";
        $("dok").textContent = "Salvo…";
        d.oncancel = (e) => e.preventDefault();
        try {
          Z.emetti();
          if (v.stato != "emesso") throw Error("Il verbale non è completo.");
          await ctx.emetti(
            v,
            S.p.filter((p) => !aperti_.has(p.id) && p.n == v.n && !p.ch),
            S.p.filter((p) => aperti_.has(p.id)),
          );
          d.oncancel = null;
          d.close();
          S.tab = 5;
          mostra(1);
          pad(i);
        } catch (e) {
          const [a, b] = JSON.parse(prima);
          Object.keys(v).forEach((k) => delete v[k]);
          Object.assign(v, a);
          S.p = b;
          d.oncancel = null;
          $("perr").textContent = e.message;
          $("dok").disabled = $("dno").disabled = false;
          $("dok").textContent = "Blocca e firma";
        }
      };
      d.showModal();
      return false;
    },
    nuovo() {
      const b = $("znuovo");
      b.disabled = true;
      ctx
        .nuovo()
        .then((x) => {
          S.v.push(vuoto(x.numero, x.id));
          S.i = S.v.length - 1;
          S.tab = 0;
          azzera();
          mostra(1);
        })
        .catch((e) => {
          msg = e.message;
          mostra();
        });
      return false;
    },
    riapri(i) {
      const v = i == null ? V() : S.v[+i],
        dopo = S.v[S.v.indexOf(v) + 1],
        n = Object.keys(v.fi).length,
        d = $("dlg");
      d.innerHTML = `<h3 style="margin:0">Riapro il verbale N° ${v.n}?</h3><p style="margin-top:8px">Torna in bozza con lo stesso numero: risposte, note e foto restano. ${n ? (n == 1 ? "La firma già raccolta si annulla e va rifatta" : "Le " + n + " firme già raccolte si annullano e vanno rifatte") + ", perché vale il testo corretto. " : ""}Nello storico restano la data, il testo di prima e chi aveva firmato.</p>${dopo ? `<p class="${vuota(dopo) ? "mut" : "rosso"}" style="margin-top:8px">${vuota(dopo) ? `La bozza N° ${dopo.n}, ancora vuota, viene eliminata: la ricrei quando serve.` : `La bozza N° ${dopo.n} contiene già dei dati e viene eliminata: risposte, note e foto di quella bozza vanno perse.`}</p>` : ""}<p class="manca">Se hai già mandato il PDF a qualcuno non riaprirlo: registra l’invio e correggi con un nuovo verbale.</p><p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="dok">${dopo && !vuota(dopo) ? `Elimina il N° ${dopo.n} e riapri` : "Riapri"}</button><button class="b" id="dno">Annulla</button></div>`;
      d.onclose = null;
      $("dno").onclick = () => d.close();
      $("dok").onclick = async () => {
        $("dok").disabled = $("dno").disabled = true;
        $("perr").textContent = "";
        d.oncancel = (e) => e.preventDefault();
        try {
          await ctx.riapri(v, dopo);
          d.oncancel = null;
          d.close();
        } catch (e) {
          d.oncancel = null;
          $("perr").textContent = e.message;
          $("dok").disabled = $("dno").disabled = false;
        }
      };
      d.showModal();
      return false;
    },
    elimina() {
      const v = V(),
        d = $("dlg");
      d.innerHTML = `<h3 style="margin:0">Elimino la bozza N° ${v.n}?</h3><p style="margin-top:8px">Risposte, note e foto di questo sopralluogo vanno perse. I verbali già firmati restano.</p><p class="rosso" id="perr" role="alert"></p><div class="act"><button class="b pieno" id="dok">Elimina</button><button class="b" id="dno">Annulla</button></div>`;
      d.onclose = null;
      $("dno").onclick = () => d.close();
      $("dok").onclick = async () => {
        $("dok").disabled = true;
        try {
          await ctx.elimina(v);
          d.close();
        } catch (e) {
          $("perr").textContent = e.message;
          $("dok").disabled = false;
        }
      };
      d.showModal();
      return false;
    },
    async copia() {
      const v = V(),
        D = v.doc || documento(v),
        x = [
          titolo(v).toUpperCase(),
          ...(v.stato == "bozza" ? ["BOZZA"] : []),
          "",
          ...D.flatMap(([h, r]) => [
            h.toUpperCase(),
            ...r.map((x) =>
              x.t ? x.t + (x.f?.length ? ` [${x.f.map((f) => "Foto " + f.n + ": " + info(f).join(". ")).join("; ")}]` : "") : x,
            ),
            "",
          ]),
          "8. FIRME",
          ...(() => {
            const f = firme(v);
            return [
              ...[...f.coord, ...f.im, ...f.alt]
                .filter((p) => f.ok(p) || f.coord.includes(p))
                .map(
                  (p) =>
                    `${p.n}${p.r ? ", " + p.r : ""}: ${f.ok(p) ? "firmato il " + it(v.fi[p.id].d) + (v.fi[p.id].m ? ". " + v.fi[p.id].m : "") : "manca"}`,
                ),
              f.imOk
                ? ""
                : f.imNo
                  ? (f.imNo.t == "rifiuta" ? "L'impresa ha rifiutato di firmare" : "Impresa non presente alla firma") +
                    (f.imNo.m ? ": " + f.imNo.m : "")
                  : "Impresa: manca",
              v.inv ? `Inviato il ${it(v.inv.d)} alle ${v.inv.h} a ${v.inv.a}. ${v.inv.c}.` : "",
            ].filter(Boolean);
          })(),
        ].join("\n");
      try {
        await navigator.clipboard.writeText(x);
        msg = "Testo copiato.";
      } catch {
        msg = "Copia non riuscita su questo dispositivo.";
      }
      mostra();
      return false;
    },
  };
  const M = $("m"),
    azzera = () => {
      apri = V().att.length ? 0 : -1;
      edp = null;
      conf = false;
      firmo = null;
      msg = "";
      piu.clear();
    };
  M.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const A = V().att[apri];
    if (b.dataset.of) return apriF(b.dataset.of);
    if (b.dataset.solo) return apriF("", b.dataset.solo, b.dataset.t);
    if (b.dataset.z) {
      const [a, ...x] = b.dataset.z.split(".");
      if (Z[a](...x) === false || a == "copia" || a == "esporta") return;
      if (a != "emetti" && a != "addimp") msg = "";
      mostra(a == "nuovo" || a == "reset" || a == "emetti");
    } else if (b.dataset.m) {
      piu.add(b.dataset.m);
      testa();
    } else if (b.dataset.l) {
      const l = L.find((l) => l.id == b.dataset.l);
      A.on[l.id] = !att(l, A);
      testa();
      domande();
      conta();
      salva();
      $(b.id)?.focus({ preventScroll: true });
    } else if (b.dataset.a) {
      const { q, a } = b.dataset;
      A.a[q] == a ? delete A.a[q] : (A.a[q] = a);
      if (V().d == giorno(0)) V().of = adesso().slice(11);
      domande();
      conta();
      salva();
      $(b.id)?.focus({ preventScroll: true });
    }
  });
  M.addEventListener("input", (e) => {
    const t = e.target,
      p = t.dataset.b;
    if (t.id == "cerca") return elenco();
    if (!p || t.type == "checkbox" || t.tagName == "SELECT") return;
    {
      const m = p.match(/^S\.db\.(\d+)\.n$/);
      if (m) {
        const o = S.db[m[1]].n;
        V().att.forEach((a) => {
          if (a.i == o) a.i = t.value;
          Object.values(a.r).forEach((x) => {
            if (x.i == o) x.i = t.value;
          });
        });
        V().arg.forEach((a) => {
          if (a.r?.i == o) a.r.i = t.value;
        });
      }
    }
    metti(p, t.value);
    if ("pr" in t.dataset) $("intf").innerHTML = interfV(V());
    if ("att" in t.dataset) {
      if (!t.value.trim()) V().att[apri].on = {};
      testa();
      domande();
    }
    conta();
    salva();
  });
  M.addEventListener("change", (e) => {
    const t = e.target,
      p = t.dataset.b;
    if (t.dataset.af) return prendi(t.dataset.af, [...t.files], t.dataset.modo);
    if (t.id == "aff") {
      S.aff = t.value;
      return mostra();
    }
    if (t.dataset.e) {
      const A = V().att[apri];
      A.on[t.dataset.e] = t.checked;
      const y = $("lista").scrollTop;
      testa();
      domande();
      conta();
      salva();
      $("lista").scrollTop = y;
      $("e" + t.dataset.e).focus({ preventScroll: true });
      return;
    }

    if (p == "d") {
      metti(p, t.value);
      return mostra();
    }
    if (!p || !("rr" in t.dataset)) return;
    metti(p, t.type == "checkbox" ? t.checked : /\.g$/.test(p) ? +t.value : t.value);
    if (/^arg\.\d+\.tipo$/.test(p)) cambia(V().arg[p.split(".")[1]]);
    if (/\.r\.(.*\.)?g$|\.r\.g$/.test(p)) metti(p.replace(/g$/, "s"), giorno(GG[+t.value]));
    if (S.tab == 1 && /^att\.\d+\.r\./.test(p)) {
      domande();
      conta();
      salva();
      $(t.id)?.focus({ preventScroll: true });
    } else mostra();
  });
  M.addEventListener(
    "toggle",
    (e) => {
      const n = e.target.dataset?.n,
        i = e.target.dataset?.d;
      if (n) e.target.open ? aperte.add(n) : aperte.delete(n);
      if (i) {
        V().att[apri].c[i] = !e.target.open;
        salva();
      }
    },
    true,
  );
  $("tabs").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      S.tab = +b.dataset.t;
      conf = false;
      msg = "";
      mostra(1);
    }
  };
  $("ind").onclick = () => {
    S.tab--;
    msg = "";
    mostra(1);
  };
  $("ava").onclick = () => {
    S.tab++;
    msg = "";
    mostra(1);
  };
  $("scelta").onchange = (e) => {
    S.i = +e.target.value;
    S.tab = 0;
    apri = -1;
    conf = false;
    firmo = null;
    msg = "";
    mostra(1);
  };
  const alMostra = () => {
    if (S.tab == 6) import("./font").then((f) => f.caricaFont()).catch(() => {});
  };
  $("tabs").addEventListener("click", alMostra);
  $("ava").addEventListener("click", alMostra);
  azzera();
  if (V().stato != "bozza") S.tab = 5;
  mostra(1);
  return {
    chiudi() {
      URLF.forEach((u) => URL.revokeObjectURL(u));
      URLF.clear();
    },
  };
}
