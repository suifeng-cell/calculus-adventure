/**
 * 全局游戏状态 + 本地存档
 *
 * 存档写在浏览器 localStorage；读写都做默认值兜底，损坏的存档不会让游戏崩掉。
 */

const SAVE_KEY = 'calculus-adventure-save-v1';

export const SKILL_ORDER = ['power', 'trig', 'integral'];

/** 存档里 {id:true} 这类映射的兜底：非对象一律当空 */
function sanitizeMap(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof k === 'string' && val) out[k] = true;
  }
  return out;
}

/** 任务状态兜底：坏档不能把界面搞崩 */
function sanitizeQuests(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [k, val] of Object.entries(v)) {
    if (!val || typeof val !== 'object') continue;
    const state = val.state === 'done' ? 'done' : 'active';
    const progress = Number.isFinite(val.progress) ? Math.max(0, Math.floor(val.progress)) : 0;
    out[k] = { state, progress };
  }
  return out;
}

function defaults() {
  return {
    version: 4,
    level: 1,
    xp: 0,
    hp: 100,
    maxHp: 100,
    gold: 0,
    fragments: 0,
    area: 'village',
    unlocked: { village: true, forest: true, ruins: false, mountains: false },
    skills: { power: true, trig: false, integral: false, ward: false },
    quest: { talkedScholar: false, forestKills: 0, scholarReward: false, metTraveler: false },
    stats: { kills: 0, battles: 0, correct: 0, wrong: 0, streak: 0, bestStreak: 0, answered: 0 },
    flags: { forestBossDefeated: false, ruinsBossDefeated: false, mountainsCleared: false, cleared: false },
    // 商店系统（v1.0）
    inventory: { potion: 0, charm: 0 },
    upgrades: { dmg: 0, maxHp: 0 },
    // 宝箱与可交互物（v3.1）：id → true 表示已开启 / 已读过
    chests: {},
    objects: {},
    // 支线任务（v3.1）：id → { state: 'active'|'done', progress: number }
    quests: {},
    // 无尽模式：历史最高层数
    endlessBest: 0,
    totalPlayMs: 0,
  };
}

export const GameState = {
  data: defaults(),
  listeners: [],

  onChange(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((f) => f !== fn);
    };
  },

  emit() {
    for (const fn of this.listeners) {
      try {
        fn(this.data);
      } catch (e) {
        console.warn('[state] listener failed', e);
      }
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      const base = defaults();
      // 浅合并 + 子对象合并，兼容旧存档缺字段
      this.data = {
        ...base,
        ...parsed,
        unlocked: { ...base.unlocked, ...(parsed.unlocked || {}) },
        skills: { ...base.skills, ...(parsed.skills || {}) },
        quest: { ...base.quest, ...(parsed.quest || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        flags: { ...base.flags, ...(parsed.flags || {}) },
        inventory: { ...base.inventory, ...(parsed.inventory || {}) },
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        chests: sanitizeMap(parsed.chests),
        objects: sanitizeMap(parsed.objects),
        quests: sanitizeQuests(parsed.quests),
      };
      this.clamp();
      return true;
    } catch (e) {
      console.warn('[state] load failed', e);
      return false;
    }
  },

  clamp() {
    const d = this.data;
    d.level = Math.max(1, Math.floor(d.level || 1));
    d.maxHp = Math.max(50, Math.floor(d.maxHp || 100));
    d.hp = Math.max(0, Math.min(d.maxHp, Math.floor(d.hp ?? d.maxHp)));
    d.xp = Math.max(0, Math.floor(d.xp || 0));
    d.gold = Math.max(0, Math.floor(d.gold || 0));
    d.fragments = Math.max(0, Math.floor(d.fragments || 0));
    d.endlessBest = Math.max(0, Math.floor(d.endlessBest || 0));
  },

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      console.warn('[state] save failed', e);
      return false;
    }
  },

  hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  },

  reset(save = true) {
    this.data = defaults();
    if (save) this.save();
    this.emit();
  },

  // ── 经验与等级 ──
  xpToNext(level = this.data.level) {
    return 40 + (level - 1) * 25;
  },

  addXp(amount) {
    const d = this.data;
    d.xp += amount;
    const gained = [];
    while (d.xp >= this.xpToNext(d.level)) {
      d.xp -= this.xpToNext(d.level);
      d.level += 1;
      d.maxHp += 12;
      d.hp = d.maxHp;
      gained.push(d.level);
      this.refreshSkillUnlocks();
    }
    this.clamp();
    return gained;
  },

  refreshSkillUnlocks() {
    const d = this.data;
    if (d.level >= 2) d.skills.trig = true;
    if (d.level >= 3) d.skills.integral = true;
    if (d.level >= 5) d.skills.ward = true;
    if (d.quest.scholarReward) d.skills.trig = true;
  },

  // ── 生命 ──
  damage(n) {
    const d = this.data;
    d.hp = Math.max(0, d.hp - Math.max(0, Math.round(n)));
    return d.hp;
  },

  heal(n) {
    const d = this.data;
    d.hp = Math.min(d.maxHp, d.hp + Math.max(0, Math.round(n)));
    return d.hp;
  },

  isDead() {
    return this.data.hp <= 0;
  },

  // ── 奖励 ──
  addGold(n) {
    this.data.gold += Math.max(0, Math.round(n));
  },

  // ── 商店 / 强化（v1.0） ──

  /** 永久强化的伤害加成 */
  damageBonus() {
    return (this.data.upgrades?.dmg || 0) * 3;
  },

  /** 永久强化的治疗加成 */
  healBonus() {
    return (this.data.upgrades?.dmg || 0) * 3;
  },

  addItem(id, n = 1) {
    const inv = this.data.inventory || (this.data.inventory = { potion: 0, charm: 0 });
    inv[id] = (inv[id] || 0) + n;
  },

  itemCount(id) {
    return this.data.inventory?.[id] || 0;
  },

  /** 消耗一个道具，成功返回 true */
  useItem(id) {
    const inv = this.data.inventory;
    if (!inv || !inv[id] || inv[id] <= 0) return false;
    inv[id] -= 1;
    return true;
  },

  // ── 宝箱 / 可交互物（v3.1） ──

  hasChest(id) {
    return !!this.data.chests?.[id];
  },

  /** 开箱：返回 false 表示已经开过（防重复领取） */
  openChest(id) {
    if (!this.data.chests) this.data.chests = {};
    if (this.data.chests[id]) return false;
    this.data.chests[id] = true;
    return true;
  },

  hasObject(id) {
    return !!this.data.objects?.[id];
  },

  markObject(id) {
    if (!this.data.objects) this.data.objects = {};
    if (this.data.objects[id]) return false;
    this.data.objects[id] = true;
    return true;
  },

  // ── 支线任务（v3.1） ──

  questState(id) {
    return this.data.quests?.[id]?.state || 'none';
  },

  questProgress(id) {
    return this.data.quests?.[id]?.progress || 0;
  },

  setQuest(id, state, progress = 0) {
    if (!this.data.quests) this.data.quests = {};
    this.data.quests[id] = { state, progress };
  },

  // ── 统一发奖 ──

  /**
   * 发放一组奖励：{ gold, xp, fragments, potion, charm }
   * 返回实际发放内容的文字描述数组，供界面显示。
   */
  grantRewards(rewards) {
    const got = [];
    if (!rewards) return got;
    if (rewards.gold) {
      this.addGold(rewards.gold);
      got.push(`金币 +${rewards.gold}`);
    }
    if (rewards.xp) {
      this.addXp(rewards.xp);
      got.push(`经验 +${rewards.xp}`);
    }
    if (rewards.fragments) {
      this.data.fragments += rewards.fragments;
      got.push(`公式残页 +${rewards.fragments}`);
    }
    if (rewards.potion) {
      this.addItem('potion', rewards.potion);
      got.push(`回复药水 +${rewards.potion}`);
    }
    if (rewards.charm) {
      this.addItem('charm', rewards.charm);
      got.push(`复活符 +${rewards.charm}`);
    }
    return got;
  },
  spendGold(n) {
    if (this.data.gold < n) return false;
    this.data.gold -= n;
    return true;
  },

  spendFragments(n) {
    if (this.data.fragments < n) return false;
    this.data.fragments -= n;
    return true;
  },

  /** 生命上限强化：+15 上限并补满这部分 */
  upgradeMaxHp() {
    this.data.upgrades.maxHp += 1;
    this.data.maxHp += 15;
    this.data.hp += 15;
  },

  /** 技能精研：伤害与治疗 +3（每级） */
  upgradeDamage() {
    this.data.upgrades.dmg += 1;
  },

  recordAnswer(correct) {
    const s = this.data.stats;
    if (correct) {
      s.correct += 1;
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
    } else {
      s.wrong += 1;
      s.streak = 0;
    }
  },

  accuracy() {
    const s = this.data.stats;
    const total = s.correct + s.wrong;
    return total === 0 ? 0 : Math.round((s.correct / total) * 100);
  },

  unlockArea(id) {
    this.data.unlocked[id] = true;
  },

  isUnlocked(areaId) {
    return !!this.data.unlocked[areaId];
  },

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
  },
};

export default GameState;
