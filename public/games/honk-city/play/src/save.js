// Local save: wallet, best shift, unlocked paints, settings, stats.
const KEY = 'honk_city_save_v1';
const isTest = /[?&]bot=/.test(location.search);
export class Save {
  constructor() {
    const d = { cash: 0, best: 0, bestFares: 0, paint: 'classic', paints: ['classic'], music: 0.6, sfx: 0.9, muted: false, stats: { fares: 0, honks: 0, chaos: 0, shifts: 0, air: 0 }, tutorial: false };
    try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); this.data = Object.assign(d, s || {}); this.data.stats = Object.assign(d.stats, (s && s.stats) || {}); }
    catch (e) { this.data = d; }
  }
  save() { if (isTest) return; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage blocked */ } }
  stat(k, n) { this.data.stats[k] = (this.data.stats[k] || 0) + (n || 1); }
}
