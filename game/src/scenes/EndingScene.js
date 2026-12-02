import Phaser from 'phaser';
import { COLORS, FONT, MATH_FONT, panel, makeButton, fitSize } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { sfx } from '../core/audio.js';

export default class EndingScene extends Phaser.Scene {
  constructor() {
    super('Ending');
  }

  create() {
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));
  }

  build() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const d = GameState.data;

    this.add.rectangle(0, 0, W, H, 0x0a0d1e).setOrigin(0);
    const g = this.add.graphics();
    for (let i = 0; i < 70; i++) {
      const x = (i * 89) % W;
      const y = (i * 53) % H;
      g.fillStyle(i % 5 === 0 ? 0x6fa8ff : 0x2a3360, 1);
      g.fillRect(x, y, 2, 2);
    }

    this.add
      .text(W / 2, H * 0.14, '通　关', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 46, 28, 52)}px`,
        color: '#eaf0ff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setShadow(0, 4, '#05070f', 0, false, true);

    this.add
      .text(W / 2, H * 0.14 + 52, '微积分之主 · 极限　已被击败', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 15, 12, 16)}px`,
        color: COLORS.accentText,
      })
      .setOrigin(0.5);

    const w = Math.min(520, W - 32);
    const h = Math.min(240, H * 0.4);
    const x = (W - w) / 2;
    const y = H * 0.3;
    panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border });

    const lines = [
      `等级 Lv.${d.level}　金币 ${d.gold}　公式残页 ${d.fragments}`,
      `击败怪物 ${d.stats.kills} 只`,
      `答题 ${d.stats.correct + d.stats.wrong} 次，正确率 ${GameState.accuracy()}%，最高连击 ${d.stats.bestStreak}`,
      '',
      '你从村庄走到遗迹，靠的不是按键，而是那些',
      '被反复推导、验证过的公式。',
    ];

    this.add
      .text(x + 22, y + 20, lines.join('\n'), {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 13, 11, 15)}px`,
        color: COLORS.text,
        lineSpacing: 8,
        wordWrap: { width: w - 44 },
      })
      .setOrigin(0, 0);

    this.add
      .text(W / 2, y + h + 26, '∫ dx = x + C　—— 旅程本身，就是那个常数', {
        fontFamily: MATH_FONT,
        fontSize: `${fitSize(this, 15, 12, 17)}px`,
        color: '#5b6690',
      })
      .setOrigin(0.5);

    makeButton(this, {
      x: W / 2 - 86,
      y: H - 46,
      w: 150,
      h: 40,
      label: '继续探索',
      fontSize: 14,
      onClick: () => {
        GameState.data.hp = GameState.data.maxHp;
        GameState.save();
        sfx.confirm();
        this.scene.start('Map', { areaId: 'village' });
      },
    });

    makeButton(this, {
      x: W / 2 + 86,
      y: H - 46,
      w: 150,
      h: 40,
      label: '返回标题',
      fontSize: 14,
      onClick: () => {
        GameState.save();
        this.scene.start('Title');
      },
    });

    sfx.victory();
  }
}
