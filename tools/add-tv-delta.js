// Adds TradingView-style volume delta to replay/xau5m.json as field "tvd" (tenths, one value per 5m bar).
// TradingView's CVD (ta.requestUpAndDownVolume on 1m) counts each 1m bar's whole volume as buying when it
// closes above its open, selling when below; on a doji it compares with the previous close, else keeps the
// previous direction. Checked equal to TradingView's own output on BINANCE:XAUUSDT.P.
// Usage: node tools/add-tv-delta.js
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'replay', 'xau5m.json'), d = JSON.parse(fs.readFileSync(file, 'utf8'));
const end = d.t0 + d.n * d.step, tvd = new Array(d.n).fill(0), sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let t = d.t0 - 6e4 * 5, prevC = null, prevDir = 1, got = 0;
  while (t < end) {
    let k;
    for (let a = 0; ; a++) { try { const r = await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=1m&startTime=${t}&limit=1500`); if (!r.ok) throw new Error(r.status); k = await r.json(); break } catch (e) { if (a > 5) throw e; await sleep(2000 * (a + 1)) } }
    if (!k.length) break;
    for (const b of k) {
      const ot = b[0], o = +b[1], c = +b[4], v = +b[5];
      const dir = c > o ? 1 : c < o ? -1 : prevC == null ? prevDir : c > prevC ? 1 : c < prevC ? -1 : prevDir;
      prevDir = dir; prevC = c;
      const i = Math.floor((ot - d.t0) / d.step);
      if (i >= 0 && i < d.n) { tvd[i] += dir * v; got++ }
    }
    t = k[k.length - 1][0] + 6e4;
    if (got % 150000 < 1500) process.stdout.write(`${new Date(t).toISOString().slice(0, 10)} `);
    await sleep(150);
  }
  d.tvd = tvd.map(x => Math.round(x * 10));
  fs.writeFileSync(file, JSON.stringify(d));
  console.log(`\n1m bars used ${got} (expected ${d.n * 5}) · ${(fs.statSync(file).size / 1e6).toFixed(2)} MB`);
})();
