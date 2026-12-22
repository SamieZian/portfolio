// Saves progress in the player's browser (no server needed): stars, records, ghosts, achievements, settings.
window.RR = window.RR || {};

RR.Save = (function () {
  const KEY = 'rickshaw_rampage_save_v2';
  const GHOST_KEY = 'rickshaw_rampage_ghosts_v2';
  const defaults = () => ({
    levels: {},          // levelId -> { stars, best, done, skipped, attempts }
    skin: 'classic', unlockedSkins: ['classic'],
    muted: false, music: 0.7, sfx: 0.9,
    daily: {},           // 'YYYY-MM-DD' -> { best, stars }
    achievements: {},    // id -> timestamp
    stats: { plays: 0, wins: 0, ejected: 0, smooth: 0, honks: 0, moos: 0, coconuts: 0, perfect: 0, betrayals: 0 },
    seenTips: {}
  });
  let data = defaults(), ghosts = {};
  const isTest = /[?&](bot|unlockall)=/.test(location.search);

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); data = Object.assign(defaults(), d); data.stats = Object.assign(defaults().stats, d.stats || {}); }
      const g = localStorage.getItem(GHOST_KEY); if (g) ghosts = JSON.parse(g);
    } catch (e) { data = defaults(); ghosts = {}; }
    return data;
  }
  function save() { if (isTest) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage blocked: keep playing */ } }
  function saveGhosts() { if (isTest) return; try { localStorage.setItem(GHOST_KEY, JSON.stringify(ghosts)); } catch (e) { ghosts = {}; } }
  function totalStars() { return Object.values(data.levels).reduce((s, l) => s + (l.stars || 0), 0); }
  function attempt(id) { const l = data.levels[id] || (data.levels[id] = { stars: 0, best: null, done: false, attempts: 0 }); l.attempts = (l.attempts || 0) + 1; data.stats.plays++; save(); }
  function recordLevel(id, stars, time) {
    const prev = data.levels[id] || { stars: 0, best: null, attempts: 1 };
    const isRecord = prev.best == null || time < prev.best;
    data.levels[id] = { stars: Math.max(prev.stars || 0, stars), best: isRecord ? time : prev.best, done: true, skipped: false, attempts: prev.attempts || 1 };
    data.stats.wins++;
    save();
    return { isRecord, prevBest: prev.best };
  }
  function skipLevel(id) { const prev = data.levels[id]; if (!prev || !prev.done) data.levels[id] = Object.assign(prev || {}, { stars: 0, best: null, done: true, skipped: true }); save(); }
  function recordDaily(key, stars, time) {
    const prev = data.daily[key] || {};
    const isRecord = prev.best == null || time < prev.best;
    data.daily[key] = { stars: Math.max(prev.stars || 0, stars), best: isRecord ? time : prev.best };
    save();
    return { isRecord, prevBest: prev.best };
  }
  function getGhost(id) { return ghosts[id] || null; }
  function setGhost(id, frames) { ghosts[id] = frames; saveGhosts(); }
  function unlock(achId) { if (data.achievements[achId]) return false; data.achievements[achId] = Date.now(); save(); return true; }
  function reset() { data = defaults(); ghosts = {}; save(); saveGhosts(); }

  load();
  return { get data() { return data; }, load, save, totalStars, attempt, recordLevel, skipLevel, recordDaily, getGhost, setGhost, unlock, reset };
})();

// ---------------- achievements ----------------
RR.ACHIEVEMENTS = [
  { id: 'first_ride', name: 'First Fare', desc: 'Finish your first level.' },
  { id: 'zero_screams', name: 'Zero Screams', desc: 'Finish a level without anyone falling out.' },
  { id: 'butter', name: 'Butter Landing', desc: 'Land 10 smooth landings.' },
  { id: 'cow_whisperer', name: 'Cow Whisperer', desc: 'Make 5 cows moo at you.' },
  { id: 'bonk', name: 'Bonk!', desc: 'Get hit by a falling coconut.' },
  { id: 'betrayed', name: 'Trust Issues', desc: 'Get fooled by the road 3 times.' },
  { id: 'honk_master', name: 'Honk Master', desc: 'Honk 50 times. Nobody asked.' },
  { id: 'flying_auntie', name: 'Air Mail', desc: 'Send 25 passengers flying.' },
  { id: 'world1', name: 'Gully Graduate', desc: 'Finish every level in Gully Lanes.' },
  { id: 'world2', name: 'Ghat Master', desc: 'Finish every level in Ghat Roads.' },
  { id: 'world3', name: 'Monsoon Legend', desc: 'Finish every level in Monsoon Madness.' },
  { id: 'perfect10', name: 'Five-Star Driver', desc: 'Get 3 stars on 10 levels.' },
  { id: 'ghostbuster', name: 'Ghostbuster', desc: 'Beat your own ghost by 2 seconds.' },
  { id: 'daily', name: 'Daily Grind', desc: 'Finish a Daily Ride.' }
];
