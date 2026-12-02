import Phaser from 'phaser';
import { COLORS, FONT, panel, makeButton, fitSize } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { SKILL_LIST, skillDamage, skillHeal } from '../data/skills.js';
import { TOPIC_LABELS, TOTAL_QUESTIONS } from '../data/questionBank.js';
import { QuestSystem } from '../core/questSystem.js';
import { TOTAL_CHESTS } from '../data/chests.js';
import { TOTAL_QUESTS } from '../data/quests.js';
import { sfx } from '../core/audio.js';

export default class PanelScene extends Phaser.Scene {
  constructor() {
    super('Panel');
  }

  init(data) {
    this.mode = (data && data.mode) || 'skills';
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

    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.82).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => {});

    const w = Math.min(680, W - 24);
    const h = Math.min(560, H - 28);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border });

    const title = this.mode === 'skills' ? '技能' : this.mode === 'quests' ? '任务 · 探索' : '背包 · 战绩';
    this.add
      .text(x + 20, y + 16, title, {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 20, 15, 22)}px`,
        color: COLORS.text,
        fontStyle: 'bold',
      })
      .setOrigin(0, 0);

    if (this.mode === 'skills') this.buildSkills(x, y, w, h);
    else if (this.mode === 'quests') this.buildQuests(x, y, w, h);
    else this.buildBag(x, y, w, h);

    makeButton(this, {
      x: x + w - 52,
      y: y + 34,
      w: 72,
      h: 32,
      label: '关闭',
      fontSize: 13,
      onClick: () => this.close(),
    });
  }

  buildSkills(x, y, w, h) {
    const d = GameState.data;
    const rowH = Math.min(112, (h - 90) / 3);
    SKILL_LIST.forEach((skill, i) => {
      const ry = y + 62 + i * rowH;
      const unlocked = !!d.skills[skill.id];
      const g = this.add.graphics();
      g.fillStyle(unlocked ? 0x232a52 : 0x171b30, 1);
      g.fillRect(x + 16, ry, w - 32, rowH - 10);
      g.lineStyle(2, unlocked ? skill.color : COLORS.borderSoft, 1);
      g.strokeRect(x + 17, ry + 1, w - 34, rowH - 12);

      this.add
        .text(x + 32, ry + 10, skill.name, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 17, 13, 18)}px`,
          color: unlocked ? skill.colorHex : COLORS.textFaint,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0);

      const effect = unlocked
        ? [
            skill.damage ? `伤害 ${skillDamage(skill, d.level)}` : null,
            skill.heal ? `治疗 ${skillHeal(skill, d.level)}` : null,
            skill.shield ? `护盾 ${skill.shield}` : null,
            skill.cooldown ? `冷却 ${skill.cooldown} 回合` : '无冷却',
          ]
            .filter(Boolean)
            .join('　')
        : `Lv.${skill.unlockLevel} 解锁`;

      this.add
        .text(x + 130, ry + 12, effect, {
          fontFamily: FONT,
          fontSize: '12px',
          color: unlocked ? COLORS.goldText : COLORS.textFaint,
        })
        .setOrigin(0, 0);

      this.add
        .text(x + 32, ry + 36, skill.tagline || '', {
          fontFamily: FONT,
          fontSize: '12px',
          color: COLORS.textDim,
        })
        .setOrigin(0, 0);

      this.add
        .text(x + 32, ry + 56, skill.desc, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 12, 10, 13)}px`,
          color: COLORS.textDim,
          lineSpacing: 3,
          wordWrap: { width: w - 80 },
        })
        .setOrigin(0, 0);
    });
  }

  buildBag(x, y, w, h) {
    const d = GameState.data;
    const s = d.stats;
    const rows = [
      ['金币', `${d.gold}`, '在行商处买消耗品与生命强化'],
      ['公式残页', `${d.fragments} 张`, '在行商处兑换「技能精研」，永久提升伤害与治疗'],
      ['等级 / 经验', `Lv.${d.level}　${d.xp}/${GameState.xpToNext()}`, '升级会提升生命上限与技能伤害'],
      [
        '随身道具',
        `药水 ${GameState.itemCount('potion')}　复活符 ${GameState.itemCount('charm')}`,
        '药水战斗中随时可用；复活符被击败时自动生效',
      ],
      [
        '永久强化',
        `生命 +${d.upgrades.maxHp * 15}　技能 +${d.upgrades.dmg * 3}`,
        `已强化 生命 ${d.upgrades.maxHp}/5 次，技能 ${d.upgrades.dmg}/5 次`,
      ],
      ['击败怪物', `${s.kills} 只`, `森林战果 ${d.quest.forestKills} 只`],
      ['答题正确率', `${GameState.accuracy()}%（${s.correct} 对 / ${s.wrong} 错）`, `最高连击 ${s.bestStreak}`],
      [
        '已解锁区域',
        Object.entries(d.unlocked)
          .filter(([, v]) => v)
          .map(([k]) => ({ village: '初始村庄', forest: '导数森林', ruins: '积分遗迹', mountains: '极限山脉' }[k]))
          .join('、'),
        '在森林击败 4 只怪物可开启积分遗迹',
      ],
      ['题库规模', `${TOTAL_QUESTIONS} 道（固定）`, '全部通过 sympy 符号核验，运行时不生成新题'],
    ];

    const rowH = Math.min(58, (h - 80) / rows.length);
    const startY = y + 62;
    rows.forEach((r, i) => {
      const ry = startY + i * rowH;
      if (i % 2 === 0) {
        const g = this.add.graphics();
        g.fillStyle(0x232a52, 0.5);
        g.fillRect(x + 16, ry, w - 32, rowH - 6);
      }
      this.add
        .text(x + 28, ry + 6, r[0], {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 13, 11, 14)}px`,
          color: COLORS.textDim,
        })
        .setOrigin(0, 0);
      this.add
        .text(x + 150, ry + 4, String(r[1]), {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 14, 11, 15)}px`,
          color: COLORS.text,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0);
      this.add
        .text(x + 28, ry + 26, r[2], {
          fontFamily: FONT,
          fontSize: '11px',
          color: COLORS.textFaint,
          wordWrap: { width: w - 56 },
        })
        .setOrigin(0, 0);
    });
  }

  /** 任务 · 探索：支线任务进度 + 宝箱收集度 */
  buildQuests(x, y, w, h) {
    const list = QuestSystem.allQuests();
    const chestsOpened = Object.keys(GameState.data.chests || {}).length;
    const rows = [];

    // 顶部概览
    rows.push({
      title: `支线任务 ${list.filter((q) => q.state === 'done').length}/${TOTAL_QUESTS}`,
      value: `宝箱 ${chestsOpened}/${TOTAL_CHESTS}`,
      desc: '宝箱与任务进度都会自动存档，重复进入不会重复发奖',
      tone: 'head',
    });

    for (const q of list) {
      let status;
      let tone = 'normal';
      if (q.state === 'none') {
        status = '未接取';
        tone = 'faint';
      } else if (q.state === 'done') {
        status = '已完成';
        tone = 'done';
      } else if (q.ready) {
        status = '可交付';
        tone = 'ready';
      } else {
        status = `进行中 ${q.progress}/${q.count}`;
      }
      rows.push({
        title: q.name,
        value: status,
        desc: `${q.goalText}　（${q.area === 'village' ? '初始村庄' : q.area === 'forest' ? '导数森林' : q.area === 'ruins' ? '积分遗迹' : '极限山脉'}）`,
        tone,
      });
    }

    const rowH = Math.min(56, (h - 86) / rows.length);
    const startY = y + 60;
    rows.forEach((r, i) => {
      const ry = startY + i * rowH;
      if (i % 2 === 0) {
        const g = this.add.graphics();
        g.fillStyle(0x232a52, 0.45);
        g.fillRect(x + 16, ry, w - 32, rowH - 6);
      }

      const color =
        r.tone === 'done' ? COLORS.goodText : r.tone === 'ready' ? COLORS.goldText : r.tone === 'faint' ? COLORS.textFaint : COLORS.text;

      this.add
        .text(x + 28, ry + 6, r.title, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 15, 11, 16)}px`,
          color,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0);

      this.add
        .text(x + w - 28, ry + 6, r.value, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 13, 10, 14)}px`,
          color: r.tone === 'ready' ? COLORS.goldText : COLORS.textDim,
        })
        .setOrigin(1, 0);

      this.add
        .text(x + 28, ry + 26, r.desc, {
          fontFamily: FONT,
          fontSize: '11px',
          color: COLORS.textFaint,
          wordWrap: { width: w - 56 },
        })
        .setOrigin(0, 0);
    });
  }
}
