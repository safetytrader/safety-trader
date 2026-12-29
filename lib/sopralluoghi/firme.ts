// @ts-nocheck
/* Chi deve firmare il verbale e che cosa manca. Usato dal verbale e dall'elenco del cantiere. */
export const eAss = (p) => p.g == 1 && /assist/i.test(p.r) && /\bcse\b|coordinat|sicurezza/i.test(p.r);
export const eCse = (p) => p.g == 1 && !/assist/i.test(p.r) && /\bcse\b|coordinat\w*[^,]*esec/i.test(p.r);
export function firme(v) {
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
