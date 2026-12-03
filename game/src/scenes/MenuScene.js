import Phaser from 'phaser';
import { COLORS, FONT, label, makeButton, panel, fitSize, textStyle } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { TOTAL_QUESTIONS, TOPIC_LABELS } from '../data/questionBank.js';
import { sfx } from '../core/audio.js';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    this.modal = null;
    this.buildLayout();
    this.scale.on('resize', this.buildLayout, this);
    this.input.keyboard?.on('keydown-ESC', () => this.closeModal());

    // 从标题画面点进来时，同一次点击会落在新场景的按钮上，先锁一小会儿输入
    this.input.enabled = false;
    this.time.delayedCall(280, () => {
      this.input.enabled = true;
    });
  }

  shutdown() {
    this.scale.off('resize', this.buildLayout, this);
  }

  buildLayout() {
    this.closeModal(false);
    this.children.removeAll(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const portrait = H > W;
    const hasSave = GameState.hasSave();

    this.add.rectangle(0, 0, W, H, COLORS.bgDeep).setOrigin(0);
    const g = this.add.graphics();
    for (let i = 0; i < 45; i++) {
      const x = (i * 113) % W;
      const y = (i * 71) % H;
      g.fillStyle(i % 5 === 0 ? 0x2a3360 : 0x1c2244, 1);
      g.fillRect(x, y, 2, 2);
    }

    const titleSize = fitSize(this, 40, 24, 46);
    this.add
      .text(W / 2, H * 0.12, '微积分冒险：公式之境', {
        fontFamily: FONT,
        fontSize: `${titleSize}px`,
        color: '#eaf0ff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.add
      .text(W / 2, H * 0.12 + titleSize * 0.95, '答对，才打得中', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 14, 11, 15)}px`,
        color: '#6f7db5',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    const btnW = Math.min(320, W * 0.72);
    const btnH = portrait ? 54 : Math.min(56, H * 0.09);
    const gap = btnH + 14;
    const startY = H * 0.36;

    const items = [
      {
        label: hasSave ? '继续冒险' : '开始冒险',
        enabled: true,
        onClick: () => this.startGame(hasSave),
      },
      {
        label: '新的冒险',
        enabled: hasSave,
        onClick: () => {
          GameState.reset();
          this.startGame(false);
        },
      },
      {
        label:
          GameState.data.endlessBest > 0
            ? `无尽模式（最高 ${GameState.data.endlessBest} 层）`
            : '无尽模式',
        enabled: true,
        onClick: () => this.startEndless(),
      },
      { label: '操作方法', enabled: true, onClick: () => this.showHelp() },
      { label: '关于数学核查', enabled: true, onClick: () => this.showAbout() },
    ];

    // 仅开发模式：方便试玩时直接看到后期内容，生产构建里会被整体剔除
    if (import.meta.env.DEV) {
      items.push({
        label: '试玩辅助 · 解锁全部内容',
        enabled: true,
        fill: 0x3a2b52,
        border: 0x8a77c4,
        textColor: '#c9b8f0',
        onClick: () => {
          import('../core/devtools.js').then((m) => {
            m.applyDevUnlock(3);
            sfx.confirm();
            this.scale.off('resize', this.buildLayout, this);
            this.scene.start('Map', { areaId: 'village' });
          });
        },
      });
    }

    items.forEach((it, i) => {
      makeButton(this, {
        x: W / 2,
        y: startY + i * gap,
        w: btnW,
        h: btnH,
        label: it.label,
        fontSize: fitSize(this, 19, 14, 20),
        enabled: it.enabled,
        fill: it.fill,
        border: it.border,
        textColor: it.textColor,
        onClick: it.onClick,
      });
    });

    this.add
      .text(
        W / 2,
        H - 16,
        `固定题库 ${TOTAL_QUESTIONS} 题 · sympy 符号核验通过 · v3.0`,
        { fontFamily: FONT, fontSize: '11px', color: '#4a5288' }
      )
      .setOrigin(0.5, 1);
  }

  startGame(continueSave) {
    sfx.confirm();
    if (!continueSave) {
      // 全新游戏：默认从村庄开始
      GameState.data.area = 'village';
    }
    GameState.refreshSkillUnlocks();
    const area = GameState.data.area || 'village';
    this.scale.off('resize', this.buildLayout, this);
    this.scene.start('Map', { areaId: GameState.isUnlocked(area) ? area : 'village' });
  }

  /** 无尽模式：不依赖地图，从第 1 层开始连续战斗 */
  startEndless() {
    const d = GameState.data;
    d.hp = d.maxHp; // 每次挑战满血开始
    GameState.save();
    sfx.confirm();
    this.scale.off('resize', this.buildLayout, this);
    this.scene.start('Battle', { endless: { floor: 1, hp: d.maxHp } });
  }

  closeModal(rebuild = false) {
    if (this.modal) {
      this.modal.destroy(true);
      this.modal = null;
    }
    if (rebuild) this.buildLayout();
  }

  showHelp() {
    const W = this.scale.width;
    const H = this.scale.height;
    const w = Math.min(560, W * 0.9);
    const h = Math.min(420, H * 0.8);
    const c = this.add.container(0, 0).setDepth(500);
    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.72).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => this.closeModal(true));
    c.add(veil);
    c.add(panel(this, (W - w) / 2, (H - h) / 2, w, h, { fill: COLORS.panel, border: COLORS.border }));

    const lines = [
      '电脑',
      '  WASD 或 方向键 —— 移动',
      '  E / 空格 —— 与 NPC 对话、确认',
      '  ESC —— 暂停菜单',
      '',
      '手机',
      '  左下角方向键 —— 移动',
      '  点按 NPC —— 对话',
      '  右上角按钮 —— 技能 / 背包 / 暂停',
      '',
      '战斗',
      '  选择一个技能 → 回答数学题',
      '  答对：技能命中，敌人受伤',
      '  答错：技能落空，敌人反击',
      '  技能有冷却，别只点同一个',
      '  药水在战斗中随时能喝（商店购买）',
    ];

    const body = this.add
      .text((W - w) / 2 + 24, (H - h) / 2 + 22, lines.join('\n'), {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 14, 11, 16)}px`,
        color: COLORS.text,
        lineSpacing: 6,
        wordWrap: { width: w - 48 },
      })
      .setOrigin(0, 0);
    c.add(body);

    const btn = makeButton(this, {
      x: W / 2,
      y: (H + h) / 2 - 34,
      w: 120,
      h: 38,
      label: '知道了',
      fontSize: 15,
      onClick: () => this.closeModal(true),
    });
    c.add(btn.container);
    this.modal = c;
  }

  showAbout() {
    const W = this.scale.width;
    const H = this.scale.height;
    const w = Math.min(600, W * 0.92);
    const h = Math.min(430, H * 0.82);
    const c = this.add.container(0, 0).setDepth(500);
    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.72).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => this.closeModal(true));
    c.add(veil);
    c.add(panel(this, (W - w) / 2, (H - h) / 2, w, h, { fill: COLORS.panel, border: COLORS.border }));

    const topicList = Object.values(TOPIC_LABELS).join(' / ');
    const lines = [
      '本作的数学内容全部来自一份固定题库，共 ' + TOTAL_QUESTIONS + ' 道。',
      '游戏运行时不生成任何新题目，只按知识点抽取。',
      '',
      '知识点范围：' + topicList,
      '包含反三角函数求导、反三角积分、复合函数求导等进阶内容。',
      '',
      '核查方式：',
      '  1. 每题都用 sympy 做符号运算验证标准答案',
      '  2. 积分题对答案求导，必须还原被积函数',
      '  3. 定积分题精确求值后比对',
      '  4. 每个错误选项都要证明"确实不等"标准答案，',
      '     避免出现两个都对的歧义选项',
      '',
      '完整核查记录见项目根目录「数学核查记录.md」。',
    ];

    const body = this.add
      .text((W - w) / 2 + 22, (H - h) / 2 + 22, lines.join('\n'), {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 13, 10, 15)}px`,
        color: COLORS.text,
        lineSpacing: 6,
        wordWrap: { width: w - 44 },
      })
      .setOrigin(0, 0);
    c.add(body);

    const btn = makeButton(this, {
      x: W / 2,
      y: (H + h) / 2 - 32,
      w: 120,
      h: 36,
      label: '关闭',
      fontSize: 15,
      onClick: () => this.closeModal(true),
    });
    c.add(btn.container);
    this.modal = c;
  }
}
