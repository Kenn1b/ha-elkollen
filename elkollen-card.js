// Elkollen – lättbegriplig elpanel för Home Assistant. Läser dygnsvärden från HA:s långtidsstatistik + live-värden för idag.
// https://github.com/Kenn1b/ha-elkollen
const EK_VERSION = '1.1.0';
const EK_DEFAULTS = {
  total: null,       // sensor med dygnets ackumulerade förbrukning i kWh, t.ex. från Tibber Pulse (krävs)
  cost: null,        // sensor med dygnets ackumulerade kostnad i kr (valfri)
  // Tibbers fakturadata (samma siffror som i Tibber-appen). Valfritt. Pulse används bara för dagar som inte är fakturerade än.
  billedKwh: null,   // t.ex. 'tibber:energy_consumption_<hem-id>'
  billedCost: null,  // t.ex. 'tibber:energy_totalcost_<hem-id>'
  days: 60,
  devices: [],       // [{ entity, name, where, server, smart }] – dagliga utility_meter-sensorer i kWh
  // Tjänst som ger timpriser inkl. skatt och avgifter (valfri), t.ex. { domain: 'tibber_prices', service: 'get_chartdata' }.
  // Ger rutan Imorgon och elpriset i timvyn för dagar som inte är fakturerade.
  prices: null,
  blockHours: 3,     // längden på det billigaste fönstret i rutan Imorgon
};

const EK_CSS = `
:host{--ek-accent:#e08a00;--ek-cool:#2f7d8c;--ek-good:#2e7d4f;--ek-bad:#b4462b;--ek-mach:#7a5ea8;
  --ek-ink:var(--primary-text-color,#1d2a2e);--ek-muted:var(--secondary-text-color,#5d6b6f);
  --ek-line:var(--divider-color,#dde3e1);--ek-surface:var(--ha-card-background,var(--card-background-color,#fff));
  --ek-soft:var(--secondary-background-color,#f3f5f4);display:block}
*{box-sizing:border-box}
.wrap{max-width:780px;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:16px;color:var(--ek-ink);font-size:15px;line-height:1.5}
h1,h2{margin:0;font-weight:700;letter-spacing:-.01em}
h1{font-size:1.6rem} h2{font-size:1.2rem}
p{margin:0}
.muted{color:var(--ek-muted)} .small{font-size:.85rem}
.num,.v,.value,.vals,svg text{font-variant-numeric:tabular-nums}
header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px}
.bolt{width:34px;height:34px;border-radius:10px;background:var(--ek-accent);display:grid;place-items:center}
.live{font-size:.8rem;color:var(--ek-muted);display:flex;align-items:center;gap:6px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--ek-good)}
button{font:inherit;font-weight:600;border-radius:10px;border:1px solid var(--ek-line);background:var(--ek-surface);color:var(--ek-ink);cursor:pointer}
button:hover{border-color:var(--ek-accent)}
button:focus-visible{outline:3px solid var(--ek-accent);outline-offset:2px}
button:disabled{opacity:.35;cursor:default}
.daynav{display:flex;align-items:center;justify-content:space-between;gap:8px}
.daynav button{width:44px;height:44px;font-size:1.3rem}
.daylabel{text-align:center;min-width:0}
.daylabel strong{display:block;font-size:1.2rem}.daylabel strong::first-letter{text-transform:uppercase}
.card{background:var(--ek-surface);border:1px solid var(--ek-line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:14px;min-width:0;box-shadow:var(--ha-card-box-shadow,none)}
.eyebrow{font-size:.72rem;font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:var(--ek-muted)}
.bigrow{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.value{font-size:clamp(2rem,7vw,3rem);line-height:1.05;font-weight:700}
.unit{font-size:1rem;font-weight:500;color:var(--ek-muted);margin-left:4px}
.kr .value{color:var(--ek-accent)}
.verdict{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:12px;background:var(--ek-soft)}
.chip{flex:none;font-size:.8rem;font-weight:700;padding:3px 10px;border-radius:99px;color:#fff}
.chip.up{background:var(--ek-bad)} .chip.down{background:var(--ek-good)} .chip.same,.chip.live{background:var(--ek-cool)}
.facts{display:flex;flex-direction:column;gap:6px;color:var(--ek-muted)}
b{color:var(--ek-ink);font-weight:600}
ul{margin:0;padding:0;list-style:none}
.bars{display:flex;flex-direction:column;gap:12px}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:baseline}
.row .name{font-weight:600;min-width:0}
.row .name small{display:block;font-weight:400;color:var(--ek-muted);font-size:.8rem}
.vals{text-align:right;white-space:nowrap}
.vals .k{font-weight:600}
.vals .w{color:var(--ek-muted);font-size:.85rem;margin-left:8px}
.track{grid-column:1/-1;height:10px;border-radius:99px;background:var(--ek-soft);overflow:hidden}
.fill{display:block;height:100%;border-radius:99px;background:var(--ek-accent);transition:width .4s ease}
.row.other .fill{background:var(--ek-cool)}
.row.zero{opacity:.55}
.head-row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.tabs{display:flex;gap:6px}
.tabs button{padding:5px 12px;font-size:.82rem}
.tabs button[aria-pressed="true"]{background:var(--ek-ink);color:var(--ek-surface);border-color:var(--ek-ink)}
.chart svg{display:block;width:100%;height:auto}
.chart rect[data-i]{cursor:pointer}
.legend{display:flex;flex-wrap:wrap;gap:14px;font-size:.8rem;color:var(--ek-muted)}
.legend span{display:inline-flex;align-items:center;gap:6px}
.sw{width:12px;height:12px;border-radius:3px;display:inline-block}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.stat{padding:12px;border-radius:12px;background:var(--ek-soft);min-width:0}
.stat .l{font-size:.72rem;color:var(--ek-muted);font-weight:600;letter-spacing:.05em;text-transform:uppercase}
.stat .v{font-size:1.4rem;font-weight:700}
.stat .s{font-size:.8rem;color:var(--ek-muted)}
.tips{display:flex;flex-direction:column;gap:10px}
.tips li{padding-left:16px;position:relative}
.tips li::before{content:"";position:absolute;left:0;top:.6em;width:7px;height:7px;border-radius:50%;background:var(--ek-accent)}
.msg{padding:24px;text-align:center;color:var(--ek-muted)}
.hchart svg,.mini svg{display:block;width:100%;height:auto}
.facts p+p{margin-top:2px}
.tog{cursor:pointer;user-select:none;flex-wrap:nowrap}
.chev{flex:none;width:32px;height:32px;border-radius:50%;border:1px solid var(--ek-line);display:grid;place-items:center;color:var(--ek-muted)}
.tog:hover .chev{border-color:var(--ek-accent);color:var(--ek-ink)}
.tog:focus-visible{outline:3px solid var(--ek-accent);outline-offset:4px;border-radius:8px}
.chev svg{transition:transform .2s ease}
.card:not(.closed) .chev svg{transform:rotate(180deg)}
.body{display:flex;flex-direction:column;gap:14px}
.card.closed .body{display:none}
@media (max-width:560px){.stats{grid-template-columns:1fr}.wrap{padding:12px}}
@media (prefers-reduced-motion:reduce){.fill,.chev svg{transition:none}}
`;

const ekFmt = (n, d = 1) => (n == null || isNaN(n)) ? '–' : n.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
const ekKr = n => (n == null || isNaN(n)) ? '–' : (Math.abs(n) < 10 ? ekFmt(n, 2) : ekFmt(n, 0)) + ' kr';
const ekIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ekParse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ekDay = s => ekParse(s).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
const ekAvg = a => { a = a.filter(v => v != null && !isNaN(v)); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };
const ekNum = s => { const n = parseFloat(s); return isNaN(n) ? null : n; };
const ekStep = raw => { const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const ekHH = h => String(h).padStart(2, '0');
const ekBlock = (a, n, from = 0, max = false) => { let best = null; for (let h = from; h + n <= a.length; h++) { const w = a.slice(h, h + n); if (w.some(v => v == null)) continue; const v = w.reduce((s, x) => s + x, 0) / n; if (!best || (max ? v > best.avg : v < best.avg)) best = { h, avg: v }; } return best; };
const ekRanges = f => { const out = []; let s = null; f.forEach((on, h) => { if (on && s == null) s = h; if (s != null && (!on || h === f.length - 1)) { out.push(`${ekHH(s)}–${ekHH(on ? h + 1 : h)}`); s = null; } }); return out; };
const ekList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' och ' + a[a.length - 1];
const ekEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

class ElkollenCard extends HTMLElement {
  setConfig(config) {
    this._cfg = { ...EK_DEFAULTS, ...(config || {}) };
    if (!this._cfg.total) throw new Error("Elkollen: ange 'total', en sensor med dygnets förbrukning i kWh.");
    this._devs = (this._cfg.devices || []).map((d, i) => ({ key: 'd' + i, ...d }));
    this._mode = 'kr';
    this._idx = null;
    this._hist = null;
    try { this._open = JSON.parse(localStorage.getItem('elkollen-open') || '{}') || {}; } catch (e) { this._open = {}; }
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = `<style>${EK_CSS}</style><div class="wrap" id="root"><div class="msg">Hämtar elhistorik…</div></div>`;
      this.shadowRoot.addEventListener('click', e => this._click(e));
      this.shadowRoot.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act === 'tog') { e.preventDefault(); this._click(e); } });
      this._ro = new ResizeObserver(() => { if (this._hist) { this._renderChart(); this._renderHours(); } });
    }
  }
  getCardSize() { return 20; }

  set hass(hass) {
    this._hass = hass;
    const now = Date.now();
    if (!this._hist && !this._loading) this._load();
    else if (this._hist && now - (this._loadedAt || 0) > 30 * 60 * 1000 && !this._loading) this._load();
    else if (this._hist && now - (this._liveAt || 0) > 30000) { this._liveAt = now; this._applyLive(); this._render(); }
  }

  async _load() {
    this._loading = true;
    const c = this._cfg;
    const ids = [c.total, c.cost, c.billedKwh, c.billedCost, ...this._devs.map(d => d.entity)].filter(Boolean);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - c.days);
    try {
      const res = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: start.toISOString(), end_time: new Date().toISOString(), statistic_ids: ids, period: 'day', types: ['state', 'change'] });
      const byDate = new Map();
      const put = (id, key, type = 'state') => id && (res[id] || []).forEach(r => {
        const t = typeof r.start === 'number' ? r.start : Date.parse(r.start);
        const d = ekIso(new Date(t));
        if (!byDate.has(d)) byDate.set(d, { datum: d });
        byDate.get(d)[key] = r[type] == null ? null : +r[type];
      });
      put(c.total, 'pk'); put(c.cost, 'pc');
      put(c.billedKwh, 'bk', 'change'); put(c.billedCost, 'bc', 'change');
      this._devs.forEach(d => put(d.entity, d.key));
      this._hist = [...byDate.values()].sort((a, b) => a.datum.localeCompare(b.datum));
      // Pulse mäter inte exakt som elmätaren. Räkna fram skillnaden från dagar som finns i båda källorna.
      const both = this._hist.filter(r => r.bk > 0 && r.pk > 0).slice(-30);
      const sb = both.reduce((s, r) => s + r.bk, 0), sp = both.reduce((s, r) => s + r.pk, 0);
      this._ratio = both.length >= 3 && sp > 0 ? sb / sp : 1;
      await Promise.all([this._loadHours(c, start), this._loadPrices(c)]);
      this._fitModel();
      this._hist.forEach(r => this._finalize(r));
      this._loadedAt = this._liveAt = Date.now();
      this._error = null;
    } catch (e) {
      this._error = e && e.message ? e.message : String(e);
    }
    this._loading = false;
    if (this._hist) { this._applyLive(); }
    this._render();
  }

  _applyLive() {
    const today = ekIso(new Date()); const s = this._hass.states; const c = this._cfg;
    let row = this._hist.find(r => r.datum === today);
    if (!row) { row = { datum: today }; this._hist.push(row); }
    row.pk = ekNum(s[c.total]?.state) ?? row.pk;
    if (c.cost) row.pc = ekNum(s[c.cost]?.state) ?? row.pc;
    row.live = true;
    this._finalize(row);
    this._devs.forEach(d => { const v = ekNum(s[d.entity]?.state); if (v != null) row[d.key] = v; });
    this._hist = this._hist.filter(r => r.kwh != null || r.live);
    if (this._idx == null || this._idx >= this._hist.length) this._idx = this._hist.length - 1;
  }

  _click(e) {
    const t = e.target.closest('[data-act],[data-i]'); if (!t) return;
    if (t.dataset.act === 'tog') { const k = t.dataset.sec; this._open[k] = !this._open[k]; try { localStorage.setItem('elkollen-open', JSON.stringify(this._open)); } catch (err) { /* minns inte valet */ } this._render(); return; }
    if (t.dataset.i != null) this._idx = +t.dataset.i;
    else if (t.dataset.act === 'prev' && this._idx > 0) this._idx--;
    else if (t.dataset.act === 'next' && this._idx < this._hist.length - 1) this._idx++;
    else if (t.dataset.act === 'kr' || t.dataset.act === 'kwh') this._mode = t.dataset.act;
    this._render();
  }

  // Pulse räknar ofta för högt, mest vid låg last. Timvis modell: Pulse ≈ a × verklig + c. Anpassas mot Tibbers timdata (14 dagar).
  // Pulse räknar ofta för högt, mest vid låg last. Timvis modell: Pulse ≈ a × verklig + c. Anpassas mot Tibbers timdata (14 dagar).
  _fitModel() {
    this._model = null;
    try {
      const cut = ekIso(new Date(Date.now() - 14 * 864e5)), pts = [];
      (this._hours || new Map()).forEach((hs, d) => { if (d >= cut) hs.forEach(o => { const x = o.bk, y = o.pk; if (x != null && y != null && x > 0 && y > 0.05 && y < 3 && y < x * 3) pts.push([x, y]); }); });
      if (pts.length < 72) return;
      const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
      const a = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
      const b = my - a * mx;
      if (a >= 1 && a <= 2.5 && b >= 0 && b <= 0.3) this._model = { a, b };
    } catch (e) { /* faller tillbaka på enkel kvot */ }
  }

  // Timdata: mätaren, Tibbers fakturerade kWh/kostnad och de prisstyrda apparaterna, per dag och klocktimme.
  async _loadHours(c, start) {
    this._hours = new Map();
    const smart = this._devs.filter(d => d.smart);
    const ids = [c.total, c.billedKwh, c.billedCost, ...smart.map(d => d.entity)].filter(Boolean);
    try {
      const res = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: start.toISOString(), end_time: new Date().toISOString(), statistic_ids: ids, period: 'hour', types: ['change'] });
      const put = (id, key) => id && (res[id] || []).forEach(r => {
        if (r.change == null) return;
        const dt = new Date(typeof r.start === 'number' ? r.start : Date.parse(r.start)), d = ekIso(dt), h = dt.getHours();
        if (!this._hours.has(d)) this._hours.set(d, Array.from({ length: 24 }, () => ({})));
        const o = this._hours.get(d)[h], v = +r.change;
        o[key] = (o[key] || 0) + (key === 'bc' ? v : Math.max(0, v));
      });
      put(c.total, 'pk'); put(c.billedKwh, 'bk'); put(c.billedCost, 'bc'); smart.forEach(d => put(d.entity, d.key));
    } catch (e) { /* utan timdata visas inte timvyn */ }
  }

  // Timpriser för igår, idag och imorgon (svar i samma form som Tibber Prices get_chartdata).
  async _loadPrices(c) {
    this._prices = new Map(); this._tomorrow = null;
    const ps = c.prices;
    if (!ps || !ps.domain || !ps.service) return;
    try {
      const r = await this._hass.callWS({ type: 'call_service', domain: ps.domain, service: ps.service, service_data: { day: ['yesterday', 'today', 'tomorrow'], resolution: 'hourly', price_source: 'total', metadata: 'none' }, return_response: true });
      ((r && r.response && r.response.data) || []).forEach(p => {
        const dt = new Date(p.start_time), d = ekIso(dt);
        if (!this._prices.has(d)) this._prices.set(d, Array(24).fill(null));
        this._prices.get(d)[dt.getHours()] = +p.price_per_kwh;
      });
      const tm = new Date(); tm.setDate(tm.getDate() + 1);
      const t = this._prices.get(ekIso(tm));
      if (t && t.filter(v => v != null).length >= 20) this._tomorrow = t;
    } catch (e) { /* utan priser visas ingen imorgon-ruta */ }
  }

  // Pris per timme: Tibbers faktura i första hand, annars timpriserna.
  _hp(d) {
    const hs = this._hours && this._hours.get(d), pr = this._prices && this._prices.get(d);
    return Array.from({ length: 24 }, (_, h) => { const o = hs && hs[h]; if (o && o.bk > 0 && o.bc != null) return o.bc / o.bk; return pr ? pr[h] : null; });
  }
  // kWh per timme: fakturerat i första hand, annars mätaren korrigerad med modellen.
  _hk(d) {
    const hs = this._hours && this._hours.get(d); if (!hs) return null; const m = this._model;
    return hs.map(o => o.bk > 0 ? o.bk : o.pk != null ? (m ? Math.max(0, (o.pk - m.b) / m.a) : o.pk * this._ratio) : null);
  }
  _mh(d) {
    const hs = this._hours && this._hours.get(d), sm = this._devs.filter(x => x.smart);
    return hs ? hs.map(o => sm.reduce((s, x) => s + (o[x.key] || 0), 0)) : null;
  }
  _smartNames() { return ekList(this._devs.filter(d => d.smart).map(d => ekEsc((d.name || d.entity).toLowerCase()))); }

  // Ruta som kan fällas ihop: rubrik + sammanfattning syns alltid, resten när den är öppen.
  _sec(id, title, summary, body) {
    const open = !!this._open[id];
    const chev = `<span class="chev" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
    const head = body ? `<div class="head-row tog" data-act="tog" data-sec="${id}" role="button" tabindex="0" aria-expanded="${open}" aria-label="${ekEsc(title)}: ${open ? 'fäll ihop' : 'visa mer'}"><h2>${title}</h2>${chev}</div>` : `<div class="head-row"><h2>${title}</h2></div>`;
    return `<section class="card${open ? '' : ' closed'}">${head}${summary}${body ? `<div class="body">${body}</div>` : ''}</section>`;
  }

  _hoursCard(row) {
    const k = this._hk(row.datum);
    if (!k || !k.some(v => v != null)) return this._sec('timmar', 'Timme för timme', '<p class="muted">Det finns ingen timdata för den här dagen.</p>', '');
    const p = this._hp(row.datum), facts = [], smart = this._devs.filter(x => x.smart);
    let sk = 0, sc = 0; k.forEach((v, h) => { if (v != null && p[h] != null) { sk += v; sc += v * p[h]; } });
    const paid = sk > 0 ? sc / sk : null, avg = ekAvg(p);
    if (paid != null && avg) {
      const d = (paid - avg) / avg * 100;
      facts.push(`Du betalade i snitt <b>${ekFmt(paid, 2)} kr/kWh</b>${row.live ? ' hittills' : ''}. Dygnets snittpris ${row.live ? 'är' : 'var'} ${ekFmt(avg, 2)} kr, så elen gick åt ${Math.abs(d) < 2 ? 'ungefär jämnt över dygnet' : d < 0 ? `mest när den var billig, <b>${ekFmt(-d, 0)} % under snittet</b>` : `mest när den var dyr, <b>${ekFmt(d, 0)} % över snittet</b>`}.`);
    }
    const ph = p.map((v, h) => [v, h]).filter(x => x[0] != null);
    if (ph.length >= 20) { const lo = ph.reduce((a, b) => a[0] <= b[0] ? a : b), hi = ph.reduce((a, b) => a[0] >= b[0] ? a : b); facts.push(`Billigast ${row.live ? 'är' : 'var'} kl ${ekHH(lo[1])} (${ekFmt(lo[0], 2)} kr), dyrast kl ${ekHH(hi[1])} (${ekFmt(hi[0], 2)} kr).`); }
    const hs = this._hours.get(row.datum), runs = smart.map(x => { const r = ekRanges(hs.map(o => (o[x.key] || 0) > 0.05)); return r.length ? `${ekEsc((x.name || x.entity).toLowerCase())} kl ${ekList(r)}` : null; }).filter(Boolean);
    if (runs.length) { const t = ekList(runs); facts.push(t.charAt(0).toUpperCase() + t.slice(1) + '.'); }
    if (!facts.length) facts.push(`Förbrukningen ${row.live ? 'hittills idag' : 'den här dagen'}, timme för timme.`);
    return this._sec('timmar', 'Timme för timme', `<div class="facts">${facts.map(f => `<p>${f}</p>`).join('')}</div>`, `<div class="hchart" id="hchart"></div>
      <div class="legend"><span><i class="sw" style="background:var(--ek-cool);opacity:.6"></i>Hemmet, kWh</span>${smart.length ? '<span><i class="sw" style="background:var(--ek-mach)"></i>Prisstyrda apparater</span>' : ''}${p.some(v => v != null) ? '<span><i class="sw" style="border-top:2px solid var(--ek-accent);height:0;border-radius:0"></i>Elpris, kr/kWh</span>' : ''}</div>`);
  }

  _renderHours() {
    const box = this.shadowRoot.getElementById('hchart'); if (!box || !this._hist) return;
    const row = this._hist[this._idx], k = this._hk(row.datum), p = this._hp(row.datum), mh = this._mh(row.datum) || [];
    if (!k) return;
    const hasP = p.some(v => v != null);
    const W = Math.max(280, box.clientWidth || 600), Ht = 210, m = { l: 40, r: hasP ? 40 : 8, t: 26, b: 24 };
    const iw = W - m.l - m.r, ih = Ht - m.t - m.b, bw = iw / 24;
    const maxK = Math.max(...k.filter(v => v != null), 0.1), sk = ekStep(maxK / 4), topK = Math.ceil(maxK / sk) * sk;
    const pv = p.filter(v => v != null), maxP = Math.max(...pv, 0.5), sp = ekStep(maxP / 4), topP = Math.ceil(maxP / sp) * sp;
    const yk = v => m.t + ih - v / topK * ih, yp = v => m.t + ih - Math.max(0, v) / topP * ih;
    let s = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Förbrukning och elpris per timme">`;
    for (let v = 0; v <= topK + 1e-9; v += sk) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${yk(v)}" y2="${yk(v)}" stroke="var(--ek-line)"/><text x="${m.l - 6}" y="${yk(v) + 4}" text-anchor="end" font-size="11" fill="var(--ek-muted)">${ekFmt(v, sk < 1 ? 1 : 0)}</text>`;
    if (hasP) for (let v = 0; v <= topP + 1e-9; v += sp) s += `<text x="${W - m.r + 6}" y="${yp(v) + 4}" font-size="11" fill="var(--ek-accent)">${ekFmt(v, sp < 1 ? 1 : 0)}</text>`;
    s += `<text x="${m.l - 6}" y="${m.t - 14}" text-anchor="end" font-size="10" fill="var(--ek-muted)">kWh</text>${hasP ? `<text x="${W - m.r + 6}" y="${m.t - 14}" font-size="10" fill="var(--ek-accent)">kr</text>` : ''}`;
    k.forEach((v, h) => {
      const x = m.l + h * bw, mv = Math.min(mh[h] || 0, v || 0);
      if (v != null) s += `<rect x="${(x + bw * .12).toFixed(1)}" y="${yk(v).toFixed(1)}" width="${Math.max(2, bw * .76).toFixed(1)}" height="${(m.t + ih - yk(v)).toFixed(1)}" rx="2" fill="var(--ek-cool)" opacity=".6"/>`;
      if (mv > 0.01) s += `<rect x="${(x + bw * .12).toFixed(1)}" y="${yk(mv).toFixed(1)}" width="${Math.max(2, bw * .76).toFixed(1)}" height="${(m.t + ih - yk(mv)).toFixed(1)}" rx="2" fill="var(--ek-mach)"/>`;
    });
    let d = '', pen = false;
    p.forEach((v, h) => { if (v == null) { pen = false; return; } const x = m.l + h * bw; d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${yp(v).toFixed(1)}L${(x + bw).toFixed(1)},${yp(v).toFixed(1)}`; pen = true; });
    if (d) s += `<path d="${d}" fill="none" stroke="var(--ek-accent)" stroke-width="2" stroke-linejoin="round"/>`;
    if (row.live) { const now = new Date(), x = m.l + (now.getHours() + now.getMinutes() / 60) * bw; s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${m.t}" y2="${m.t + ih}" stroke="var(--ek-ink)" stroke-dasharray="3 3"/><text x="${x.toFixed(1)}" y="${m.t - 5}" text-anchor="middle" font-size="10" fill="var(--ek-ink)">nu</text>`; }
    for (let h = 0; h <= 24; h += 3) s += `<text x="${(m.l + h * bw).toFixed(1)}" y="${Ht - 7}" text-anchor="middle" font-size="11" fill="var(--ek-muted)">${ekHH(h)}</text>`;
    k.forEach((v, h) => { s += `<rect x="${(m.l + h * bw).toFixed(1)}" y="${m.t}" width="${bw.toFixed(1)}" height="${ih}" fill="transparent"><title>kl ${ekHH(h)}–${ekHH(h + 1)}: ${v != null ? ekFmt(v, 2) + ' kWh' : 'ingen data'}${(mh[h] || 0) > 0.01 ? `, varav prisstyrda apparater ${ekFmt(mh[h], 2)}` : ''}${p[h] != null ? ` · ${ekFmt(p[h], 2)} kr/kWh` : ''}</title></rect>`; });
    box.innerHTML = s + '</svg>';
  }

  _strip(a, from, best, n) {
    const W = 480, H = 86, m = { l: 2, r: 2, t: 6, b: 20 }, bw = (W - m.l - m.r) / 24, ih = H - m.t - m.b;
    const pv = a.filter(v => v != null), mx = Math.max(...pv, 0.1), so = [...pv].sort((x, y) => x - y);
    const q1 = so[Math.floor(so.length / 3)], q2 = so[Math.floor(so.length * 2 / 3)];
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Elpris per timme">`;
    a.forEach((v, h) => {
      if (v == null) return;
      const x = m.l + h * bw, y = m.t + ih - Math.max(0, v) / mx * ih, col = v <= q1 ? 'var(--ek-good)' : v >= q2 ? 'var(--ek-bad)' : 'var(--ek-cool)';
      s += `<rect x="${(x + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(m.t + ih - y).toFixed(1)}" rx="2" fill="${col}" opacity="${h < from ? .2 : .85}"><title>kl ${ekHH(h)}–${ekHH(h + 1)}: ${ekFmt(v, 2)} kr/kWh</title></rect>`;
    });
    if (best) s += `<rect x="${(m.l + best.h * bw).toFixed(1)}" y="${m.t - 3}" width="${(n * bw).toFixed(1)}" height="${ih + 5}" rx="4" fill="none" stroke="var(--ek-ink)" stroke-width="2" stroke-dasharray="4 3"/>`;
    for (let h = 0; h <= 24; h += 6) s += `<text x="${Math.min(W - 10, Math.max(10, m.l + h * bw)).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="12" fill="var(--ek-muted)">${ekHH(h)}</text>`;
    return s + '</svg>';
  }

  _tomorrowCard() {
    if (!this._prices || !this._prices.size) return '';
    const N = this._cfg.blockHours || 3, now = new Date(), t = this._tomorrow, today = this._prices.get(ekIso(now));
    const a = t || today; if (!a) return '';
    const from = t ? 0 : now.getHours(), best = ekBlock(a, N, from), worst = ekBlock(a, N, from, true);
    const rest = a.map((v, h) => [v, h]).filter(x => x[1] >= from && x[0] != null); if (!rest.length) return '';
    const avg = ekAvg(rest.map(x => x[0])), lo = rest.reduce((x, y) => x[0] <= y[0] ? x : y), hi = rest.reduce((x, y) => x[0] >= y[0] ? x : y);
    const tm = new Date(now); tm.setDate(tm.getDate() + 1);
    let intro = '';
    if (t) { const tavg = today ? ekAvg(today) : null; if (tavg) { const d = (avg - tavg) / tavg * 100; intro = Math.abs(d) < 5 ? `Ungefär samma pris som idag (${ekFmt(tavg, 2)} kr/kWh i snitt).` : `Elen blir i snitt <b>${ekFmt(Math.abs(d), 0)} % ${d < 0 ? 'billigare' : 'dyrare'}</b> än idag (${ekFmt(tavg, 2)} kr/kWh).`; } }
    else intro = 'Morgondagens priser kommer vid 13-tiden. Tills dess visas resten av idag.';
    const smart = this._devs.filter(d => d.smart);
    const typ = smart.map(d => ({ d, k: ekAvg(this._full().map(r => r[d.key]).filter(v => v > 0.2)) })).filter(x => x.k);
    const tips = [];
    if (best) tips.push(`Billigaste ${N} timmarna i rad: <b>kl ${ekHH(best.h)}–${ekHH(best.h + N)}</b>, i snitt ${ekFmt(best.avg, 2)} kr/kWh.${worst ? ` Dyrast är kl ${ekHH(worst.h)}–${ekHH(worst.h + N)} (${ekFmt(worst.avg, 2)} kr).` : ''}`);
    if (best && worst) typ.forEach(x => tips.push(`${ekEsc(x.d.name || x.d.entity)} (ca ${ekFmt(x.k, 1)} kWh per körning): <b>${ekKr(x.k * best.avg)}</b> i det billigaste fönstret, ${ekKr(x.k * worst.avg)} i det dyraste.`));
    if (best && t && smart.length) tips.push(`Med fördröjd start kan ${this._smartNames()} läggas i det billiga fönstret.`);
    return this._sec('imorgon', t ? 'Imorgon, ' + tm.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Resten av idag', intro ? `<p class="muted">${intro}</p>` : '', `<div class="stats"><div class="stat"><div class="l">Snittpris</div><div class="v">${ekFmt(avg, 2)} kr</div><div class="s">per kWh</div></div>
        <div class="stat"><div class="l">Billigast</div><div class="v">kl ${ekHH(lo[1])}</div><div class="s">${ekFmt(lo[0], 2)} kr/kWh</div></div>
        <div class="stat"><div class="l">Dyrast</div><div class="v">kl ${ekHH(hi[1])}</div><div class="s">${ekFmt(hi[0], 2)} kr/kWh</div></div></div>
      <div class="mini">${this._strip(a, from, best, N)}</div>
      <div class="legend"><span><i class="sw" style="background:var(--ek-good)"></i>Billig</span><span><i class="sw" style="background:var(--ek-cool)"></i>Normal</span><span><i class="sw" style="background:var(--ek-bad)"></i>Dyr</span><span><i class="sw" style="border:2px dashed var(--ek-ink);background:none"></i>Billigaste ${N} timmarna</span></div>
      <ul class="tips">${tips.map(x => `<li>${x}</li>`).join('')}</ul>`);
  }

  // Vad de prisstyrda apparaterna kostade per dygn jämfört med om de gått på dygnets snittpris.
  _smartDay(d) {
    const hs = this._hours && this._hours.get(d); if (!hs) return null;
    const p = this._hp(d); if (p.filter(v => v != null).length < 20) return null;
    const avg = ekAvg(p);
    return this._devs.filter(x => x.smart).map(dev => { let kwh = 0, cost = 0, ok = true; hs.forEach((o, h) => { const v = o[dev.key] || 0; if (v > 0) { if (p[h] == null) ok = false; else { kwh += v; cost += v * p[h]; } } }); return { dev, kwh, cost, ref: kwh * avg, ok }; });
  }
  _smartAgg(rows) {
    const agg = new Map();
    rows.forEach(r => { const s = this._smartDay(r.datum); if (!s) return; s.forEach(x => { if (!x.ok || x.kwh < 0.05) return; const a = agg.get(x.dev.key) || { dev: x.dev, kwh: 0, cost: 0, ref: 0, runs: 0 }; a.kwh += x.kwh; a.cost += x.cost; a.ref += x.ref; if (x.kwh > 0.2) a.runs++; agg.set(x.dev.key, a); }); });
    return [...agg.values()];
  }
  _smartCard(row) {
    if (!this._hours || !this._hours.size || !this._devs.some(d => d.smart)) return '';
    const ym = row.datum.slice(0, 7), mon = ekParse(ym + '-01').toLocaleDateString('sv-SE', { month: 'long' }), names = this._smartNames();
    const items = this._smartAgg(this._hist.filter(r => r.datum.startsWith(ym)));
    if (!items.length) return this._sec('smart', `Elprisstyrningen i ${mon}`, `<p class="muted">${names.charAt(0).toUpperCase() + names.slice(1)} har inte körts den här månaden än.</p>`, '');
    const sum = a => a.reduce((s, x) => s + x.ref - x.cost, 0), sv = sum(items), sAll = sum(this._smartAgg(this._hist));
    const mx = Math.max(...items.map(x => Math.abs(x.ref - x.cost)), 0.001);
    items.sort((x, y) => (y.ref - y.cost) - (x.ref - x.cost));
    const li = items.map(x => { const v = x.ref - x.cost; return `<li class="row"><span class="name">${ekEsc(x.dev.name || x.dev.entity)}<small>körd ${x.runs} ${x.runs === 1 ? 'dag' : 'dagar'} · ${ekFmt(x.kwh, 1)} kWh · betalade ${ekFmt(x.cost / x.kwh, 2)} kr/kWh, snittet var ${ekFmt(x.ref / x.kwh, 2)} kr</small></span>
        <span class="vals"><span class="k">${ekKr(Math.abs(v))}</span><span class="w">${v >= 0 ? 'sparat' : 'dyrare'}</span></span>
        <span class="track"><span class="fill" style="width:${(Math.abs(v) / mx * 100).toFixed(1)}%;background:var(${v >= 0 ? '--ek-good' : '--ek-bad'})"></span></span></li>`; }).join('');
    return this._sec('smart', `Elprisstyrningen i ${mon}`, `<p class="muted">${sv >= 0 ? 'Sparat' : 'Kostat extra'} <b>${ekKr(Math.abs(sv))}</b> på ${names}, jämfört med om de hade gått på dygnets snittpris.</p>`, `<ul class="bars">${li}</ul>
      <p class="muted small">Senaste ${this._hist.length} dagarna: ${sAll >= 0 ? 'sparat' : 'kostat extra'} ca ${ekKr(Math.abs(sAll))}. Timpriset kommer från Tibbers faktura, eller från timpristjänsten när dagen inte är fakturerad än. Dagar utan timpriser räknas inte.</p>`);
  }
  _hoursIn(r) {
    const d0 = ekParse(r.datum), d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    const end = r.live ? Math.min(Date.now(), d1.getTime()) : d1.getTime();
    return Math.max(0, (end - d0.getTime()) / 3600000);
  }
  _finalize(r) {
    const billed = !!this._cfg.billedKwh;
    if (r.bk != null && r.bk > 0) { r.kwh = r.bk; r.kostnad = r.bc ?? null; r.est = false; }
    else if (r.pk != null) {
      const m = this._model;
      r.kwh = m ? Math.max(0, (r.pk - m.b * this._hoursIn(r)) / m.a) : r.pk * this._ratio;
      r.kostnad = r.pc != null ? (r.pk > 0 ? r.pc * r.kwh / r.pk : 0) : null;
      r.est = billed;   // utan fakturadata är mätarens värde det slutgiltiga
    }
    else { r.kwh = null; r.kostnad = null; r.est = false; }
  }
  _price(r) { return (r && r.kwh > 0 && r.kostnad != null) ? r.kostnad / r.kwh : null; }
  _full() { return this._hist.filter(r => !r.live && !r.est); }

  _render() {
    const root = this.shadowRoot.getElementById('root');
    if (this._error && !this._hist) { root.innerHTML = `<div class="msg">Kunde inte hämta statistik från Home Assistant.<br><small>${ekEsc(this._error)}</small></div>`; return; }
    if (!this._hist || !this._hist.length) return;
    const billed = !!this._cfg.billedKwh;
    const H = this._hist, i = this._idx, row = H[i];
    const prev = H.slice(Math.max(0, i - 30), i).filter(r => !r.live && !r.est && r.kwh != null);
    const a = ekAvg(prev.map(r => r.kwh));
    const p = this._price(row), avgP = ekAvg(prev.map(r => this._price(r)));

    let verdict;
    if (row.live) {
      verdict = `<span class="chip live">Pågår</span><p>Dagen är inte slut än.${billed ? ' Siffrorna är en uppskattning från mätaren och byts mot Tibbers exakta värden när dagen är fakturerad.' : ''}${a ? ` Ett vanligt helt dygn ligger på ungefär <b>${ekFmt(a, 1)} kWh</b>.` : ''}</p>`;
    } else if (row.est) {
      verdict = `<span class="chip live">Uppskattat</span><p>Tibber har inte skickat de exakta siffrorna för den här dagen än, så värdet är uppskattat från mätaren.</p>`;
    } else if (a && row.kwh != null && prev.length >= 3) {
      const d = (row.kwh - a) / a * 100;
      verdict = Math.abs(d) < 5 ? `<span class="chip same">Som vanligt</span><p>Ungefär lika mycket som ett vanligt dygn.</p>`
        : `<span class="chip ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${ekFmt(Math.abs(d), 0)} %</span><p>${d > 0 ? 'Mer' : 'Mindre'} än vanligt. Ett normalt dygn brukar ligga på ungefär <b>${ekFmt(a, 1)} kWh</b>. <span class="small">(snitt av ${prev.length} dagar innan)</span></p>`;
    } else verdict = `<p>Det behövs några dagar till innan det går att jämföra med ett vanligt dygn.</p>`;

    const facts = [];
    if (p != null) {
      let t = `Elen kostade i snitt <b>${ekFmt(p, 2)} kr per kWh</b>${row.live ? ' hittills idag' : ' den här dagen'}`;
      if (avgP) { const d = (p - avgP) / avgP * 100; t += Math.abs(d) < 5 ? ', ett normalt pris.' : d > 0 ? `, dyrare än vanligt (${ekFmt(avgP, 2)} kr).` : `, billigare än vanligt (${ekFmt(avgP, 2)} kr).`; } else t += '.';
      facts.push(t);
    }
    if (row.kwh != null) facts.push(`Det är lika mycket el som en vanlig LED-lampa drar om den lyser i <b>${ekFmt(row.kwh * 1000 / 8 / 24, 0)} dygn</b> i sträck.`);

    const top = this._devs.map(d => ({ d, k: row[d.key] || 0 })).sort((x, y) => y.k - x.k)[0];
    const topTxt = top && top.k > 0 ? `${ekEsc(top.d.name || top.d.entity)} ${row.live ? 'har dragit' : 'drog'} mest av prylarna som mäts separat: <b>${ekFmt(top.k, top.k < 1 ? 2 : 1)} kWh</b>${p != null ? ` (${ekKr(top.k * p)})` : ''}.` : 'Ingen av prylarna som mäts separat har använts.';
    const devCard = this._devs.length ? `
      ${this._sec('vart', 'Vart tog elen vägen?', `<p class="muted">${topTxt}</p>`, `<p class="muted small">Prylarna som mäts separat, sorterade efter vad de kostade. Resten av huset hamnar under "Övrigt".</p><ul class="bars">${this._bars(row, p)}</ul>`)}` : '';
    const last = this._full().slice(-30), dayAvg = ekAvg(last.map(r => r.kostnad));
    const daysTxt = dayAvg != null ? `Ett vanligt dygn kostar ca <b>${ekKr(dayAvg)}</b>, snittet av de senaste ${last.length} dagarna.` : (last.length ? `Ett vanligt dygn ligger på ca <b>${ekFmt(ekAvg(last.map(r => r.kwh)), 1)} kWh</b>, snittet av de senaste ${last.length} dagarna.` : 'Det behövs fler dagar för att räkna ett snitt.');
    const monthBody = this._month(row), monthTxt = this._monthSum;
    root.innerHTML = `
      <header><div class="brand"><div class="bolt"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="#1d1503"/></svg></div><h1>Elkollen</h1></div>
        <span class="live"><i class="dot"></i>${billed ? 'Samma siffror som Tibber-appen · ' : ''}${H.length} dagar</span></header>
      ${this._tomorrowCard()}
      <nav class="daynav"><button data-act="prev" aria-label="Föregående dag" ${i === 0 ? 'disabled' : ''}>‹</button>
        <div class="daylabel"><strong>${row.live ? 'Idag, ' : ''}${ekDay(row.datum)}</strong><span class="muted small">${row.live ? 'Uppdateras live' + (billed ? ' · uppskattat' : '') : row.est ? row.datum + ' · uppskattat' : row.datum}</span></div>
        <button data-act="next" aria-label="Nästa dag" ${i === H.length - 1 ? 'disabled' : ''}>›</button></nav>
      <section class="card"><span class="eyebrow">${row.live ? 'Så här mycket el har gått åt hittills' : 'Så här mycket el gick det åt'}</span>
        <div class="bigrow"><div><div class="eyebrow">Förbrukning</div><div class="value">${ekFmt(row.kwh, 1)}<span class="unit">kWh</span></div></div>
        <div class="kr"><div class="eyebrow">Kostnad</div><div class="value">${row.kostnad == null ? '–' : ekFmt(row.kostnad, row.kostnad < 100 ? 2 : 0)}<span class="unit">kr</span></div></div></div>
        <div class="verdict">${verdict}</div><div class="facts">${facts.map(f => `<p>${f}</p>`).join('')}</div></section>
      ${this._hoursCard(row)}${devCard}
      ${this._sec('dagar', 'De senaste dagarna', `<p class="muted">${daysTxt}</p>`, `<div class="tabs">
        <button data-act="kr" aria-pressed="${this._mode === 'kr'}">Kronor</button><button data-act="kwh" aria-pressed="${this._mode === 'kwh'}">kWh</button></div>
        <div class="chart" id="chart"></div>
        <div class="legend"><span><i class="sw" style="background:var(--ek-accent)"></i>Vald dag</span><span><i class="sw" style="background:var(--ek-cool)"></i>Övriga dagar</span>${billed ? '<span><i class="sw" style="background:var(--ek-cool);opacity:.35"></i>Uppskattat (inte fakturerat än)</span>' : ''}<span><i class="sw" style="border-top:2px dashed var(--ek-muted);height:0;border-radius:0"></i>Snitt</span><span>Tryck på en stapel för att se den dagen.</span></div>`)}
      ${this._sec('manad', this._monthTitle(row), `<p class="muted">${monthTxt}</p>`, monthBody)}
      ${this._smartCard(row)}
      ${this._sec('tips', 'Bra att veta', '<p class="muted">Räknat på de senaste 30 dagarna.</p>', `<ul class="tips">${this._tips()}</ul>`)}`;
    this._renderChart();
    const ch = this.shadowRoot.getElementById('chart'); if (ch && this._ro) { this._ro.disconnect(); this._ro.observe(ch); }
    this._renderHours(); const hc = this.shadowRoot.getElementById('hchart'); if (hc && this._ro) this._ro.observe(hc);
  }

  _bars(row, p) {
    const items = this._devs.map(d => ({ ...d, kwh: row[d.key] ?? null }));
    const measured = items.reduce((s, d) => s + (d.kwh || 0), 0);
    const other = row.kwh != null ? Math.max(0, row.kwh - measured) : null;
    items.sort((x, y) => (y.kwh || 0) - (x.kwh || 0));
    const all = [{ name: 'Övrigt i hemmet', where: 'Kyl, frys, lampor, TV, element m.m.', kwh: other, other: true }, ...items];
    const max = Math.max(...all.map(d => d.kwh || 0), 0.001), total = row.kwh || measured || 1;
    return all.map(d => {
      const k = d.kwh, cost = (k != null && p != null) ? k * p : null;
      const sub = k ? ` · ${ekFmt(k / total * 100, 0)} % av dygnet` : (k === 0 ? ' · användes inte' : '');
      return `<li class="row${d.other ? ' other' : ''}${!k ? ' zero' : ''}"><span class="name">${ekEsc(d.name || d.entity)}<small>${ekEsc(d.where || '')}${sub}</small></span>
        <span class="vals"><span class="k">${cost != null ? ekKr(cost) : '–'}</span><span class="w">${k != null ? ekFmt(k, k < 1 ? 2 : 1) + ' kWh' : 'ingen data'}</span></span>
        <span class="track"><span class="fill" style="width:${((k || 0) / max * 100).toFixed(1)}%"></span></span></li>`;
    }).join('');
  }

  _renderChart() {
    const box = this.shadowRoot.getElementById('chart'); if (!box) return;
    const H = this._hist, W = Math.max(280, box.clientWidth || 600), Ht = 220, m = { l: 44, r: 8, t: 14, b: 28 };
    const n = Math.min(30, H.length); let start = Math.max(0, H.length - n); if (this._idx < start) start = this._idx;
    const data = H.slice(start, start + n), kr = this._mode === 'kr';
    const val = r => kr ? r.kostnad : r.kwh;
    const vals = data.map(val).filter(v => v != null), maxV = Math.max(...vals, 1);
    const step = ekStep(maxV / 4), top = Math.ceil(maxV / step) * step;
    const iw = W - m.l - m.r, ih = Ht - m.t - m.b, bw = iw / data.length, y = v => m.t + ih - (v / top) * ih;
    const a = ekAvg(data.filter(r => !r.est).map(val));
    const lab = v => kr ? ekKr(v) : ekFmt(v, 1) + ' kWh';
    let s = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Stapeldiagram per dag">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--ek-line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ek-muted)">${ekFmt(v, step < 1 ? 1 : 0)}</text>`;
    s += `<text x="${m.l - 6}" y="${m.t - 4}" text-anchor="end" font-size="10" fill="var(--ek-muted)">${kr ? 'kr' : 'kWh'}</text>`;
    const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(iw / 46))));
    data.forEach((r, j) => {
      const v = val(r), gi = start + j, sel = gi === this._idx, x = m.l + j * bw;
      if (v != null) s += `<rect x="${(x + bw * .15).toFixed(1)}" y="${y(v).toFixed(1)}" width="${Math.max(2, bw * .7).toFixed(1)}" height="${(m.t + ih - y(v)).toFixed(1)}" rx="3" fill="${sel ? 'var(--ek-accent)' : 'var(--ek-cool)'}" opacity="${sel ? 1 : r.est ? .35 : .7}"/>`;
      s += `<rect data-i="${gi}" x="${x.toFixed(1)}" y="${m.t}" width="${bw.toFixed(1)}" height="${ih}" fill="transparent"><title>${r.datum}${r.live ? ' (pågår)' : r.est ? ' (uppskattat)' : ''}: ${v != null ? lab(v) : '–'}</title></rect>`;
      if (j % every === 0 || sel) { const d = ekParse(r.datum); s += `<text x="${(x + bw / 2).toFixed(1)}" y="${Ht - 8}" text-anchor="middle" font-size="11" fill="${sel ? 'var(--ek-ink)' : 'var(--ek-muted)'}" font-weight="${sel ? 600 : 400}">${d.getDate()}/${d.getMonth() + 1}</text>`; }
    });
    if (a) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(a)}" y2="${y(a)}" stroke="var(--ek-muted)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - m.r}" y="${y(a) - 5}" text-anchor="end" font-size="11" fill="var(--ek-muted)">snitt ${lab(a)}</text>`;
    box.innerHTML = s + '</svg>';
  }

  _monthTitle(row) { return 'Månaden: ' + ekParse(row.datum.slice(0, 7) + '-01').toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' }); }
  _month(row) {
    const billed = !!this._cfg.billedKwh;
    const ym = row.datum.slice(0, 7), md = this._hist.filter(r => r.datum.startsWith(ym) && !r.est);
    const sumK = md.reduce((s, r) => s + (r.kwh || 0), 0), sumC = md.reduce((s, r) => s + (r.kostnad || 0), 0);
    const d0 = ekParse(ym + '-01'), dim = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
    const full = md.filter(r => !r.live), complete = full.length >= dim;
    const fullC = full.reduce((s, r) => s + (r.kostnad || 0), 0);
    const forecast = !complete && full.length >= 3 ? fullC / full.length * dim : null;
    const pd = new Date(d0.getFullYear(), d0.getMonth() - 1, 1), pym = ekIso(pd).slice(0, 7);
    const pm = this._hist.filter(r => r.datum.startsWith(pym) && !r.est), pC = pm.reduce((s, r) => s + (r.kostnad || 0), 0);
    let note = '';
    if (pm.length >= 20 && full.length) {
      const d = (fullC / full.length - pC / pm.length) / (pC / pm.length) * 100;
      note = `Jämfört med ${pd.toLocaleDateString('sv-SE', { month: 'long' })} (${ekKr(pC)}${pm.length < new Date(pd.getFullYear(), pd.getMonth() + 1, 0).getDate() ? ' för de dagar som finns' : ' totalt'}) kostar elen ${Math.abs(d) < 5 ? 'ungefär lika mycket' : d > 0 ? ekFmt(d, 0) + ' % mer' : ekFmt(-d, 0) + ' % mindre'} per dag.`;
    }
    if (!complete) note += (note ? ' ' : '') + 'Månaden är inte slut ännu, så siffrorna växer.' + (billed ? ' Summan räknar bara dagar som Tibber har fakturerat, precis som Tibber-appen.' : '');
    this._monthSum = complete ? `Hela månaden kostade <b>${ekKr(sumC)}</b> för ${ekFmt(sumK, 0)} kWh.` : `Hittills <b>${ekKr(sumC)}</b>${forecast ? `, hela månaden blir ca <b>${ekKr(Math.round(forecast / 10) * 10)}</b>` : ''}.`;
    return `<div class="stats">
      <div class="stat"><div class="l">Hittills</div><div class="v">${ekKr(sumC)}</div><div class="s">${ekFmt(sumK, 0)} kWh${md.length ? ' t.o.m. ' + ekParse(md[md.length - 1].datum).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }) : ''}</div></div>
      <div class="stat"><div class="l">Per dag i snitt</div><div class="v">${ekKr(full.length ? fullC / full.length : null)}</div><div class="s">${ekFmt(full.length ? full.reduce((s, r) => s + (r.kwh || 0), 0) / full.length : null, 1)} kWh</div></div>
      ${complete ? `<div class="stat"><div class="l">Snittpris</div><div class="v">${ekFmt(sumK ? sumC / sumK : null, 2)} kr</div><div class="s">per kWh</div></div>`
        : `<div class="stat"><div class="l">Hela månaden blir ca</div><div class="v">${forecast ? ekKr(Math.round(forecast / 10) * 10) : '–'}</div><div class="s">om resten av månaden blir likadan</div></div>`}
    </div><p class="muted small">${note}</p>`;
  }

  _tips() {
    const recent = this._full().slice(-30), tips = [];
    const avgP = ekAvg(recent.map(r => this._price(r)));
    const srv = this._devs.find(d => d.server);
    if (srv && avgP) { const v = ekAvg(recent.map(r => r[srv.key])); if (v) tips.push(`${ekEsc(srv.name)} står på dygnet runt och drar ungefär <b>${ekFmt(v, 2)} kWh per dag</b>. Det blir runt <b>${ekKr(Math.round(v * avgP * 365 / 50) * 50)} per år</b> med dagens elpriser.`); }
    const tork = this._devs.find(d => /tork/i.test(d.name || ''));
    if (tork && avgP) { const runs = recent.filter(r => r[tork.key] > 0.2); if (runs.length) { const per = ekAvg(runs.map(r => r[tork.key])); tips.push(`Torktumlaren använder ca <b>${ekFmt(per, 1)} kWh</b> de dagar den körs, ungefär <b>${ekKr(per * avgP)}</b>. Att hänga tvätten på tork sparar det beloppet varje gång.`); } }
    const pr = recent.filter(r => this._price(r) != null);
    if (pr.length >= 5) {
      const ch = pr.reduce((x, y) => this._price(x) < this._price(y) ? x : y), de = pr.reduce((x, y) => this._price(x) > this._price(y) ? x : y);
      tips.push(`Billigaste dagen nyligen var <b>${ekDay(ch.datum)}</b> (${ekFmt(this._price(ch), 2)} kr/kWh), dyraste var <b>${ekDay(de.datum)}</b> (${ekFmt(this._price(de), 2)} kr/kWh). Priset varierar mycket, så tvätt och disk lönar sig att köra när elen är billig.`);
    }
    if (this._devs.length) {
      const meas = ekAvg(recent.map(r => r.kwh ? this._devs.reduce((t, d) => t + (r[d.key] || 0), 0) / r.kwh * 100 : null));
      if (meas != null) tips.push(`Prylarna som mäts separat står för ungefär <b>${ekFmt(meas, 0)} %</b> av elen. Resten går till sånt som inte har en egen mätare, till exempel kyl, frys, belysning och värme.`);
    }
    return tips.map(t => `<li>${t}</li>`).join('') || '<li>Det behövs fler dagar för att visa tips.</li>';
  }
}
if (!customElements.get('elkollen-card')) customElements.define('elkollen-card', ElkollenCard);
console.info(`%c ELKOLLEN %c ${EK_VERSION} `, 'color:#1d1503;background:#e08a00;font-weight:700', 'color:#e08a00');
window.customCards = window.customCards || [];
window.customCards.push({ type: 'elkollen-card', name: 'Elkollen', description: 'Lättbegriplig vy över dygnets el och kostnad' });
