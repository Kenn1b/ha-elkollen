// Elkollen – lättbegriplig elpanel för Home Assistant. Läser dygnsvärden från HA:s långtidsstatistik + live-värden för idag.
// https://github.com/Kenn1b/ha-elkollen
const EK_DEFAULTS = {
  total: null,       // sensor med dygnets ackumulerade förbrukning i kWh, t.ex. från Tibber Pulse (krävs)
  cost: null,        // sensor med dygnets ackumulerade kostnad i kr (valfri)
  // Tibbers fakturadata (samma siffror som i Tibber-appen). Valfritt. Pulse används bara för dagar som inte är fakturerade än.
  billedKwh: null,   // t.ex. 'tibber:energy_consumption_<hem-id>'
  billedCost: null,  // t.ex. 'tibber:energy_totalcost_<hem-id>'
  days: 60,
  devices: [],       // [{ entity, name, where, server }] – dagliga utility_meter-sensorer i kWh
};

const EK_CSS = `
:host{--ek-accent:#e08a00;--ek-cool:#2f7d8c;--ek-good:#2e7d4f;--ek-bad:#b4462b;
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
@media (max-width:560px){.stats{grid-template-columns:1fr}.wrap{padding:12px}}
@media (prefers-reduced-motion:reduce){.fill{transition:none}}
`;

const ekFmt = (n, d = 1) => (n == null || isNaN(n)) ? '–' : n.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
const ekKr = n => (n == null || isNaN(n)) ? '–' : (Math.abs(n) < 10 ? ekFmt(n, 2) : ekFmt(n, 0)) + ' kr';
const ekIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ekParse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ekDay = s => ekParse(s).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
const ekAvg = a => { a = a.filter(v => v != null && !isNaN(v)); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; };
const ekNum = s => { const n = parseFloat(s); return isNaN(n) ? null : n; };
const ekStep = raw => { const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const ekEsc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

class ElkollenCard extends HTMLElement {
  setConfig(config) {
    this._cfg = { ...EK_DEFAULTS, ...(config || {}) };
    if (!this._cfg.total) throw new Error("Elkollen: ange 'total', en sensor med dygnets förbrukning i kWh.");
    this._devs = (this._cfg.devices || []).map((d, i) => ({ key: 'd' + i, ...d }));
    this._mode = 'kr';
    this._idx = null;
    this._hist = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = `<style>${EK_CSS}</style><div class="wrap" id="root"><div class="msg">Hämtar elhistorik…</div></div>`;
      this.shadowRoot.addEventListener('click', e => this._click(e));
      this._ro = new ResizeObserver(() => this._hist && this._renderChart());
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
      await this._fitModel(c);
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
    if (t.dataset.i != null) this._idx = +t.dataset.i;
    else if (t.dataset.act === 'prev' && this._idx > 0) this._idx--;
    else if (t.dataset.act === 'next' && this._idx < this._hist.length - 1) this._idx++;
    else if (t.dataset.act === 'kr' || t.dataset.act === 'kwh') this._mode = t.dataset.act;
    this._render();
  }

  // Pulse räknar ofta för högt, mest vid låg last. Timvis modell: Pulse ≈ a × verklig + c. Anpassas mot Tibbers timdata (14 dagar).
  async _fitModel(c) {
    this._model = null;
    if (!c.billedKwh) return;
    try {
      const st = new Date(); st.setHours(0, 0, 0, 0); st.setDate(st.getDate() - 14);
      const res = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: st.toISOString(), end_time: new Date().toISOString(), statistic_ids: [c.total, c.billedKwh], period: 'hour', types: ['change'] });
      const pm = new Map((res[c.total] || []).map(r => [+(typeof r.start === 'number' ? r.start : Date.parse(r.start)), r.change]));
      const pts = [];
      (res[c.billedKwh] || []).forEach(r => {
        const t = typeof r.start === 'number' ? r.start : Date.parse(r.start), x = r.change, y = pm.get(+t);
        if (x != null && y != null && x > 0 && y > 0.05 && y < 3 && y < x * 3) pts.push([x, y]);
      });
      if (pts.length < 72) return;
      const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
      const a = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
      const b = my - a * mx;
      if (a >= 1 && a <= 2.5 && b >= 0 && b <= 0.3) this._model = { a, b };
    } catch (e) { /* faller tillbaka på enkel kvot */ }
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

    const devCard = this._devs.length ? `
      <section class="card"><h2>Vart tog elen vägen?</h2><p class="muted small">Prylarna som mäts separat, sorterade efter vad de kostade. Resten av huset hamnar under "Övrigt".</p><ul class="bars">${this._bars(row, p)}</ul></section>` : '';
    root.innerHTML = `
      <header><div class="brand"><div class="bolt"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="#1d1503"/></svg></div><h1>Elkollen</h1></div>
        <span class="live"><i class="dot"></i>${billed ? 'Samma siffror som Tibber-appen · ' : ''}${H.length} dagar</span></header>
      <nav class="daynav"><button data-act="prev" aria-label="Föregående dag" ${i === 0 ? 'disabled' : ''}>‹</button>
        <div class="daylabel"><strong>${row.live ? 'Idag, ' : ''}${ekDay(row.datum)}</strong><span class="muted small">${row.live ? 'Uppdateras live' + (billed ? ' · uppskattat' : '') : row.est ? row.datum + ' · uppskattat' : row.datum}</span></div>
        <button data-act="next" aria-label="Nästa dag" ${i === H.length - 1 ? 'disabled' : ''}>›</button></nav>
      <section class="card"><span class="eyebrow">${row.live ? 'Så här mycket el har gått åt hittills' : 'Så här mycket el gick det åt'}</span>
        <div class="bigrow"><div><div class="eyebrow">Förbrukning</div><div class="value">${ekFmt(row.kwh, 1)}<span class="unit">kWh</span></div></div>
        <div class="kr"><div class="eyebrow">Kostnad</div><div class="value">${row.kostnad == null ? '–' : ekFmt(row.kostnad, row.kostnad < 100 ? 2 : 0)}<span class="unit">kr</span></div></div></div>
        <div class="verdict">${verdict}</div><div class="facts">${facts.map(f => `<p>${f}</p>`).join('')}</div></section>${devCard}
      <section class="card"><div class="head-row"><h2>De senaste dagarna</h2><div class="tabs">
        <button data-act="kr" aria-pressed="${this._mode === 'kr'}">Kronor</button><button data-act="kwh" aria-pressed="${this._mode === 'kwh'}">kWh</button></div></div>
        <div class="chart" id="chart"></div>
        <div class="legend"><span><i class="sw" style="background:var(--ek-accent)"></i>Vald dag</span><span><i class="sw" style="background:var(--ek-cool)"></i>Övriga dagar</span>${billed ? '<span><i class="sw" style="background:var(--ek-cool);opacity:.35"></i>Uppskattat (inte fakturerat än)</span>' : ''}<span><i class="sw" style="border-top:2px dashed var(--ek-muted);height:0;border-radius:0"></i>Snitt</span><span>Tryck på en stapel för att se den dagen.</span></div></section>
      <section class="card"><h2>${this._monthTitle(row)}</h2>${this._month(row)}</section>
      <section class="card"><h2>Bra att veta</h2><ul class="tips">${this._tips()}</ul></section>`;
    this._renderChart();
    const ch = this.shadowRoot.getElementById('chart'); if (ch && this._ro) { this._ro.disconnect(); this._ro.observe(ch); }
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
window.customCards = window.customCards || [];
window.customCards.push({ type: 'elkollen-card', name: 'Elkollen', description: 'Lättbegriplig vy över dygnets el och kostnad' });
