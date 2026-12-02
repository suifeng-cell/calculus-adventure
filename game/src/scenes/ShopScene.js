import Phaser from 'phaser';
import { COLORS, FONT, panel, makeButton, fitSize } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { sfx } from '../core/audio.js';

/**
 * 行商（商店）
 *
 * 金币买消耗品与生命强化，公式残页换技能精研。
 * 作为覆盖场景打开，关掉后回到原场景。
 */
const ITEMS = [
  {
    id: 'potion',
    name: '回复药水',
    desc: '立即回复 40 点生命，战斗中可随时使用',
    price: 20,
    currency: 'gold',
    max: 5,
    owned: () => GameState.itemCount('potion'),
    buy: () => GameState.addItem('potion', 1),
    priceText: '20 金币',
  },
  {
    id: 'charm',
    name: '复活符',
    desc: '被击败时自动抵消一次死亡，以半血复活',
    price: 60,
    currency: 'gold',
    max: 1,
    owned: () => GameState.itemCount('charm'),
    buy: () => GameState.addItem('charm', 1),
    priceText: '60 金币',
  },
  {
    id: 'maxhp',
    name: '生命强化',
    desc: '生命上限永久 +15，最多 5 次',
    price: 80,
    currency: 'gold',
    max: 5,
    owned: () => GameState.data.upgrades.maxHp,
    buy: () => GameState.upgradeMaxHp(),
    priceText: '80 金币',
  },
  {
    id: 'dmg',
    name: '技能精研',
    desc: '所有技能伤害与治疗永久 +3，最多 5 次',
    price: 3,
    currency: 'fragments',
    max: 5,
    owned: () => GameState.data.upgrades.dmg,
    buy: () => GameState.upgradeDamage(),
    priceText: '3 张残页',
  },
];

export default class ShopScene extends Phaser.Scene {
  constructor() {
    super('Shop');
  }

  init(data) {
    const from = (data && data.from) || 'Map';
    this.from = Array.isArray(from) ? from : [from];
  }

  create() {
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));
    this.input.keyboard?.on('keydown-ESC', () => this.close());
  }

  close() {
    sfx.ui();
    const from = this.from.slice();
    this.scene.stop();
    for (const key of from) {
      if (this.scene.manager.getScene(key)) this.scene.resume(key);
    }
  }

  build() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const d = GameState.data;

    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.86).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => {});

    const w = Math.min(720, W - 24);
    const h = Math.min(620, H - 24);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border });

    this.add
      .text(x + 20, y + 16, '行商', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 22, 16, 24)}px`,
        color: COLORS.text,
        fontStyle: 'bold',
      })
      .setOrigin(0, 0);

    this.add
      .text(x + 20, y + 48, `金币 ${d.gold}　　公式残页 ${d.fragments}`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: COLORS.goldText,
      })
      .setOrigin(0, 0);

    makeButton(this, {
      x: x + w - 52,
      y: y + 34,
      w: 72,
      h: 32,
      label: '关闭',
      fontSize: 13,
      onClick: () => this.close(),
    });

    const rowH = Math.min(112, (h - 110) / ITEMS.length);
    ITEMS.forEach((item, i) => {
      const ry = y + 82 + i * rowH;
      const owned = item.owned();
      const maxed = owned >= item.max;
      const affordable = item.currency === 'gold' ? d.gold >= item.price : d.fragments >= item.price;

      const g = this.add.graphics();
      g.fillStyle(0x232a52, 0.55);
      g.fillRect(x + 16, ry, w - 32, rowH - 12);
      g.lineStyle(2, maxed ? COLORS.borderSoft : COLORS.borderSoft, 1);
      g.strokeRect(x + 17, ry + 1, w - 34, rowH - 14);

      this.add
        .text(x + 32, ry + 10, item.name, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 16, 12, 17)}px`,
          color: maxed ? COLORS.textFaint : COLORS.text,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0);

      this.add
        .text(x + w - 200, ry + 12, maxed ? '已达上限' : item.priceText, {
          fontFamily: FONT,
          fontSize: '13px',
          color: maxed ? COLORS.textFaint : COLORS.goldText,
        })
        .setOrigin(0, 0);

      this.add
        .text(x + w - 96, ry + 12, `已有 ${owned}/${item.max}`, {
          fontFamily: FONT,
          fontSize: '12px',
          color: COLORS.textDim,
        })
        .setOrigin(0, 0);

      this.add
        .text(x + 32, ry + 38, item.desc, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 12, 10, 13)}px`,
          color: COLORS.textDim,
          wordWrap: { width: w - 200 },
        })
        .setOrigin(0, 0);

      const canBuy = !maxed && affordable;
      makeButton(this, {
        x: x + w - 92,
        y: ry + rowH / 2 - 12,
        w: 96,
        h: 34,
        label: maxed ? '已满' : affordable ? '购买' : '不足',
        fontSize: 13,
        enabled: canBuy,
        onClick: () => this.buy(item),
      });
    });
  }

  buy(item) {
    const d = GameState.data;
    const ok = item.currency === 'gold' ? GameState.spendGold(item.price) : GameState.spendFragments(item.price);
    if (!ok) {
      sfx.wrong();
      return;
    }
    item.buy();
    GameState.save();
    sfx.confirm();
    this.build();
  }
}
