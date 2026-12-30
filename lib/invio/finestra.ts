// @ts-nocheck
/* Finestra di invio ed elenco degli invii: uguali per il verbale del CSE e per quello della DL. */
import { copiaInviata } from "./client";
import { indirizzo, MAX_DESTINATARI } from "./email";

const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const quando = (q) => {
  const d = new Date(q);
  return `${d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" })} alle ${d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}`;
};
const CONSEGNA = { delivered: "Consegnata", opened: "Consegnata", clicked: "Consegnata", bounced: "Respinta: controlla l’indirizzo", complained: "Segnata come indesiderata", delivery_delayed: "Consegna in ritardo" };

/** Elenco degli invii fatti da SafetyTrader. I pulsanti vanno collegati con `collegaInvii`. */
export const elencoInvii = (st) =>
  (st?.invii || [])
    .filter((x) => x.stato != "errore")
    .map((x, i) => {
      const piu = x.a.length + x.cc.length + (x.copia ? 1 : 0) > 1, // con più indirizzi il servizio dà un solo esito per tutti
        c = x.stato == "in_corso" ? "Invio non confermato" : (piu && x.esito == "bounced" ? "Respinta da almeno un indirizzo: controllali" : CONSEGNA[x.esito] || "Inviata, consegna non ancora confermata") + (piu && CONSEGNA[x.esito] == "Consegnata" ? " ad almeno un indirizzo" : ""),
        male = ["bounced", "complained"].includes(x.esito) || x.stato == "in_corso";
      return `<div class="invii"><p><b>${E(x.a.join(", "))}</b></p>${x.cc.length ? `<p class="mut">In copia: ${E(x.cc.join(", "))}</p>` : ""}<p class="mut">${quando(x.quando)}. <b class="${male ? "rosso" : CONSEGNA[x.esito] == "Consegnata" ? "verde" : ""}">${c}</b></p>${x.stato == "inviata" ? `<button class="mod" data-copia="${i}">Scarica il PDF inviato</button>` : ""}</div>`;
    })
    .join("");
export function collegaInvii(root, st) {
  const l = (st?.invii || []).filter((x) => x.stato != "errore");
  root.querySelectorAll("[data-copia]").forEach((b) => {
    b.onclick = async (e) => {
      e.stopPropagation();
      const x = l[+b.dataset.copia],
        t = b.textContent;
      b.disabled = true;
      try {
        const u = URL.createObjectURL(await copiaInviata(x.file)),
          a = document.createElement("a");
        a.href = u;
        a.download = x.nome;
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 60000);
        b.textContent = t;
      } catch (e) {
        b.textContent = e.message;
      }
      b.disabled = false;
    };
  });
}

/**
 * d: dialog del verbale. o: { st, titolo, data, cantiere, righe, primo, pdf(), spedisci(messaggio, passo), fatto() }
 */
export function apriInvio(d, o) {
  const L = { a: [], cc: [] },
    $ = (i) => d.querySelector("#" + i);
  let chiave = crypto.randomUUID(),
    pdf = null,
    bloccato = false; // esito incerto: il contenuto resta quello già mandato al server
  const testo = `Buongiorno,\n\nin allegato il ${o.titolo.charAt(0).toLowerCase() + o.titolo.slice(1)} del ${o.data}, relativo al cantiere «${o.cantiere}».\n\n${o.righe}Per chiarimenti potete rispondere a questa email.\n\nCordiali saluti\n${o.st.firma}`;
  const campo = (k, t, nota) =>
    `<label for="iv_${k}">${t}</label><div class="dest" id="lv_${k}"></div><div class="agi"><input id="iv_${k}" type="email" inputmode="email" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="nome@impresa.it" style="margin:0"><button class="b" id="bv_${k}">Aggiungi</button></div>${nota}`;
  d.innerHTML = `<h3 style="margin:0">Invia per email</h3><p class="mut">${E(o.titolo)}</p>
${campo("a", "Destinatari", '<div class="dest" id="rub" style="margin-top:8px"></div>')}
<details style="margin-top:6px"><summary style="font-size:15px">Aggiungi qualcuno in copia</summary>${campo("cc", "In copia", "")}</details>
<label>Oggetto<input id="ov" maxlength="200" value="${E(`${o.titolo} del ${o.data}, ${o.cantiere}`)}"></label>
<label>Messaggio<textarea id="tv" rows="11" maxlength="6000">${E(testo)}</textarea></label>
<label class="chk" style="margin-top:10px"><input type="checkbox" id="cv" checked><span>Mandami una copia</span></label>
<p class="mut">In allegato il PDF firmato. Parte da ${E(o.st.da)} con il tuo nome; le risposte arrivano a ${E(o.st.rispostaA)}.</p>
<p class="mut" style="margin-top:6px">Non è una PEC. Per contestazioni, ordini di servizio e sospensioni manda il PDF dalla tua PEC.</p>
${o.primo ? '<p class="mut" style="margin-top:6px">Dopo l’invio il verbale non si riapre più.</p>' : ""}
<p class="rosso" id="perr" role="alert"></p><p class="mut" id="pas" role="status"></p><div class="act"><button class="b pieno" id="dok"></button><button class="b" id="dno">Annulla</button></div>`;
  const tot = () => L.a.length + L.cc.length;
  const disegna = () => {
    for (const k of ["a", "cc"])
      $("lv_" + k).innerHTML = L[k].map((x, i) => `<button class="si" data-k="${k}" data-i="${i}" aria-label="Togli ${E(x)}">${E(x)} ×</button>`).join("");
    const r = o.st.rubrica.filter((x) => !L.a.includes(x) && !L.cc.includes(x));
    $("rub").innerHTML = r.map((x) => `<button data-r="${E(x)}">+ ${E(x)}</button>`).join("");
    $("dok").textContent = tot() ? `Invia a ${tot()} ${tot() == 1 ? "destinatario" : "destinatari"}` : "Invia";
  };
  /** Aggiunge gli indirizzi scritti; anche più di uno, separati da virgola o spazio. Vero se tutto valido. */
  const prendi = (k) => {
    const c = $("iv_" + k),
      p = c.value.split(/[\s,;]+/).filter(Boolean),
      no = [];
    for (const x of p) {
      const y = indirizzo(x);
      if (!y) no.push(x);
      else if (!L.a.includes(y) && !L.cc.includes(y)) L[k].push(y);
    }
    c.value = no.join(", ");
    $("perr").textContent = no.length ? "Indirizzo non valido: " + no.join(", ") : tot() > MAX_DESTINATARI ? `Al massimo ${MAX_DESTINATARI} destinatari per invio.` : "";
    disegna();
    return !no.length && tot() <= MAX_DESTINATARI;
  };
  for (const k of ["a", "cc"]) {
    $("bv_" + k).onclick = () => {
      prendi(k);
      $("iv_" + k).focus();
    };
    $("iv_" + k).onkeydown = (e) => {
      if (e.key == "Enter" || e.key == ",") {
        e.preventDefault();
        prendi(k);
      }
    };
  }
  d.onclick = (e) => {
    const b = e.target.closest?.("[data-r],[data-k]");
    if (!b || bloccato) return;
    if (b.dataset.r) L.a.push(b.dataset.r);
    else L[b.dataset.k].splice(+b.dataset.i, 1);
    $("perr").textContent = "";
    disegna();
  };
  const chiudi = () => {
    d.onclick = d.oncancel = null;
    d.close();
  };
  d.onclose = null;
  $("dno").onclick = chiudi;
  const ferma = (x) => {
    d.querySelectorAll("input,textarea,button").forEach((b) => (b.disabled = x));
    d.oncancel = x ? (e) => e.preventDefault() : null;
  };
  $("dok").onclick = async () => {
    if (!prendi("a") || !prendi("cc")) return;
    if (!L.a.length) {
      $("perr").textContent = "Scrivi almeno un destinatario.";
      return $("iv_a").focus();
    }
    const oggetto = $("ov").value.trim(),
      t = $("tv").value.trim();
    if (!oggetto || !t) return void ($("perr").textContent = "Oggetto e messaggio non possono essere vuoti.");
    const copia = $("cv").checked,
      passo = (x) => ($("pas").textContent = x);
    ferma(true);
    $("perr").textContent = "";
    try {
      passo("Preparo il PDF…");
      pdf ||= await o.pdf().catch(() => {
        throw Object.assign(Error("PDF non riuscito: controlla la rete e riprova."), { definitivo: true });
      });
      await o.spedisci({ chiave, a: L.a, cc: L.cc, copia, oggetto, testo: t, ...pdf }, passo);
      ferma(false);
      chiudi();
      o.fatto();
    } catch (e) {
      ferma(false);
      passo("");
      $("perr").textContent = e.message;
      if (e.definitivo) {
        chiave = crypto.randomUUID();
        bloccato = false;
      } else {
        bloccato = true;
        d.querySelectorAll("input,textarea,.dest button,.agi button").forEach((b) => (b.disabled = true));
      }
    }
  };
  disegna();
  d.showModal();
}
