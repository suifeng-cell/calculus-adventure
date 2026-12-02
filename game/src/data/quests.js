/**
 * 支线任务定义（v3.1）
 *
 * 任务状态存在 GameState.data.quests[id]：
 *   { state: 'active' | 'done', progress: number }
 * 未接取 = 存档里没有这个 id。
 *
 * goal.type 对应真实游戏事件，由 QuestSystem.emit 推进：
 *   kill   —— 击败怪物（payload.area 必须匹配）
 *   answer —— 答对数学题（payload.topic 必须匹配）
 *   chest  —— 打开指定宝箱（payload.id）
 *   item   —— 拾取指定对象（payload.id）
 *
 * 目标达成后不会立刻发奖：要回去找发布任务的 NPC 交付，
 * 这样「完成后的 NPC 反馈」才是真实的，也避免玩家在战斗中莫名得到奖励。
 */
export const QUESTS = [
  {
    id: 'q-scroll',
    name: '失落的卷轴',
    giver: 'scholar',
    area: 'village',
    summary: '老学者丢了一卷手抄笔记，据说落在导数森林的南边。',
    goal: { type: 'item', target: 'obj-scroll-forest', count: 1 },
    goalText: '在导数森林找到那卷数学卷轴',
    rewards: { gold: 80, xp: 60, fragments: 2 },
    dialogue: {
      offer: [
        { who: '老学者 · 黎曼', text: '你来得正好。我把一卷手抄笔记弄丢了，上面抄的是幂函数与积分的对照。' },
        { who: '老学者 · 黎曼', text: '最后一次见它，是在导数森林的南边。树太密，我这把老骨头钻不进去。' },
        { who: '老学者 · 黎曼', text: '找到它，拿回来给我。我给你点像样的东西。' },
      ],
      progress: [
        { who: '老学者 · 黎曼', text: '卷轴还没找到？往森林南边走，树影最深的地方。' },
      ],
      ready: [
        { who: '老学者 · 黎曼', text: '就是这个！字迹还很清晰……你没在路上把它弄湿吧？' },
        { who: '老学者 · 黎曼', text: '拿着，这是你应得的。' },
      ],
      done: [
        { who: '老学者 · 黎曼', text: '那卷笔记我重新抄了一份，放在碑文旁边了。想看随时去。' },
      ],
    },
  },
  {
    id: 'q-hunt',
    name: '森林里的异常',
    giver: 'traveler',
    area: 'forest',
    summary: '旅人觉得树影里的怪物越来越多，想请你清掉一批。',
    goal: { type: 'kill', area: 'forest', count: 4 },
    goalText: '在导数森林击败 4 只怪物',
    rewards: { gold: 100, xp: 80, potion: 2 },
    dialogue: {
      offer: [
        { who: '迷路的旅人', text: '你有没有觉得，这片林子的影子比上个月多了？' },
        { who: '迷路的旅人', text: '它们都从没记住的公式里长出来。你要是能清掉四只，路就好走多了。' },
        { who: '迷路的旅人', text: '我这儿有两瓶药水，本来就是给敢往里走的人准备的。' },
      ],
      progress: [
        { who: '迷路的旅人', text: '还没清完？树影里的东西，你越躲它越追。' },
      ],
      ready: [
        { who: '迷路的旅人', text: '清干净了！这下我敢在这儿多待几天。' },
        { who: '迷路的旅人', text: '药水拿去，路上用。' },
      ],
      done: [
        { who: '迷路的旅人', text: '树林安静多了。谢谢你。' },
      ],
    },
  },
  {
    id: 'q-study',
    name: '积分的回响',
    giver: 'stele',
    area: 'ruins',
    summary: '石碑要求你用积分题证明自己，答对 5 道才算过关。',
    goal: { type: 'answer', topic: 'integral', also: ['defint'], count: 5 },
    goalText: '答对 5 道积分题',
    rewards: { fragments: 3, xp: 90 },
    dialogue: {
      offer: [
        { who: '古老石碑', text: '（石碑发出低沉的嗡鸣）你想再往里走？' },
        { who: '古老石碑', text: '回答五道积分题。答对，我告诉你这层遗迹的结构；答错，我什么也不说。' },
        { who: '古老石碑', text: '去吧。战斗里答的也算。' },
      ],
      progress: [
        { who: '古老石碑', text: '还不够。积分的常数 C，一次都不要忘。' },
      ],
      ready: [
        { who: '古老石碑', text: '五道。够了。' },
        { who: '古老石碑', text: '（石碑裂开一道缝，落下几张公式残页）' },
      ],
      done: [
        { who: '古老石碑', text: '你的积分，比上一次稳。' },
      ],
    },
  },
  {
    id: 'q-chest',
    name: '深山的宝箱',
    giver: 'mountaineer',
    area: 'mountains',
    summary: '登山者说山脉深处有个箱子，但他一个人不敢过去。',
    goal: { type: 'chest', target: 'chest-mountains-deep', count: 1 },
    goalText: '找到并打开山脉深处的研究箱',
    rewards: { charm: 1, gold: 150, xp: 70 },
    dialogue: {
      offer: [
        { who: '登山者 · 阿岚', text: '你也是来爬山脊的？前面那片石阵不太对劲。' },
        { who: '登山者 · 阿岚', text: '我上次在深处看见一个箱子，铁皮包边，像是研究队留下的。' },
        { who: '登山者 · 阿岚', text: '我没敢靠近——你要是能把它打开，回来告诉我里面是什么。' },
      ],
      progress: [
        { who: '登山者 · 阿岚', text: '深处在南边，绕过那几道岩壁才过得去。' },
      ],
      ready: [
        { who: '登山者 · 阿岚', text: '你真打开了？里面是什么？……算了，你自己留着吧。' },
        { who: '登山者 · 阿岚', text: '这张复活符给你，山里用得着。' },
      ],
      done: [
        { who: '登山者 · 阿岚', text: '我打算在这儿多待几天。山脊上的风，比公式好懂。' },
      ],
    },
  },
];

export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

/** 某个 NPC 发布的支线任务 */
export function questsByGiver(npcId) {
  return QUESTS.filter((q) => q.giver === npcId);
}

export const TOTAL_QUESTS = QUESTS.length;
