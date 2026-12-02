import Phaser from 'phaser';
import { COLORS, FONT, MATH_FONT, label, fitSize } from '../core/ui.js';
import { TOTAL_QUESTIONS } from '../data/questionBank.js';
import { unlockAudio, sfx } from '../core/audio.js';

/** 开始界面：夜空渐变 + 远山剪影 + 飘浮公式 + 角色列队 */
const FLOATING = ['∫', 'd/dx', 'Σ', 'π', 'lim', '∂', '√', '∞', 'ln', 'θ'];

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.building = true;
    this.buildLayout();
    this.building = false;
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));

    this.input.once('pointerdown', () => this.go());
    this.input.keyboard?.once('keydown', () => this.go());

    // 角色两帧摆动
    this.time.addEvent({
      delay: 460,
      loop: true,
      callback: () => {
        if (!this.bobbers) return;
        for (const b of this.bobbers) {
          if (!b.spr.active) continue;
          b.f ^= 1;
          b.spr.setTexture(b.keys[b.f]);
          b.spr.y = b.baseY + (b.f ? -3 : 0);
        }
      },
    });

    // 飘浮公式：缓慢上浮，出界后回收
    this.time.addEvent({
      delay: 900,
      loop: true,
      callback: () => this.spawnFormula(),
    });
    for (let i = 0; i < 5; i++) this.spawnFormula(true);
  }

  onResize() {
    if (this.building) return;
    this.building = true;
    this.buildLayout();
    this.building = false;
  }

  go() {
    unlockAudio();
    sfx.confirm();
    this.scale.off('resize', this.onResize, this);
    this.scene.start('Menu');
  }

  spawnFormula(initial = false) {
    const W = this.scale.width;
    const H = this.scale.height;
    const ch = Phaser.Utils.Array.GetRandom(FLOATING);
    const size = Phaser.Math.Between(16, 30);
    const t = this.add
      .text(Phaser.Math.Between(20, W - 20), initial ? Phaser.Math.Between(60, Math.round(H * 0.5)) : H * 0.86, ch, {
        fontFamily: MATH_FONT,
        fontSize: `${size}px`,
        color: '#4a6ba8',
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(2);

    this.tweens.add({ targets: t, alpha: { from: 0, to: Phaser.Math.FloatBetween(0.18, 0.42) }, duration: 1200 });
    this.tweens.add({
      targets: t,
      y: -40,
      duration: Phaser.Math.Between(9000, 15000),
      ease: 'Linear',
      onComplete: () => t.destroy(),
    });
  }

  buildLayout() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const compact = H < 560;

    // ── 夜空渐变（12 条色带）──
    const sky = this.add.graphics().setDepth(0);
    const top = [10, 14, 32];
    const bottom = [40, 52, 100];
    const bands = Math.max(60, Math.round(H / 6));
    for (let i = 0; i < bands; i++) {
      const f = i / (bands - 1);
      const c = Phaser.Display.Color.Interpolate.RGBWithRGB(
        top[0], top[1], top[2],
        bottom[0], bottom[1], bottom[2],
        bands - 1, i
      );
      sky.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      sky.fillRect(0, (H * i) / bands, W, H / bands + 1);
      void f;
    }

    // ── 星星 ──
    const stars = this.add.graphics().setDepth(1);
    for (let i = 0; i < 80; i++) {
      const x = (i * 137.5) % W;
      const y = ((i * 73.3) % Math.floor(H * 0.62)) + 6;
      const r = i % 11 === 0 ? 2 : 1;
      const c = i % 7 === 0 ? 0xa8ccff : i % 3 === 0 ? 0x6a7ab8 : 0x3d4470;
      stars.fillStyle(c, 1);
      stars.fillRect(Math.round(x), Math.round(y), r, r);
    }

    // ── 远山两层剪影 ──
    const hill = this.add.graphics().setDepth(2);
    const baseY = H * 0.72;
    hill.fillStyle(0x1b2547, 1);
    hill.beginPath();
    hill.moveTo(0, baseY + 30);
    for (let x = 0; x <= W; x += 24) {
      const h = Math.sin(x * 0.006) * 26 + Math.sin(x * 0.017 + 1.7) * 12;
      hill.lineTo(x, baseY - h);
    }
    hill.lineTo(W, H);
    hill.lineTo(0, H);
    hill.closePath();
    hill.fillPath();

    hill.fillStyle(0x141d3a, 1);
    hill.beginPath();
    hill.moveTo(0, baseY + 70);
    for (let x = 0; x <= W; x += 20) {
      const h = Math.cos(x * 0.009 + 0.6) * 18 + Math.cos(x * 0.021) * 8;
      hill.lineTo(x, baseY + 42 - h);
    }
    hill.lineTo(W, H);
    hill.lineTo(0, H);
    hill.closePath();
    hill.fillPath();

    // ── 地面 ──
    const groundY = H - Math.max(64, H * 0.15);
    const g = this.add.graphics().setDepth(3);
    g.fillStyle(0x22314f, 1);
    g.fillRect(0, groundY, W, H - groundY);
    g.fillStyle(0x33507a, 1);
    g.fillRect(0, groundY, W, 2);
    // 草地小点
    for (let i = 0; i < 70; i++) {
      const x = (i * 89) % W;
      const y = groundY + 8 + ((i * 37) % Math.max(8, H - groundY - 14));
      g.fillStyle(i % 3 === 0 ? 0x3c5f8a : 0x2b4066, 1);
      g.fillRect(x, y, 2, 2);
    }

    // ── 标题 ──
    const titleSize = fitSize(this, 64, 30, 78);
    const t1 = this.add
      .text(W / 2, H * 0.245, '微积分冒险', {
        fontFamily: FONT,
        fontSize: `${titleSize}px`,
        color: '#eef3ff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(6);
    t1.setShadow(0, 5, '#04060f', 8, false, true);

    // 标题下方一条发光细线
    const lineW = Math.min(W * 0.5, 360);
    const glow = this.add.graphics().setDepth(6);
    glow.fillStyle(0x6fa8ff, 0.5);
    glow.fillRect(W / 2 - lineW / 2, H * 0.245 + titleSize * 0.62, lineW, 2);
    glow.fillStyle(0x9dc4ff, 0.85);
    glow.fillRect(W / 2 - lineW / 4, H * 0.245 + titleSize * 0.62, lineW / 2, 2);

    this.add
      .text(W / 2, H * 0.245 + titleSize * 0.92, '公 式 之 境', {
        fontFamily: FONT,
        fontSize: `${Math.max(13, Math.round(titleSize * 0.4))}px`,
        color: '#9dc4ff',
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setDepth(6);

    // ── 角色列队 ──
    this.bobbers = [];
    const groundLevel = groundY + 10;
    const scale = compact ? 2 : 3;
    const hero = this.add.image(W / 2 - 62, groundLevel, 'hero_side_0').setScale(scale).setOrigin(0.5, 0.85);
    hero.setFlipX(true).setDepth(5);

    const lineup = [
      { key: 'slime', dx: 30, y: groundLevel },
      { key: 'wolf', dx: 92, y: groundLevel },
      { key: 'ghost', dx: 150, y: groundLevel - 6 },
    ];
    for (const item of lineup) {
      if (W / 2 + item.dx > W - 20) continue;
      const spr = this.add.image(W / 2 + item.dx, item.y, `${item.key}_0`).setScale(scale).setOrigin(0.5, 0.85).setDepth(5);
      this.bobbers.push({ spr, keys: [`${item.key}_0`, `${item.key}_1`], baseY: spr.y, f: 0 });
    }

    // ── 飘浮公式文案 ──
    if (!compact) {
      this.add
        .text(W / 2, groundY - 62, '每答对一题，技能才打得中', {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 15, 12, 16)}px`,
          color: '#7c88b8',
        })
        .setOrigin(0.5)
        .setDepth(6);
    }

    // ── 开始提示 ──
    const promptY = H - Math.max(28, H * 0.045);
    const promptBG = this.add.graphics().setDepth(6);
    const promptText = this.add
      .text(W / 2, promptY, '点击屏幕 或 按任意键 开始', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 17, 13, 18)}px`,
        color: '#c9d4f5',
      })
      .setOrigin(0.5)
      .setDepth(7);
    const pw = promptText.width + 34;
    promptBG.fillStyle(0x0a1024, 0.72);
    promptBG.fillRect(W / 2 - pw / 2, promptY - 16, pw, 32);
    promptBG.lineStyle(1, 0x3a4a80, 1);
    promptBG.strokeRect(W / 2 - pw / 2 + 0.5, promptY - 15.5, pw - 1, 31);
    this.tweens.add({ targets: promptText, alpha: 0.4, duration: 950, yoyo: true, repeat: -1 });

    // ── 角落信息 ──
    this.add
      .text(W - 12, H - 8, `题库 ${TOTAL_QUESTIONS} 题 · 已符号核验`, {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#3f4a78',
      })
      .setOrigin(1, 1)
      .setDepth(7);

    this.add
      .text(12, H - 8, 'v3.0', {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#3f4a78',
      })
      .setOrigin(0, 1)
      .setDepth(7);
  }
}
