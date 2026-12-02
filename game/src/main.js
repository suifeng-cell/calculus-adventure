import Phaser from 'phaser';

import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import MenuScene from './scenes/MenuScene.js';
import MapScene from './scenes/MapScene.js';
import HudScene from './scenes/HudScene.js';
import BattleScene from './scenes/BattleScene.js';
import PauseScene from './scenes/PauseScene.js';
import PanelScene from './scenes/PanelScene.js';
import ShopScene from './scenes/ShopScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import EndingScene from './scenes/EndingScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: '#0b0e20',
  pixelArt: true,
  roundPixels: true,
  scale: {
    // RESIZE：画布始终等于窗口大小，横屏竖屏都能自适应
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  input: {
    activePointers: 3, // 手机：方向键 + 按钮可同时按
  },
  render: {
    antialias: false,
  },
  scene: [
    BootScene,
    TitleScene,
    MenuScene,
    MapScene,
    HudScene,
    BattleScene,
    PauseScene,
    PanelScene,
    ShopScene,
    GameOverScene,
    EndingScene,
  ],
};

const game = new Phaser.Game(config);

// 兜底：某些浏览器（尤其手机旋转后）窗口尺寸变化不会触发 Phaser 的父容器测量，
// 这里强制对齐一次，保证画布始终等于可视区域。
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (game.scale.width !== w || game.scale.height !== h) {
    game.scale.resize(w, h);
  }
});

// 调试用：控制台可访问
window.__GAME__ = game;

// 仅开发模式暴露存档对象，方便本地调试与自动化测试；生产构建会被剔除
if (import.meta.env.DEV) {
  import('./core/state.js').then((m) => {
    window.__STATE__ = m.GameState;
    window.__DEV_UNLOCK__ = () => import('./core/devtools.js').then((d) => d.applyDevUnlock(3));
  });
  import('./core/questSystem.js').then((m) => {
    window.__QS__ = m.QuestSystem;
  });
  import('./data/questionBank.js').then((m) => {
    window.__QB__ = m;
  });
}

game.events.once('ready', () => {
  const hint = document.getElementById('boot-hint');
  if (hint) hint.remove();
  console.log('[calculus-adventure] ready');
});
