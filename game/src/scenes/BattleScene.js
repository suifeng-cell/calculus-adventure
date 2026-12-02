import Phaser from 'phaser';
import { MONSTERS } from '../data/monsters.js';
import { SKILLS, SKILL_LIST, skillDamage, skillHeal } from '../data/skills.js';
import { drawQuestion, TOPIC_LABELS } from '../data/questionBank.js';
import { GameState } from '../core/state.js';
import { COLORS, FONT, MATH_FONT, panel, makeButton, makeBar, toast, textStyle, fitSize } from '../core/ui.js';
import { sfx } from '../core/audio.js';

export default class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  init(data) {
    this.areaId = data.areaId;
    this.def = MONSTERS[data.monsterId] || MONSTERS.slime;
    this.monster = { def: this.def, hp: this.def.hp, maxHp: this.def.hp };
    this.quizOpen = false;
    this.answered = null;
    this.currentQuestion = null;
    this.busy = false;
    this.over = false;
    this.logs = [];

    // 这三项必须每场重置！Scene 实例会被复用，
    // 上一场胜利后 resultShown 若残留为 true，本场击杀时 victory() 会直接返回，
    // 表现为「结算不出现、继续按钮点了没反应」。
    this.resultShown = false;
    this.resultRoot = null;
    this.lastResult = null;
  }

  create() {
    this.buildBase();
    this.scale.on('resize', this.rerender, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.rerender, this);
    });
    this.cameras.main.fadeIn(220, 0, 0, 0);

    // 键盘答题：A/B/C/D 或 1/2/3/4 选选项，空格/回车继续
    const kb = this.input.keyboard;
    if (kb) {
      ['A', 'B', 'C', 'D'].forEach((key, i) => {
        kb.on(`keydown-${key}`, () => {
          if (this.quizOpen && !this.answered && !this.over) this.answer(i);
        });
      });
      ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((key, i) => {
        kb.on(`keydown-${key}`, () => {
          if (this.quizOpen && !this.answered && !this.over) this.answer(i);
        });
      });
      const advance = () => {
        if (this.answered && this.quizOpen) this.closeQuiz();
      };
      kb.on('keydown-SPACE', advance);
      kb.on('keydown-ENTER', advance);
    }
  }

  rerender() {
    this.cameras.resize(this.scale.width, this.scale.height);
    // 已经出结算面板时，要重建面板本身，否则窗口尺寸变化后面板停在旧坐标上
    if (this.over) {
      if (this.lastResult) this.showResultPanel(this.lastResult);
      return;
    }
    this.buildBase();
    if (this.quizOpen && this.currentQuestion) {
      this.buildQuiz(this.currentQuestion, this.answered);
    }
  }

  // ─────────────────────────── 基础界面 ───────────────────────────

  buildBase() {
    if (this.root) this.root.destroy(true);
    if (this.quizRoot) {
      this.quizRoot.destroy(true);
      this.quizRoot = null;
    }
    this.skillButtons = [];

    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(0, 0).setDepth(10);
    this.root = c;

    // 背景
    const g = this.add.graphics();
    g.fillStyle(0x0d1128, 1);
    g.fillRect(0, 0, W, H);
    // 地平线装饰
    g.fillStyle(0x161c3a, 1);
    g.fillRect(0, H * 0.62, W, H * 0.38);
    g.fillStyle(0x1d2450, 1);
    g.fillRect(0, H * 0.62, W, 3);
    for (let i = 0; i < 24; i++) {
      const x = (i * 83) % W;
      const y = H * 0.66 + ((i * 47) % Math.max(40, H * 0.3));
      g.fillStyle(i % 4 === 0 ? 0x232b55 : 0x1a2145, 1);
      g.fillRect(x, y, 2, 2);
    }
    c.add(g);

    // 顶部玩家状态
    const top = this.add.graphics();
    top.fillStyle(COLORS.bgDeep, 0.9);
    top.fillRect(0, 0, W, 46);
    top.lineStyle(2, COLORS.borderSoft, 1);
    top.lineBetween(0, 46, W, 46);
    c.add(top);

    const d = GameState.data;
    c.add(
      this.add
        .text(12, 8, `Lv.${d.level}`, {
          fontFamily: FONT,
          fontSize: '14px',
          color: COLORS.text,
          fontStyle: 'bold',
        })
        .setScrollFactor(0)
    );
    this.playerBar = makeBar(this, { x: 62, y: 10, w: Math.min(190, W * 0.36), h: 14, fill: COLORS.good, showText: true, fontSize: 10 });
    c.add(this.playerBar.container);
    this.playerBar.setRatio(d.hp / d.maxHp);
    this.playerBar.setText(`${d.hp}/${d.maxHp}`);
    this.playerBar.setColor(d.hp / d.maxHp < 0.3 ? COLORS.bad : COLORS.good);

    c.add(
      this.add
        .text(W - 12, 14, `金币 ${d.gold}`, { fontFamily: FONT, fontSize: '12px', color: COLORS.goldText })
        .setOrigin(1, 0)
    );

    // 怪物
    const isBoss = !!this.def.isBoss;
    const scale = isBoss ? 7 : 5;
    const monsterY = H * 0.48;
    // 地面阴影
    const shadow = this.add.ellipse(W / 2, monsterY - 2, isBoss ? 150 : 100, isBoss ? 26 : 18, 0x05070f, 0.45);
    c.add(shadow);

    // 左侧主角（面向怪物）
    const heroX = Math.max(70, W * 0.2);
    c.add(this.add.ellipse(heroX, monsterY + 2, 90, 16, 0x05070f, 0.4));
    const hero = this.add.image(heroX, monsterY, 'hero_side_0').setOrigin(0.5, 1).setScale(5).setFlipX(true);
    c.add(hero);
    this.tweens.add({
      targets: hero,
      y: monsterY - 3,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.monsterSprite = this.add
      .image(W / 2, monsterY, `${this.def.art}_0`)
      .setOrigin(0.5, 1)
      .setScale(scale);
    c.add(this.monsterSprite);
    this.tweens.add({
      targets: this.monsterSprite,
      y: monsterY - 6,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 怪物名字 + 血条
    const nameSize = fitSize(this, 18, 13, 20);
    c.add(
      this.add
        .text(W / 2, 60, this.def.name, {
          fontFamily: FONT,
          fontSize: `${nameSize}px`,
          color: isBoss ? COLORS.badText : COLORS.text,
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0)
    );
    const mw = Math.min(280, W * 0.6);
    this.monsterBar = makeBar(this, { x: (W - mw) / 2, y: 86, w: mw, h: 12, fill: COLORS.bad });
    c.add(this.monsterBar.container);
    this.monsterBar.setRatio(this.monster.hp / this.monster.maxHp);

    // 怪物的一句出场白，兼作氛围说明
    if (this.def.intro) {
      c.add(
        this.add
          .text(W / 2, 110, this.def.intro, {
            fontFamily: FONT,
            fontSize: `${fitSize(this, 12, 10, 13)}px`,
            color: COLORS.textFaint,
            align: 'center',
            wordWrap: { width: Math.min(W - 40, 520) },
          })
          .setOrigin(0.5, 0)
      );
    }

    // 技能按钮
    const n = SKILL_LIST.length;
    const gap = 10;
    const maxBtnW = 210;
    const btnW = Math.min(maxBtnW, (W - 24 - gap * (n - 1)) / n);
    const btnH = Math.min(66, H * 0.15);
    const totalW = btnW * n + gap * (n - 1);
    const startX = (W - totalW) / 2 + btnW / 2;
    const btnY = H - btnH / 2 - 14;

    SKILL_LIST.forEach((skill, i) => {
      const unlocked = !!GameState.data.skills[skill.id];
      const label = unlocked ? skill.name : `${skill.name}\nLv.${skill.unlockLevel} 解锁`;
      const btn = makeButton(this, {
        x: startX + i * (btnW + gap),
        y: btnY,
        w: btnW,
        h: btnH,
        label,
        fontSize: fitSize(this, 15, 11, 16),
        fill: unlocked ? 0x27305a : 0x1a1e38,
        border: unlocked ? skill.color : COLORS.borderSoft,
        textColor: unlocked ? skill.colorHex : COLORS.textFaint,
        enabled: unlocked,
        onClick: () => this.chooseSkill(skill),
      });
      c.add(btn.container);
      this.skillButtons.push({ btn, unlocked, skill });
    });

    // 提示行
    c.add(
      this.add
        .text(W / 2, btnY - btnH / 2 - 14, '选择一个技能，答对题目才能命中', {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 12, 10, 13)}px`,
          color: COLORS.textFaint,
        })
        .setOrigin(0.5)
    );

    this.setSkillEnabled(true);
  }

  setSkillEnabled(v) {
    for (const s of this.skillButtons || []) s.btn.setEnabled(!!v && s.unlocked);
  }

  // ─────────────────────────── 回合 ───────────────────────────

  chooseSkill(skill) {
    if (this.busy || this.over || this.quizOpen) return;
    if (!GameState.data.skills[skill.id]) {
      toast(this, `需要 Lv.${skill.unlockLevel} 解锁`, { size: 15, color: COLORS.badText });
      return;
    }
    this.busy = true;
    this.activeSkill = skill;

    // 抽题：来自该技能绑定的知识点池
    const q = drawQuestion(skill.topics, GameState.data.level);
    this.currentQuestion = q;
    this.answered = null;
    this.quizOpen = true;
    this.buildQuiz(q, null);
  }

  buildQuiz(q, answered) {
    if (this.quizRoot) {
      this.quizRoot.destroy(true);
      this.quizRoot = null;
    }
    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(0, 0).setDepth(50);
    this.quizRoot = c;

    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.82).setOrigin(0).setInteractive();
    c.add(veil);

    const w = Math.min(660, W - 20);
    const h = Math.min(H - 20, answered ? 470 : 420);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    c.add(panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border }));

    // 头部：技能 + 知识点
    const topicName = TOPIC_LABELS[q.topic] || q.topic;
    c.add(
      this.add
        .text(x + 16, y + 12, `${this.activeSkill.name}　·　${topicName}`, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 14, 11, 15)}px`,
          color: this.activeSkill.colorHex,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0)
    );
    c.add(
      this.add
        .text(x + w - 16, y + 12, `难度 ${'★'.repeat(q.difficulty || 1)}`, {
          fontFamily: FONT,
          fontSize: '12px',
          color: COLORS.textFaint,
        })
        .setOrigin(1, 0)
    );

    // 题目
    const promptSize = fitSize(this, 26, 16, 28);
    const prompt = this.add
      .text(x + w / 2, y + 62, q.prompt, {
        fontFamily: MATH_FONT,
        fontSize: `${promptSize}px`,
        color: COLORS.text,
        align: 'center',
        wordWrap: { width: w - 40 },
      })
      .setOrigin(0.5, 0);
    c.add(prompt);

    const optionsTop = y + 62 + Math.max(prompt.height, promptSize) + 22;

    // 选项
    const optW = w - 48;
    const optH = Math.min(48, (h - (optionsTop - y) - 80) / 4 - 8);
    q.options.forEach((opt, i) => {
      const isCorrect = answered && i === q.answer;
      const isChosenWrong = answered && answered.chosen === i && !answered.correct;
      const btn = makeButton(this, {
        x: x + w / 2,
        y: optionsTop + i * (optH + 8) + optH / 2,
        w: optW,
        h: optH,
        label: `${'ABCD'[i]}.　${opt}`,
        fontSize: Math.min(fitSize(this, 17, 13, 18), Math.max(12, optH * 0.42)),
        math: true,
        fill: isCorrect ? 0x2c5a3a : isChosenWrong ? 0x5a2c2c : 0x232a52,
        border: isCorrect ? COLORS.good : isChosenWrong ? COLORS.bad : COLORS.border,
        textColor: isCorrect ? COLORS.goodText : isChosenWrong ? COLORS.badText : COLORS.text,
        onClick: () => this.answer(i),
        enabled: !answered,
      });
      c.add(btn.container);
      if (answered) {
        if (i === q.answer) btn.container.setAlpha(1);
        else if (i === answered.chosen) btn.container.setAlpha(0.75);
        else btn.container.setAlpha(0.45);
      }
    });

    // 反馈区
    if (answered) {
      const fbY = optionsTop + 4 * (optH + 8) + 6;
      const correct = answered.correct;
      c.add(
        this.add
          .text(x + 20, fbY, correct ? '✔ 答对，技能命中！' : `✘ 答错，正确答案是 ${'ABCD'[q.answer]}. ${q.options[q.answer]}`, {
            fontFamily: FONT,
            fontSize: `${fitSize(this, 15, 12, 16)}px`,
            color: correct ? COLORS.goodText : COLORS.badText,
            fontStyle: 'bold',
            wordWrap: { width: w - 40 },
          })
          .setOrigin(0, 0)
      );
      c.add(
        this.add
          .text(x + 20, fbY + 24, q.explanation, {
            fontFamily: FONT,
            fontSize: `${fitSize(this, 13, 10, 14)}px`,
            color: COLORS.textDim,
            lineSpacing: 5,
            wordWrap: { width: w - 40 },
          })
          .setOrigin(0, 0)
      );

      const btn = makeButton(this, {
        x: x + w - 70,
        y: y + h - 30,
        w: 116,
        h: 38,
        label: this.monster.hp <= 0 ? '结束战斗' : '继续',
        fontSize: 14,
        onClick: () => this.closeQuiz(),
      });
      c.add(btn.container);
    }
  }

  answer(index) {
    if (this.answered) return;
    const q = this.currentQuestion;
    const correct = index === q.answer;
    this.answered = { correct, chosen: index };
    GameState.recordAnswer(correct);

    if (correct) {
      sfx.correct();
      this.buildQuiz(q, this.answered);
      this.applySkillHit();
    } else {
      sfx.wrong();
      this.buildQuiz(q, this.answered);
      this.applyCounterAttack();
    }
  }

  applySkillHit() {
    const d = GameState.data;
    const skill = this.activeSkill;
    const dmg = skillDamage(skill, d.level);
    this.monster.hp = Math.max(0, this.monster.hp - dmg);

    const W = this.scale.width;
    const floatY = this.scale.height * 0.56 - 60;
    const t = this.add
      .text(W / 2 + 40, floatY, `-${dmg}`, {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#ffd782',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: floatY - 40, alpha: 0, duration: 800, onComplete: () => t.destroy() });

    this.tweens.add({
      targets: this.monsterSprite,
      x: { from: W / 2 - 8, to: W / 2 },
      duration: 220,
      ease: 'Back.easeOut',
    });
    this.cameras.main.shake(120, 0.004);
    sfx.hit();
    this.monsterBar.setRatio(this.monster.hp / this.monster.maxHp);

    if (skill.heal > 0) {
      const heal = skillHeal(skill, d.level);
      GameState.heal(heal);
      this.playerBar.setRatio(d.hp / d.maxHp);
      this.playerBar.setText(`${d.hp}/${d.maxHp}`);
      sfx.heal();
      const ht = this.add
        .text(90, this.scale.height * 0.3, `+${heal}`, {
          fontFamily: FONT,
          fontSize: '20px',
          color: COLORS.goodText,
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(60);
      this.tweens.add({ targets: ht, y: ht.y - 30, alpha: 0, duration: 700, onComplete: () => ht.destroy() });
    }

    if (this.monster.hp <= 0) {
      this.over = true;
      this.time.delayedCall(500, () => this.victory());
    }
  }

  applyCounterAttack() {
    const d = GameState.data;
    const dmg = Math.max(2, this.def.atk + Phaser.Math.Between(-1, 3));
    GameState.damage(dmg);
    this.playerBar.setRatio(d.hp / d.maxHp);
    this.playerBar.setText(`${d.hp}/${d.maxHp}`);
    this.playerBar.setColor(d.hp / d.maxHp < 0.3 ? COLORS.bad : COLORS.good);

    const t = this.add
      .text(90, this.scale.height * 0.32, `-${dmg}`, {
        fontFamily: FONT,
        fontSize: '22px',
        color: COLORS.badText,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: t.y - 34, alpha: 0, duration: 800, onComplete: () => t.destroy() });
    this.cameras.main.shake(200, 0.008);
    sfx.hit();

    if (d.hp <= 0) {
      this.over = true;
      this.time.delayedCall(700, () => this.defeat());
    }
  }

  closeQuiz() {
    if (this.monster.hp <= 0) {
      this.victory();
      return;
    }
    this.quizOpen = false;
    this.answered = null;
    if (this.quizRoot) {
      this.quizRoot.destroy(true);
      this.quizRoot = null;
    }
    this.busy = false;
    this.setSkillEnabled(true);
    this.currentQuestion = null;
  }

  // ─────────────────────────── 结算 ───────────────────────────

  victory() {
    // 面板已经显示就不重复发奖；若标记为已显示但面板不在（异常状态），重建面板兜底
    if (this.resultShown && this.resultRoot) return;
    this.resultShown = true;
    this.quizOpen = false;
    if (this.quizRoot) {
      this.quizRoot.destroy(true);
      this.quizRoot = null;
    }
    const d = GameState.data;
    const def = this.def;

    d.stats.kills += 1;
    d.stats.battles += 1;
    d.fragments += 1;
    this.addGold(def.gold);
    const levels = GameState.addXp(def.xp);

    let unlockedArea = false;
    if (this.areaId === 'forest') {
      d.quest.forestKills += 1;
      if (d.quest.forestKills >= 4 && !d.unlocked.ruins) {
        d.unlocked.ruins = true;
        unlockedArea = true;
      }
    }
    if (def.isBoss) {
      if (this.areaId === 'ruins') d.flags.ruinsBossDefeated = true;
    }
    GameState.refreshSkillUnlocks();
    GameState.save();

    sfx.victory();
    this.showResultPanel({
      title: '战斗胜利',
      tone: 'good',
      lines: [
        `${def.name} 已被击败`,
        `经验 +${def.xp}　金币 +${def.gold}　公式残页 +1`,
        ...(levels.length ? [`等级提升到 Lv.${d.level}，生命上限 +${12 * levels.length}`] : []),
        ...(unlockedArea ? ['新区域开启：积分遗迹'] : []),
      ],
      onDone: () => {
        if (d.flags.ruinsBossDefeated && !d.flags.cleared) {
          d.flags.cleared = true;
          GameState.save();
          this.scene.start('Ending');
        } else {
          this.scene.start('Map', { areaId: this.areaId });
        }
      },
    });
  }

  addGold(n) {
    GameState.addGold(n);
  }

  defeat() {
    this.quizOpen = false;
    if (this.quizRoot) {
      this.quizRoot.destroy(true);
      this.quizRoot = null;
    }
    sfx.defeat();
    GameState.save();
    this.scene.start('GameOver', { areaId: this.areaId });
  }

  showResultPanel(result) {
    this.lastResult = result;
    if (this.resultRoot) {
      this.resultRoot.destroy(true);
      this.resultRoot = null;
    }
    const { title, tone, lines, onDone } = result;
    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(0, 0).setDepth(200);
    this.resultRoot = c;
    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.85).setOrigin(0).setInteractive();
    c.add(veil);

    const w = Math.min(520, W - 28);
    const h = Math.min(320, H - 40);
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    c.add(panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border }));

    c.add(
      this.add
        .text(W / 2, y + 30, title, {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 24, 17, 26)}px`,
          color: tone === 'good' ? COLORS.goodText : COLORS.badText,
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0)
    );

    c.add(
      this.add
        .text(x + 24, y + 80, lines.join('\n'), {
          fontFamily: FONT,
          fontSize: `${fitSize(this, 14, 11, 15)}px`,
          color: COLORS.text,
          lineSpacing: 8,
          wordWrap: { width: w - 48 },
        })
        .setOrigin(0, 0)
    );

    const btn = makeButton(this, {
      x: W / 2,
      y: y + h - 36,
      w: 150,
      h: 42,
      label: '继续',
      fontSize: 16,
      onClick: onDone,
    });
    c.add(btn.container);
  }
}
