import { MONSTERS } from './monsters.js';

/**
 * 无尽模式 · 层数生成
 *
 * 设计目标：
 *   1. 每层只打一只怪，靠层数递增难度，不依赖地图
 *   2. 普通层从 6 种小怪里轮换，每 5 层来一次 Boss
 *   3. 数值温和递增：血量每层 +16%，攻击每层 +10%，避免第 10 层就变成无解
 *   4. 每通过一层回复一部分生命，让"能撑多久"取决于答题正确率而不是运气
 */

const NORMAL = ['slime', 'wolf', 'ghost', 'golem', 'bat', 'wraith'];
const BOSS = ['boss', 'stonelord'];

/** 每几层出现一次 Boss */
export const BOSS_EVERY = 5;

/** 每通过一层回复最大生命的百分比 */
export const HEAL_PER_FLOOR = 0.3;

/** 第 floor 层用哪只怪（从 1 开始） */
export function endlessMonsterAt(floor) {
  const f = Math.max(1, Math.floor(floor || 1));
  const isBossFloor = f % BOSS_EVERY === 0;
  const pool = isBossFloor ? BOSS : NORMAL;
  const id = pool[(f - 1) % pool.length];
  const base = MONSTERS[id];
  if (!base) return { id: 'slime', def: MONSTERS.slime, isBossFloor: false };

  const hpMul = 1 + 0.16 * (f - 1);
  const atkMul = 1 + 0.1 * (f - 1);
  // Boss 层已经够吓人，血量额外打六折，避免一场要答对十多题
  const bossHpScale = base.isBoss ? 0.6 : 1;
  const def = {
    ...base,
    // 保留 id 之外的展示信息，数值按层数放大
    hp: Math.max(1, Math.round(base.hp * hpMul * bossHpScale)),
    atk: Math.max(1, Math.round(base.atk * atkMul)),
    xp: Math.round(base.xp * (1 + 0.12 * (f - 1))),
    gold: Math.round(base.gold * (1 + 0.12 * (f - 1))),
    name: `${base.name} · ${f} 层`,
    isBoss: !!base.isBoss,
  };
  return { id, def, isBossFloor };
}

/** 通过一层后回复的生命值 */
export function endlessHeal(maxHp) {
  return Math.max(1, Math.round(maxHp * HEAL_PER_FLOOR));
}
