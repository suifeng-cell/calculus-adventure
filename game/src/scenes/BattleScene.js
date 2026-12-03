import Phaser from 'phaser';
import { MONSTERS } from '../data/monsters.js';
// ── 无尽模式：层数生成（内联在本文件，不额外建文件，避免上传遗漏） ──
// 规则：每层一只怪，每 5 层一个 Boss；血量每层 +16%、攻击 +10%，
// Boss 血量再打六折，避免一场要答对十多题；每通过一层回复 30% 生命。
const ENDLESS_NORMAL = ['slime', 'wolf', 'ghost', 'golem', 'bat', 'wraith'];
const ENDLESS_BOSS = ['boss', 'stonelord'];
const BOSS_EVERY = 5;
const HEAL_PER_FLOOR = 0.3;

function endlessMonsterAt(floor) {
  const f = Math.max(1, Math.floor(floor || 1));
  const isBossFloor = f % BOSS_EVERY === 0;
  const pool = isBossFloor ? ENDLESS_BOSS : ENDLESS_NORMAL;
  const id = pool[(f - 1) % pool.length];
  const base = MONSTERS[id];
  if (!base) return { id: 'slime', def: MONSTERS.slime, isBossFloor: false };
  const hpMul = 1 + 0.16 * (f - 1);
  const atkMul = 1 + 0.1 * (f - 1);
  const bossHpScale = base.isBoss ? 0.6 : 1;
  const def = {
    ...base,
    hp: Math.max(1, Math.round(base.hp * hpMul * bossHpScale)),
    atk: Math.max(1, Math.round(base.atk * atkMul)),
    xp: Math.round(base.xp * (1 + 0.12 * (f - 1))),
    gold: Math.round(base.gold * (1 + 0.12 * (f - 1))),
    name: `${base.name} · ${f} 层`,
    isBoss: !!base.isBoss,
  };
  return { id, def, isBossFloor };
}

function endlessHeal(maxHp) {
  return Math.max(1, Math.round(maxHp * HEAL_PER_FLOOR));
}
import { SKILLS, SKILL_LIST, skillDamage, skillHeal, skillShield } from '../data/skills.js';
import { drawQuestion, TOPIC_LABELS, ALL_TOPICS } from '../data/questionBank.js';
import { GameState } from '../core/state.js';
import { Runtime } from '../core/runtime.js';
import { QuestSystem } from '../core/questSystem.js';
import { COLORS, FONT, MATH_FONT, panel, makeButton, makeBar, toast, textStyle, fitSize } from '../core/ui.js';
import { createQuizOverlay } from '../ui/QuizOverlay.js';
import { sfx } from '../core/audio.js';

export default class BattleScene extends Phaser.Scene {
  constructor() {
    super('Battle');
  }

  init(data) {
    this.areaId = data.areaId;
    this.monsterIndex = data.monsterIndex;
    // 无尽模式：data.endless = { floor, hp }，不依赖地图与怪物下标
    this.endless = data.endless || null;
    this.def = MONSTERS[data.monsterId] || MONSTERS.slime;
    if (this.endless) {
      const e = endlessMonsterAt(this.endless.floor);
      this.def = e.def;
      this.areaId = 'endless';
      this.monsterIndex = -1;
      // 层与层之间沿用上一次结束时的生命值
      if (typeof this.endless.hp === 'number') {
        GameState.data.hp = Math.max(1, Math.min(GameState.data.maxHp, Math.floor(this.endless.hp)));
      }
    }
    this.monster = { def: this.def, hp: this.def.hp, maxHp: this.def.hp };
    this.quizOpen = false;
    this.answered = null;
    this.answerResult = null;
    this.currentQuestion = null;
    this.busy = false;
    this.over = false;
    this.logs = [];
    this.quizOverlay = null;
    this.cooldowns = { power: 0, trig: 0, integral: 0, ward: 0 };
    this.shield = 0;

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
      this.destroyQuiz();
    });
    this.cameras.main.fadeIn(220, 0, 0, 0);
  }

  rerender() {
    this.cameras.resize(this.scale.width, this.scale.height);
    // 已经出结算面板时，要重建面板本身，否则窗口尺寸变化后面板停在旧坐标上
    if (this.over) {
      if (this.lastResult) this.showResultPanel(this.lastResult);
      return;
    }

    // buildBase() 会顺手销毁答题层（DOM）。如果答题正在进行，
    // 必须把面板重新挂回来，否则 quizOpen 变 false 而 busy 仍是 true，
    // 整场战斗会卡死：点什么都没反应。转屏/收起浏览器工具栏就会触发。
    const wasOpen = this.quizOpen;
    const prevAnswer = this.answerResult;
    this.buildBase();
    if (wasOpen && this.currentQuestion) {
      this.quizOpen = true;
      this.mountQuiz();
      if (prevAnswer && this.quizOverlay) {
        this.quizOverlay.showFeedback(prevAnswer, this.monster.hp <= 0 || GameState.data.hp <= 0);
      }
    }
  }

  destroyQuiz() {
    if (this.quizOverlay) {
      this.quizOverlay.destroy();
      this.quizOverlay = null;
    }
    this.quizOpen = false;
  }

  // ─────────────────────────── 基础界面 ───────────────────────────

  buildBase() {
    if (this.root) this.root.destroy(true);
    this.destroyQuiz();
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

    // 左下角：回复药水（商店购买）。放在技能行**上方**，
    // 否则竖屏时技能行从 x=12 起，会被药水按钮压住导致点不到。
    const potionW = Math.min(96, W * 0.24);
    this.potionBtn = makeButton(this, {
      x: 12 + potionW / 2,
      y: btnY - btnH / 2 - 26,
      w: potionW,
      h: Math.min(44, btnH),
      label: `药水 ×${GameState.itemCount('potion')}`,
      fontSize: fitSize(this, 13, 10, 14),
      fill: 0x24462f,
      border: COLORS.good,
      textColor: COLORS.goodText,
      enabled: GameState.itemCount('potion') > 0,
      onClick: () => this.usePotion(),
    });
    c.add(this.potionBtn.container);

    this.setSkillEnabled(true);
    this.updateSkillLabels();
  }

  usePotion() {
    if (this.over) return;
    const d = GameState.data;
    if (d.hp >= d.maxHp) {
      toast(this, '生命已经满了', { size: 14, color: COLORS.textDim });
      return;
    }
    if (!GameState.useItem('potion')) {
      toast(this, '没有药水了，去行商那里买', { size: 14, color: COLORS.badText });
      return;
    }
    GameState.heal(40);
    GameState.save();
    sfx.heal();
    this.updatePlayerBar();
    this.potionBtn.setText(`药水 ×${GameState.itemCount('potion')}`);
    this.potionBtn.setEnabled(GameState.itemCount('potion') > 0);
    const t = this.add
      .text(90, this.scale.height * 0.32, '+40', {
        fontFamily: FONT,
        fontSize: '20px',
        color: COLORS.goodText,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  updatePlayerBar() {
    const d = GameState.data;
    if (!this.playerBar) return;
    this.playerBar.setRatio(d.hp / d.maxHp);
    const shieldPart = this.shield > 0 ? `  盾 ${this.shield}` : '';
    this.playerBar.setText(`${d.hp}/${d.maxHp}${shieldPart}`);
    this.playerBar.setColor(d.hp / d.maxHp < 0.3 ? COLORS.bad : COLORS.good);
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
    const cd = this.cooldowns[skill.id] || 0;
    if (cd > 0) {
      toast(this, `${skill.name} 还要冷却 ${cd} 回合`, { size: 14, color: COLORS.badText });
      return;
    }
    this.busy = true;
    this.activeSkill = skill;

    // 所有技能共用同一题库，题目随机；技能之间靠「效果」区分，不再绑定题型
    // 全题库随机：技能只决定效果，不决定题型
    const q = drawQuestion(ALL_TOPICS, GameState.data.level);
    this.currentQuestion = q;
    this.answerResult = null;
    this.answered = null;
    this.quizOpen = true;
    this.mountQuiz();
  }

  mountQuiz() {
    this.quizOverlay = createQuizOverlay({
      question: this.currentQuestion,
      skillName: this.activeSkill.name,
      skillColor: this.activeSkill.colorHex,
      topicLabel: TOPIC_LABELS[this.currentQuestion.topic] || this.currentQuestion.topic,
      onAnswer: (idx) => this.handleAnswer(idx),
      onContinue: () => this.closeQuiz(),
    });
  }

  handleAnswer(index) {
    if (this.answerResult) return;
    const q = this.currentQuestion;
    const correct = index === q.answer;
    this.answerResult = { correct, chosen: index };
    this.answered = this.answerResult;
    GameState.recordAnswer(correct);

    if (correct) {
      sfx.correct();
      // 真实事件：推进「答对 N 道积分类题」这类支线
      QuestSystem.emit('answer', { topic: q.topic });
      this.applySkillHit();
    } else {
      sfx.wrong();
      this.applyCounterAttack();
    }

    if (this.quizOverlay) {
      this.quizOverlay.showFeedback(this.answerResult, this.monster.hp <= 0 || GameState.data.hp <= 0);
    }
  }

  /** 每结束一回合，所有技能冷却 -1 */
  tickCooldowns() {
    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) this.cooldowns[key] -= 1;
    }
  }

  closeQuiz() {
    if (this.monster.hp <= 0) {
      this.victory();
      return;
    }
    if (GameState.data.hp <= 0) {
      this.defeat();
      return;
    }
    this.destroyQuiz();
    this.answerResult = null;
    this.answered = null;
    this.currentQuestion = null;
    this.busy = false;
    // 本回合用掉的技能进入冷却，然后整体推进一回合
    if (this.activeSkill && this.activeSkill.cooldown) {
      this.cooldowns[this.activeSkill.id] = this.activeSkill.cooldown;
    }
    this.tickCooldowns();
    this.setSkillEnabled(true);
    this.updateSkillLabels();
  }

  updateSkillLabels() {
    for (const item of this.skillButtons || []) {
      const cd = this.cooldowns[item.skill.id] || 0;
      if (!item.unlocked) continue;
      item.btn.setText(cd > 0 ? `${item.skill.name}\n冷却 ${cd}` : item.skill.name);
      item.btn.setEnabled(cd <= 0);
    }
  }

  applySkillHit() {
    const d = GameState.data;
    const skill = this.activeSkill;
    const dmg = skillDamage(skill, d.level) + GameState.damageBonus();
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
      const heal = skillHeal(skill, d.level) + GameState.healBonus();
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

    // 护盾型技能：不造成伤害，给自己叠盾
    if (skill.shield) {
      // 护盾量 = 最大生命的 25%，正好挡下一次答错的反击
      const sh = Math.round(GameState.data.maxHp * 0.25) + (d.level - 1) * 2;
      this.shield += sh;
      this.updatePlayerBar();
      sfx.heal();
      const st = this.add
        .text(90, this.scale.height * 0.36, `护盾 +${sh}`, {
          fontFamily: FONT,
          fontSize: '20px',
          color: COLORS.accentText,
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(60);
      this.tweens.add({ targets: st, y: st.y - 30, alpha: 0, duration: 800, onComplete: () => st.destroy() });
    }

    if (this.monster.hp <= 0) {
      this.over = true;
      this.time.delayedCall(500, () => this.victory());
    }
  }

  applyCounterAttack() {
    const d = GameState.data;
    // 答错惩罚按最大生命的 25% 计：约 4 次答错就会死（以前按怪物攻击力算，太轻）
    let dmg = Math.max(8, Math.round(GameState.data.maxHp * 0.25) + Phaser.Math.Between(-2, 2));

    // 护盾优先扛伤害
    let absorbed = 0;
    if (this.shield > 0) {
      absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
    }

    GameState.damage(dmg);
    this.updatePlayerBar();
    this.playerBar.setColor(d.hp / d.maxHp < 0.3 ? COLORS.bad : COLORS.good);

    if (absorbed > 0) {
      const gt = this.add
        .text(150, this.scale.height * 0.36, `护盾挡下 ${absorbed}`, {
          fontFamily: FONT,
          fontSize: '16px',
          color: COLORS.accentText,
        })
        .setOrigin(0.5)
        .setDepth(60);
      this.tweens.add({ targets: gt, y: gt.y - 26, alpha: 0, duration: 700, onComplete: () => gt.destroy() });
    }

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
    this.destroyQuiz();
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
    this.destroyQuiz();
    // 无尽模式走自己的结算，不碰地图/任务/区域解锁
    if (this.endless) {
      this.endlessWin();
      return;
    }
    const d = GameState.data;
    const def = this.def;

    d.stats.kills += 1;
    d.stats.battles += 1;
    d.fragments += 1;
    // 标记这只怪本次进入区域已击败，返回地图后不再出现
    Runtime.markDefeated(this.areaId, this.monsterIndex);
    QuestSystem.emit('kill', { area: this.areaId, type: this.def.id });
    this.addGold(def.gold);
    const levels = GameState.addXp(def.xp);

    let unlockedArea = null;
    // 只有「本次战斗刚刚第一次打赢山脉 Boss」才进通关画面。
    // 之前用的是持久标记 d.flags.cleared，只要通关过一次，
    // 之后随便打一只小怪胜利都会再跳一次通关 —— 那是 bug。
    let justCleared = false;
    if (this.areaId === 'forest') {
      d.quest.forestKills += 1;
      if (d.quest.forestKills >= 4 && !d.unlocked.ruins) {
        d.unlocked.ruins = true;
        unlockedArea = '积分遗迹';
      }
    }
    if (def.isBoss) {
      if (this.areaId === 'ruins') {
        d.flags.ruinsBossDefeated = true;
        if (!d.unlocked.mountains) {
          d.unlocked.mountains = true;
          unlockedArea = '极限山脉';
        }
      }
      if (this.areaId === 'mountains') {
        if (!d.flags.mountainsCleared) justCleared = true;
        d.flags.mountainsCleared = true;
        d.flags.cleared = true;
      }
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
        ...(unlockedArea ? [`新区域开启：${unlockedArea}`] : []),
      ],
      onDone: () => {
        if (justCleared) {
          this.scene.start('Ending');
        } else {
          this.scene.start('Map', { areaId: this.areaId, fromBattle: true });
        }
      },
    });
  }

  addGold(n) {
    GameState.addGold(n);
  }

  // ─────────────────────────── 无尽模式 ───────────────────────────

  /** 通过一层：发奖、回血、记录最高层，然后进入下一层 */
  endlessWin() {
    const d = GameState.data;
    const def = this.def;
    const floor = this.endless.floor;

    d.stats.kills += 1;
    d.stats.battles += 1;
    d.fragments += 1;
    this.addGold(def.gold);
    const levels = GameState.addXp(def.xp);

    const heal = endlessHeal(d.maxHp);
    d.hp = Math.min(d.maxHp, Math.round(d.hp) + heal);
    if (floor > d.endlessBest) d.endlessBest = floor;
    GameState.refreshSkillUnlocks();
    GameState.save();

    sfx.victory();
    const next = floor + 1;
    const bossNext = next % BOSS_EVERY === 0;
    this.showResultPanel({
      title: `第 ${floor} 层 通过`,
      tone: 'good',
      lines: [
        `${def.name} 已被击败`,
        `生命 +${heal}（${Math.round(d.hp)} / ${d.maxHp}）`,
        `经验 +${def.xp}　金币 +${def.gold}　公式残页 +1`,
        ...(levels.length ? [`等级提升到 Lv.${d.level}，生命上限 +${12 * levels.length}`] : []),
        `下一层：第 ${next} 层${bossNext ? '　（Boss）' : ''}`,
      ],
      onDone: () => {
        // 用 restart 复用一个场景实例，init 会按新的层数重建怪物
        this.endless = { floor: next, hp: GameState.data.hp };
        this.scene.restart({ endless: this.endless });
      },
    });
  }

  /** 无尽模式失败：记录成绩，回主菜单 */
  endlessLose() {
    const d = GameState.data;
    const floor = this.endless.floor;
    const passed = Math.max(0, floor - 1);
    if (passed > d.endlessBest) d.endlessBest = passed;
    d.stats.battles += 1;
    GameState.save();

    sfx.defeat();
    this.showResultPanel({
      title: '挑战结束',
      tone: 'bad',
      lines: [
        `倒在第 ${floor} 层`,
        `本次通过 ${passed} 层`,
        `历史最高：第 ${d.endlessBest} 层`,
        '下次挑战从第 1 层重新开始',
      ],
      onDone: () => {
        GameState.data.hp = GameState.data.maxHp;
        GameState.save();
        this.scene.start('Menu');
      },
    });
  }

  defeat() {
    this.destroyQuiz();

    // 有复活符就先抵一次，半血站起来
    if (GameState.itemCount('charm') > 0) {
      GameState.useItem('charm');
      GameState.data.hp = Math.max(1, Math.ceil(GameState.data.maxHp / 2));
      GameState.save();
      this.over = false;
      this.updatePlayerBar();
      sfx.heal();
      this.cameras.main.flash(260, 40, 90, 60);
      toast(this, '复活符碎裂，你以半血站了起来', { size: 16, color: COLORS.goodText, duration: 1800 });
      this.busy = false;
      this.setSkillEnabled(true);
      this.updateSkillLabels();
      return;
    }

    sfx.defeat();
    if (this.endless) {
      this.endlessLose();
      return;
    }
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
