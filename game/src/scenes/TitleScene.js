import Phaser from 'phaser';
import { COLORS, FONT, MATH_FONT, label, fitSize } from '../core/ui.js';
import { TOTAL_QUESTIONS } from '../data/questionBank.js';
import { unlockAudio, sfx } from '../core/audio.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.buildLayout();
    this.scale.on('resize', this.buildLayout, this);

    this.input.once('pointerdown', () => this.go());
    this.input.keyboard?.once('keydown', () => this.go());

    this.time.addEvent({
      delay: 460,
      loop: true,
      callback: () => {
        if (!this.bobbers) return;
        for (const b of this.bobbers) {
          if (!b.spr.active) continue;
          b.f ^= 1;
          b.spr.setTexture(b.keys[b.f]);
          b.spr.y = b.baseY + (b.f ? -2 : 0);
        }
      },
    });
  }

  go() {
    unlockAudio();
    sfx.confirm();
    this.scale.off('resize', this.buildLayout, this);
    this.scene.start('Menu');
  }

  buildLayout() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const compact = H < 520;

    this.add.rectangle(0, 0, W, H, COLORS.bgDeep).setOrigin(0);
    // 低分辨率星空（硬像素点）
    const g = this.add.graphics();
    for (let i = 0; i < 60; i++) {
      const x = (i * 97) % W;
      const y = ((i * 61) % Math.floor(H * 0.55)) + 8;
      const c = i % 7 === 0 ? 0x6fa8ff : i % 3 === 0 ? 0x4a5288 : 0x333a63;
      g.fillStyle(c, 1);
      g.fillRect(x, y, 2, 2);
    }
    // 地面带
    const groundY = H - Math.max(70, H * 0.16);
    g.fillStyle(0x1a2340, 1);
    g.fillRect(0, groundY, W, H - groundY);
    g.fillStyle(0x252f52, 1);
    g.fillRect(0, groundY, W, 3);
    this.add.existing(g);

    const titleSize = fitSize(this, 62, 32, 76);
    const t1 = this.add
      .text(W / 2, H * 0.3, '微积分冒险', {
        fontFamily: FONT,
        fontSize: `${titleSize}px`,
        color: '#eaf0ff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    t1.setShadow(0, 4, '#05070f', 0, false, true);

    this.add
      .text(W / 2, H * 0.3 + titleSize * 0.86, '公 式 之 境', {
        fontFamily: FONT,
        fontSize: `${Math.round(titleSize * 0.42)}px`,
        color: '#9dc4ff',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    // 地面上的角色装饰
    const groundLevel = groundY + 14;
    const hero = this.add.image(W / 2 - 46, groundLevel, 'hero_side_0').setScale(3).setOrigin(0.5, 0.75);
    hero.setFlipX(true);
    const slime = this.add.image(W / 2 + 40, groundLevel, 'slime_0').setScale(3).setOrigin(0.5, 0.8);
    const ghost = this.add.image(W / 2 + 96, groundLevel - 4, 'ghost_0').setScale(3).setOrigin(0.5, 0.8);
    this.bobbers = [
      { spr: slime, keys: ['slime_0', 'slime_1'], baseY: slime.y, f: 0 },
      { spr: ghost, keys: ['ghost_0', 'ghost_1'], baseY: ghost.y, f: 0 },
    ];

    if (!compact) {
      this.add
        .text(W / 2, groundY - 46, 'd/dx (x³) = 3x²', {
          fontFamily: MATH_FONT,
          fontSize: `${fitSize(this, 26, 16, 30)}px`,
          color: '#5b6690',
        })
        .setOrigin(0.5);
    }

    const prompt = this.add
      .text(W / 2, H - 30, '点击屏幕 或 按任意键 开始', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 18, 13, 20)}px`,
        color: '#9aa3c7',
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });

    this.add
      .text(W - 12, H - 10, `题库 ${TOTAL_QUESTIONS} 题 · 已符号核验`, {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#4a5288',
      })
      .setOrigin(1, 1);
  }
}
