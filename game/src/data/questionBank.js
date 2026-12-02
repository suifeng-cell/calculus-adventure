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
 * 难度会向玩家等级靠拢：等级越高越容易抽到难题，但低难度题仍保留。
 */
export function drawQuestion(topics, level = 1, opts = {}) {
  const { excludeRecent = true } = opts;
  const pool = [];
  for (const t of topics) {
    for (const q of BY_TOPIC[t] || []) pool.push(q);
  }
  if (pool.length === 0) throw new Error(`题库为空：${topics.join(',')}`);

  const targetDiff = level <= 1 ? 1 : level <= 2 ? 2 : 3;
  const weighted = pool.map((q) => {
    const dist = Math.abs((q.difficulty || 1) - targetDiff);
    const w = dist === 0 ? 4 : dist === 1 ? 2 : 1;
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
