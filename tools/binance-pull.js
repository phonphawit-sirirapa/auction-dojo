// Downloads Binance klines with taker-buy volume (real per-bar delta) to data/binance-<symbol>-<interval>.json.
// Columns: t (open ms), o, h, l, c, v (base volume), tb (taker-buy base volume) -> delta = 2*tb - v.
// Usage: node tools/binance-pull.js XAUUSDT 15m futures [2025-12-16]   |   node tools/binance-pull.js PAXGUSDT 15m spot
const fs = require('fs'), path = require('path'), https = require('https');
const [sym, iv, mkt = 'futures', from] = process.argv.slice(2); // optional 4th arg: start date, e.g. 2025-12-16
const base = mkt === 'spot' ? 'https://api.binance.com/api/v3/klines' : 'https://fapi.binance.com/fapi/v1/klines', lim = mkt === 'spot' ? 1000 : 1500;
const get = (u) => new Promise((ok, no) => https.get(u, (r) => { let s = ''; r.on('data', (d) => (s += d)); r.on('end', () => (r.statusCode === 200 ? ok(JSON.parse(s)) : no(new Error(r.statusCode + ' ' + s)))); }).on('error', no));
(async () => {
  const out = { sym, iv, mkt, t: [], o: [], h: [], l: [], c: [], v: [], tb: [] }; let start = from ? Date.parse(from) : 0;
  for (;;) {
    const k = await get(`${base}?symbol=${sym}&interval=${iv}&limit=${lim}&startTime=${start}`);
    if (!k.length) break;
    for (const x of k) { if (out.t.length && x[0] <= out.t.at(-1)) continue; out.t.push(x[0]); out.o.push(+x[1]); out.h.push(+x[2]); out.l.push(+x[3]); out.c.push(+x[4]); out.v.push(+x[5]); out.tb.push(+x[9]); }
    start = k.at(-1)[0] + 1; if (k.length < lim) break; await new Promise((r) => setTimeout(r, 120));
  }
  if (Date.now() - out.t.at(-1) < 3 * 60e3) for (const f of ['t', 'o', 'h', 'l', 'c', 'v', 'tb']) out[f].pop(); // drop the bar still forming
  const file = path.join(__dirname, '..', 'data', `binance-${sym}-${iv}.json`);
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`${path.basename(file)}: ${out.t.length} bars ${new Date(out.t[0]).toISOString().slice(0, 10)} … ${new Date(out.t.at(-1)).toISOString().slice(0, 16)}`);
})().catch((e) => { console.error(e.message); process.exit(1); });
