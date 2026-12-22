// One small layer for ads, so the same game works on CrazyGames, Poki, or your own site.
// - On CrazyGames: load their SDK v3 script before this file (see index-crazygames.html).
// - On Poki: load the Poki SDK script before this file (see index-poki.html).
// - Locally: a fake "Ad break" screen shows for 2 seconds so you can test the flow.
//   Add ?noads=1 to the URL to turn the fake ads off.
window.RR = window.RR || {};

RR.Ads = (function () {
  const params = new URLSearchParams(location.search);
  const noAds = params.get('noads') === '1';
  let provider = 'mock';
  let lastBreak = 0;
  const MIN_GAP_MS = 180000; // at most one between-level ad every 3 minutes

  function detect() {
    if (noAds) return 'none';
    if (window.CrazyGames && window.CrazyGames.SDK) return 'crazygames';
    if (window.PokiSDK) return 'poki';
    return params.get('ads') === 'mock' ? 'mock' : 'none'; // portfolio build: no ads, fake ad screen only on ?ads=mock
  }

  async function init() {
    provider = detect();
    try {
      if (provider === 'crazygames') await window.CrazyGames.SDK.init();
      if (provider === 'poki') await window.PokiSDK.init();
    } catch (e) { console.warn('Ad SDK init failed, continuing without ads', e); provider = 'none'; }
    lastBreak = Date.now(); // no ad right at the start
    return provider;
  }

  function loadingFinished() {
    try {
      if (provider === 'crazygames') window.CrazyGames.SDK.game.loadingStop();
      if (provider === 'poki') window.PokiSDK.gameLoadingFinished();
    } catch (e) {}
  }
  function gameplayStart() {
    try {
      if (provider === 'crazygames') window.CrazyGames.SDK.game.gameplayStart();
      if (provider === 'poki') window.PokiSDK.gameplayStart();
    } catch (e) {}
  }
  function gameplayStop() {
    try {
      if (provider === 'crazygames') window.CrazyGames.SDK.game.gameplayStop();
      if (provider === 'poki') window.PokiSDK.gameplayStop();
    } catch (e) {}
  }

  function mockAd(label, done) {
    const el = document.getElementById('ad-overlay');
    const txt = document.getElementById('ad-text');
    if (!el) { done(true); return; }
    txt.textContent = label;
    el.style.display = 'flex';
    RR.Audio.setMuted(RR.Save.data.muted); // keep setting
    setTimeout(() => { el.style.display = 'none'; done(true); }, 2000);
  }

  // Between-level ad. Calls done() when the game can continue.
  function commercialBreak(done) {
    const now = Date.now();
    if (provider === 'none' || now - lastBreak < MIN_GAP_MS) { done(); return; }
    lastBreak = now;
    gameplayStop();
    try {
      if (provider === 'crazygames') {
        window.CrazyGames.SDK.ad.requestAd('midgame', { adFinished: done, adError: done, adStarted: () => {} });
        return;
      }
      if (provider === 'poki') { window.PokiSDK.commercialBreak().then(done, done); return; }
    } catch (e) { done(); return; }
    mockAd('A short ad would play here (between levels).', done);
  }

  // Rewarded ad. Calls done(true) only if the player watched it fully.
  function rewarded(done) {
    gameplayStop();
    if (provider === 'none') { done(true); return; } // no ads configured: just give the reward
    try {
      if (provider === 'crazygames') {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adFinished: () => done(true), adError: () => done(false), adStarted: () => {}
        });
        return;
      }
      if (provider === 'poki') { window.PokiSDK.rewardedBreak().then((ok) => done(!!ok), () => done(false)); return; }
    } catch (e) { done(false); return; }
    mockAd('A rewarded ad would play here. Reward unlocked after it.', done);
  }

  return {
    init, loadingFinished, gameplayStart, gameplayStop, commercialBreak, rewarded,
    get provider() { return provider; }
  };
})();
