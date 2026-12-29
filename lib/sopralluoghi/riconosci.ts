// @ts-nocheck
/* Quali controlli valgono per la lavorazione scritta. Usato dal verbale e dall'elenco del cantiere. */
import { L, gruppi } from "./lavorazioni";

// riconoscimento per singola attività
const vede = (l, A) => {
  const t = A.t.toLowerCase();
  if (l.id == "ge") return !!t.trim() && !L.some((x) => x.id != "ge" && (A.on[x.id] || vede(x, A))) && !gruppi(A).length;
  return l.k.test(t) && (!l.and || l.and.test(t)) && (!l.not || !l.not.test(t));
};
export const att = (l, A) => A.on[l.id] ?? vede(l, A);

/** Risposte «No» nelle domande ancora attive. */
export const quantiNo = (A) =>
  L.filter((l) => att(l, A)).reduce((n, l) => n + l.q.filter((_, i) => A.a[l.id + i] == "n").length, 0);
