/**
 * 题库访问层。
 *
 * 所有题目来自 questions.json（固定题库，已通过 tools/verify-math.py 符号核验），
 * 运行时不生成任何新题目，只做「按知识点抽取」。
 */
import bank from './questions.json';

export const QUESTIONS = bank.questions;
export const TOPIC_LABELS = bank.meta.topics;
export const TOTAL_QUESTIONS = QUESTIONS.length;

const BY_TOPIC = {};
for (const q of QUESTIONS) {
  (BY_TOPIC[q.topic] ||= []).push(q);
}

/** 全部知识点，供「技能不区分题型」的随机抽题使用 */
export const ALL_TOPICS = Object.keys(BY_TOPIC);

// 最近抽过的题，避免连续重复
const recent = [];
const RECENT_LIMIT = 8;

export function questionById(id) {
  return QUESTIONS.find((q) => q.id === id) || null;
}

export function poolSize(topics) {
  return topics.reduce((n, t) => n + (BY_TOPIC[t]?.length || 0), 0);
}

/**
 * 从给定知识点里抽一道题。
 *
 * 难度曲线：目标难度随等级上移，但**任何等级都有机会抽到各档题**。
 * 旧版 1 级只给难度 1，导致「简单题太多」，反三角、复合函数这类难题
 * 直到高等级才偶尔出现。现在改成平滑权重，1 级就混入中等题。
 */
export function drawQuestion(topics, level = 1, opts = {}) {
  const { excludeRecent = true, bias = null, preferTopics = null, preferChance = 0.8 } = opts;

  // 技能对应的知识点：80% 直接从这个题池里出，20% 从全题库出。
  // 这样「三角爆破」真的主要在考三角函数，又不会刷到腻。
  let sourceTopics = topics;
  if (preferTopics && preferTopics.length && Math.random() < preferChance) {
    sourceTopics = preferTopics.filter((t) => BY_TOPIC[t] && BY_TOPIC[t].length);
    if (!sourceTopics.length) sourceTopics = topics;
  }

  const pool = [];
  for (const t of sourceTopics) {
    // bias 是「知识点偏好」：同一题池内再按知识点加权
    const tw = (bias && bias[t]) || 1;
    for (const q of BY_TOPIC[t] || []) pool.push({ q, tw });
  }
  if (pool.length === 0) throw new Error(`题库为空：${topics.join(',')}`);

  // 1~2 级瞄准难度 2，3 级起瞄准难度 3
  const targetDiff = level <= 2 ? 2 : 3;
  const weighted = pool.map(({ q, tw }) => {
    const dist = Math.abs((q.difficulty || 1) - targetDiff);
    // 平滑权重：越接近目标越常见，但远处仍有 0.6 的底，避免某些题永远抽不到
    const w = Math.max(0.6, 3.2 - dist * 1.3) * tw;
    return { q, w };
  });

  let candidates = weighted;
  if (excludeRecent) {
    const filtered = weighted.filter(({ q }) => !recent.includes(q.id));
    if (filtered.length >= 3) candidates = filtered;
  }

  const total = candidates.reduce((s, c) => s + c.w, 0);
  let r = Math.random() * total;
  let picked = candidates[0].q;
  for (const c of candidates) {
    r -= c.w;
    if (r <= 0) {
      picked = c.q;
      break;
    }
  }

  recent.push(picked.id);
  while (recent.length > RECENT_LIMIT) recent.shift();
  return picked;
}

export function resetRecent() {
  recent.length = 0;
}
