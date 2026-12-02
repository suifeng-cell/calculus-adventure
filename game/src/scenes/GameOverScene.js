import Phaser from 'phaser';
import { COLORS, FONT, panel, makeButton, fitSize } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { sfx } from '../core/audio.js';

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  init(data) {
    this.areaId = (data && data.areaId) || 'village';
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

    this.add.rectangle(0, 0, W, H, COLORS.bgDeep).setOrigin(0);
    const g = this.add.graphics();
    for (let i = 0; i < 40; i++) {
      g.fillStyle(i % 6 === 0 ? 0x33203a : 0x1a1c30, 1);
      g.fillRect((i * 127) % W, (i * 83) % H, 2, 2);
    }

    const w = Math.min(460, W - 32);
    const h = Math.min(340, H - 40);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    panel(this, x, y, w, h, { fill: COLORS.panel, border: 0x8a3f4a });

    this.add
      .text(W / 2, y + 28, '你被击倒了', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 28, 20, 30)}px`,
        color: COLORS.badText,
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0);

    this.add
      .text(
        W / 2,
        y + 74,
        `怪物趁你算错的时候给了致命一击。\n等级、金币和已解锁内容都会保留。\n目前：Lv.${d.level}　击败 ${d.stats.kills} 只　正确率 ${GameState.accuracy()}%`,
        {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 13, 11, 14)}px`,
          color: COLORS.textDim,
          align: 'center',
          lineSpacing: 7,
          wordWrap: { width: w - 48 },
        }
      )
      .setOrigin(0.5, 0);

    makeButton(this, {
      x: W / 2,
      y: y + h - 96,
      w: w - 64,
      h: 46,
      label: '回到村庄（恢复一半生命）',
      fontSize: 15,
      onClick: () => {
        const data = GameState.data;
        data.hp = Math.max(1, Math.ceil(data.maxHp / 2));
        data.area = 'village';
        GameState.save();
        sfx.confirm();
        this.scene.start('Map', { areaId: 'village' });
      },
    });

    makeButton(this, {
      x: W / 2,
      y: y + h - 42,
      w: w - 64,
      h: 34,
      label: '返回标题',
      fontSize: 13,
      onClick: () => {
        GameState.save();
        this.scene.start('Title');
      },
    });
  }
}
