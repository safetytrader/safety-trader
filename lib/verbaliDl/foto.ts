// @ts-nocheck
/* eslint-disable */
// Foto e meteo del verbale DL: stesse regole del verbale CSE (foto ridotta, data, ora e coordinate nella fascia sotto l'immagine).
const giorno = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
const it = (s) => (s ? s.split("-").reverse().join("/") : "da fissare");

export async function riduci(file) {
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
export async function exif(file) {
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
export const posizione = () =>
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
export const adesso = () => {
  const d = new Date();
  return giorno() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};
const quando = (q) => it(q.slice(0, 10)) + " alle " + q.slice(11);
const grd = (x, p, n) => Math.abs(x).toFixed(5) + "° " + (x < 0 ? n : p);
export const info = (f) => [
  f.q
    ? "Scattata il " + quando(f.q) + (f.qm ? " (data inserita a mano)" : "")
    : "Data di scatto non disponibile" + (f.ag ? ", aggiunta il " + quando(f.ag) : ""),
  f.la != null
    ? `Coordinate ${grd(f.la, "N", "S")}, ${grd(f.lo, "E", "O")}` + (f.ac ? ` (± ${f.ac} m)` : "") + (f.gm ? " (inserite a mano)" : "")
    : "Coordinate non disponibili",
];
export async function timbra(b, righe) {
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
export async function ridotta(b) {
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
export const CIELO = (c) =>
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
