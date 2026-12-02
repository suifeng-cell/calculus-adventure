/**
 * 技能定义 v3.0
 *
 * 改名原因：v1.0 起题目已不再按题型分配，叫「三角爆破」「积分恢复」会让人
 * 误以为要用对应知识点答题。现在改成纯战斗向命名，效果上也真正区分开：
 *
 *   迅击  —— 稳定输出，无冷却
 *   碎击  —— 高伤，2 回合冷却
 *   愈合  —— 回血 + 少量伤害，2 回合冷却
 *   屏障  —— 不造成伤害，给自身加护盾抵挡下次反击，3 回合冷却
 */
export const SKILLS = {
  power: {
    id: 'power',
    name: '迅击',
    glyph: '⚔',
    color: 0x6fa8ff,
    colorHex: '#9dc4ff',
    damage: 16,
    heal: 0,
    shield: 0,
    cooldown: 0,
    unlockLevel: 1,
    tagline: '稳定输出，无冷却',
    desc: '最基础的攻击。伤害中等但没有冷却，任何时候都能用，是整场战斗的地基。',
    flavor: '快，准，不拖泥带水。',
  },
  trig: {
    id: 'trig',
    name: '碎击',
    glyph: '✹',
    color: 0xd97a4f,
    colorHex: '#f0a37a',
    damage: 34,
    heal: 0,
    shield: 0,
    cooldown: 2,
    unlockLevel: 2,
    tagline: '高伤，两回合冷却',
    desc: '伤害最高的一击，用完后要冷却 2 回合。适合在血线安全时压血，或在关键时刻收尾。',
    flavor: '一次够了。',
  },
  integral: {
    id: 'integral',
    name: '愈合',
    glyph: '✚',
    color: 0x64c17a,
    colorHex: '#8fe0a3',
    damage: 9,
    heal: 30,
    shield: 0,
    cooldown: 2,
    unlockLevel: 3,
    tagline: '回血，两回合冷却',
    desc: '回复自身生命并造成少量伤害。冷却 2 回合，答错被打残后的救命手段。',
    flavor: '把散落的力气重新收拢。',
  },
  ward: {
    id: 'ward',
    name: '屏障',
    glyph: '◈',
    color: 0x8a77c4,
    colorHex: '#b9a6ee',
    damage: 0,
    heal: 0,
    shield: 26,
    cooldown: 3,
    unlockLevel: 5,
    tagline: '加护盾，三回合冷却',
    desc: '不造成伤害，而是在身前织一层护盾，抵挡之后的反击。答错风险大的时候先架盾。',
    flavor: '推演之前，先护住自己。',
  },
};

export const SKILL_LIST = [SKILLS.power, SKILLS.trig, SKILLS.integral, SKILLS.ward];

/** 玩家等级下的实际伤害（不含永久强化） */
export function skillDamage(skill, level) {
  return Math.round((skill.damage || 0) + (skill.damage ? (level - 1) * 3 : 0));
}

/** 玩家等级下的实际治疗量（不含永久强化） */
export function skillHeal(skill, level) {
  return Math.round((skill.heal || 0) + (skill.heal ? (level - 1) * 4 : 0));
}

/** 玩家等级下的护盾量 */
export function skillShield(skill, level) {
  return Math.round((skill.shield || 0) + (skill.shield ? (level - 1) * 2 : 0));
}
