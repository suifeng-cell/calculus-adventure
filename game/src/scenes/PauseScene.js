import Phaser from 'phaser';
import { COLORS, FONT, panel, makeButton, fitSize } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { sfx, isMuted, setMuted } from '../core/audio.js';

export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  init(data) {
    const from = (data && data.from) || 'Map';
    this.from = Array.isArray(from) ? from : [from];
  }

  create() {
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));
    this.input.keyboard?.on('keydown-ESC', () => this.resumeGame());
  }

  build() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;

    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.78).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => {});

    const w = Math.min(340, W - 32);
    const h = Math.min(330, H - 40);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border });

    this.add
      .text(W / 2, y + 26, '暂停', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 24, 18, 26)}px`,
        color: COLORS.text,
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0);

    this.add
      .text(W / 2, y + 58, `${GameState.data.area === 'village' ? '初始村庄' : GameState.data.area === 'forest' ? '导数森林' : '积分遗迹'}　Lv.${GameState.data.level}`, {
        fontFamily: FONT,
        fontSize: '12px',
        color: COLORS.textDim,
      })
      .setOrigin(0.5, 0);

    const btnW = w - 56;
    const btnH = 46;
    const actions = [
      { label: '继续游戏', onClick: () => this.resumeGame() },
      {
        label: '保存进度',
        onClick: () => {
          const ok = GameState.save();
          sfx.confirm();
          this.add
            .text(W / 2, y + h - 22, ok ? '已保存' : '保存失败：浏览器禁用了本地存储', {
              fontFamily: FONT,
              fontSize: '12px',
              color: ok ? COLORS.goodText : COLORS.badText,
            })
            .setOrigin(0.5, 1);
        },
      },
      {
        label: isMuted() ? '音效：关' : '音效：开',
        onClick: () => {
          setMuted(!isMuted());
          sfx.ui();
          this.build();
        },
      },
      {
        label: '我卡住了 · 回到出生点',
        onClick: () => {
          sfx.confirm();
          const map = this.scene.get('Map');
          this.scene.stop();
          for (const key of this.from.slice()) {
            if (this.scene.manager.getScene(key)) this.scene.resume(key);
          }
          if (map && map.escape) map.escape();
        },
      },
      { label: '返回标题', onClick: () => this.goTitle() },
    ];

    actions.forEach((a, i) => {
      makeButton(this, {
        x: W / 2,
        y: y + 92 + i * (btnH + 10) + btnH / 2,
        w: btnW,
        h: btnH,
        label: a.label,
        fontSize: 16,
        onClick: a.onClick,
      });
    });
  }

  resumeGame() {
    sfx.ui();
    const from = this.from.slice();
    this.scene.stop();
    for (const key of from) {
      if (this.scene.manager.getScene(key)) this.scene.resume(key);
    }
  }

  goTitle() {
    sfx.confirm();
    GameState.save();
    for (const key of this.from) this.scene.stop(key);
    this.scene.stop();
    this.scene.start('Title');
  }
}
