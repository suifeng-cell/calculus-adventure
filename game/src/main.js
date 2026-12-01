import Phaser from 'phaser';

/**
 * 环境验证场景：
 * 1) Canvas 能正常渲染中文
 * 2) 键盘 / 触摸输入可用
 * 3) 缩放自适应（电脑与手机都铺满）
 * 4) 能加载本地资源（此处用程序生成的图形，无需外部素材）
 */
class ProbeScene extends Phaser.Scene {
  constructor() {
    super('ProbeScene');
    this.pressed = 0;
  }

  create() {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height * 0.28, '微积分冒险：公式之境', {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '44px',
        color: '#eaf0ff',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.42, '环境验证通过 ✅  Phaser + Vite 正常', {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '22px',
        color: '#7ee0b8',
      })
      .setOrigin(0.5);

    const formula = this.add
      .text(width / 2, height * 0.55, 'd/dx (xⁿ) = n·xⁿ⁻¹', {
        fontFamily: '"Cambria Math", Georgia, serif',
        fontSize: '34px',
        color: '#ffd782',
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: formula, alpha: 0.35, duration: 1200, yoyo: true, repeat: -1 });

    const orb = this.add.circle(width / 2, height * 0.72, 22, 0x5b8cff);
    this.tweens.add({
      targets: orb,
      x: { from: width * 0.25, to: width * 0.75 },
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const counter = this.add
      .text(width / 2, height * 0.86, '点击/触摸/按键试试（已响应 0 次）', {
        fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
        fontSize: '18px',
        color: '#9aa6d6',
      })
      .setOrigin(0.5);

    const bump = () => {
      this.pressed += 1;
      counter.setText(`点击/触摸/按键试试（已响应 ${this.pressed} 次）`);
      orb.setFillStyle(Phaser.Display.Color.RandomRGB(80, 220).color);
    };
    this.input.on('pointerdown', bump);
    this.input.keyboard.on('keydown-SPACE', bump);

    this.add
      .text(width / 2, height * 0.94, `${width}×${height} @ ${window.devicePixelRatio}x`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#4d5880',
      })
      .setOrigin(0.5);
  }
}

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: '#0d1030',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  scene: [ProbeScene],
};

const game = new Phaser.Game(config);

game.events.once('ready', () => {
  const hint = document.getElementById('boot-hint');
  if (hint) hint.remove();
  console.log('[probe] phaser ready', Phaser.VERSION);
});

window.__PROBE__ = { ok: true, phaser: Phaser.VERSION };
