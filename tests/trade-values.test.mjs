// The trade values (the balance meter, the sign-and-trade suggestion, the
// random trades) come finished from hoopsmatic.com, /api/rm-tm-values: no page
// here works them out or reads the sheet they are made from.
// Run: node tests/trade-values.test.mjs

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let failed = 0;
const ok = (name, cond, detail) => { console.log((cond ? 'PASS  ' : 'FAIL  ') + name); if (!cond) { failed++; if (detail !== undefined) console.log('        ' + JSON.stringify(detail)); } };

for (const f of ['index.html', 'trade-machine-market.html']) {
  const t = read(f);
  ok(f + ': works no value out', !/function computeTradeValues|parseTradeValueCSV|TV_CSV_URL|1310971167/.test(t));
}

const html = read('index.html');
const block = html.slice(html.indexOf('    // ========== TRADE VALUES'), html.indexOf('    // ===== AUTO-DERIVE COOLING PERIOD'));
const lookup = html.match(/    let tradeValueMapLower = new Map\(\);[^\n]*\n    function getTradeValue\([\s\S]*?\n    \}/)[0];
async function run(answer) {
  const asked = []; let drawn = 0;
  const ctx = { Map, Object, fetch: async (u) => { asked.push(u); return answer(); }, renderTradeStatus: () => { drawn++; } };
  vm.createContext(ctx);
  vm.runInContext(block + lookup + '\nthis.size = () => tradeValueMapLower.size; this.value = getTradeValue;', ctx);
  await new Promise((r) => setTimeout(r, 5));
  return { asked, drawn, size: ctx.size(), value: ctx.value };
}
const good = await run(() => ({ ok: true, json: async () => ({ good: 'x', values: { 'test guard': 12345678, 'big man jr.': 0 } }) }));
ok('asks hoopsmatic.com once, then redraws the trade', good.asked.join() === '/api/rm-tm-values' && good.drawn === 1 && good.size === 2, good);
ok('a player is found however his name is written', good.value(' Test GUARD ') === 12345678 && good.value('Nobody') === undefined);
for (const [name, answer] of [['refused', () => ({ ok: false, json: async () => ({}) })], ['another shape', () => ({ ok: true, json: async () => ({}) })], ['no network', () => { throw new Error('offline'); }]]) {
  const r = await run(answer);
  ok('no values (' + name + '): none are set, so the meter stays hidden', r.size === 0 && r.drawn === 0);
}
process.exit(failed ? 1 : 0);
