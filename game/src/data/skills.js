/**
 * 技能定义。
 *
 * 设计原则（v1.0 起）：
 * - 所有技能共用同一个题库池，题目随机，**不再按题型区分技能**
 * - 技能之间靠「效果」区分：伤害 / 高伤但需冷却 / 治疗
 * - 冷却按「回合」计，一回合 = 答一题，冷却中的技能不能选
 *
 * 这样三个技能都会被用到，而不是只点伤害最高的那个。
 */
export const SKILLS = {
  power: {
    id: 'power',
    name: '幂次斩',
    glyph: '⌁',
    color: 0x6fa8ff,
    colorHex: '#9dc4ff',
    damage: 16,
    heal: 0,
    cooldown: 0,
    unlockLevel: 1,
    tagline: '稳定输出，无冷却',
    desc: '最基础的攻击。伤害中等但没有冷却，任何时候都能用，是稳定输出的地基。',
    flavor: '刀锋所过之处，次数列队下落。',
  },
  trig: {
    id: 'trig',
    name: '三角爆破',
    glyph: '◭',
    color: 0xd97a4f,
    colorHex: '#f0a37a',
    damage: 32,
    heal: 0,
    cooldown: 2,
    unlockLevel: 2,
    tagline: '高伤，两回合冷却',
    desc: '伤害最高的技能，但用完后要冷却 2 回合。适合在血线安全时压血，或在关键时刻收尾。',
    flavor: '正弦与余弦在震荡中互相抵消。',
  },
  integral: {
    id: 'integral',
    name: '积分恢复',
    glyph: '∫',
    color: 0x64c17a,
    colorHex: '#8fe0a3',
    damage: 9,
    heal: 28,
    cooldown: 2,
    unlockLevel: 3,
    tagline: '治疗，两回合冷却',
    desc: '一边回复自身生命、一边造成少量伤害。冷却 2 回合，是答错被打残后的救命手段。',
    flavor: '无穷小的累加，终将覆盖整片伤口。',
  },
};

export const SKILL_LIST = [SKILLS.power, SKILLS.trig, SKILLS.integral];

/** 玩家等级下的实际伤害（不含永久强化） */
export function skillDamage(skill, level) {
  return Math.round(skill.damage + (level - 1) * 3);
}

/** 玩家等级下的实际治疗量（不含永久强化） */
export function skillHeal(skill, level) {
  return Math.round(skill.heal + (level - 1) * 4);
}
