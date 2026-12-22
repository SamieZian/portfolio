// Starts the game once the fonts are ready (so text never pops in with the wrong font).
window.RR = window.RR || {};

(function () {
  const params = new URLSearchParams(location.search);
  function start() {
    const config = {
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: '#231b55',
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      physics: { default: 'matter', matter: { gravity: { y: 1 }, positionIterations: 8, velocityIterations: 6, debug: params.get('debug') === '1', autoUpdate: false } },
      input: { activePointers: 4 },
      render: { antialias: true, roundPixels: false },
      fps: { target: 60 },
      scene: [RR.BootScene, RR.MenuScene, RR.LevelSelectScene, RR.GarageScene, RR.AwardsScene, RR.GameScene, RR.UIScene]
    };
    RR.game = new Phaser.Game(config);
    window.__rr = RR;
  }
  const fonts = document.fonts ? Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('600 20px "Fredoka"'), document.fonts.load('500 20px "Fredoka"')]) : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).then(start, start);

  // Pause when the tab is hidden (portals require this).
  document.addEventListener('visibilitychange', () => {
    const g = RR.game && RR.game.scene.getScene('Game');
    if (document.hidden && g && g.scene.isActive() && (g.state === 'playing' || g.state === 'ready')) g.togglePause();
  });
})();
