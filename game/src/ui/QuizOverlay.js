/**
 * 答题面板（DOM + KaTeX）
 *
 * 为什么用 DOM 而不是 Phaser 画布：
 * 1. KaTeX 需要真实 DOM 才能排出教材级的公式
 * 2. 点击走浏览器原生事件，不会出现画布内嵌 Container 命中失效的问题
 * 3. 文字可选中、可缩放，高 DPI 下更清晰
 *
 * 用法：
 *   const quiz = createQuizOverlay({ question, skillName, skillColor, topicLabel, onAnswer, onContinue });
 *   quiz.showFeedback({ correct, chosen }, monsterDead);
 *   quiz.destroy();
 */
import katex from 'katex';
import 'katex/dist/katex.min.css';

const STYLE_ID = 'ca-quiz-style';

const CSS = `
.ca-quiz {
  position: fixed; inset: 0; z-index: 900;
  display: flex; align-items: center; justify-content: center;
  padding: 12px;
  background: rgba(5, 7, 15, 0.86);
  font-family: "Microsoft YaHei", "PingFang SC", system-ui, sans-serif;
  -webkit-tap-highlight-color: transparent;
  overscroll-behavior: contain;
}
.ca-quiz__panel {
  width: min(720px, 100%);
  max-height: calc(100dvh - 24px);
  display: flex; flex-direction: column;
  background: #1c2140;
  border: 2px solid #4a5288;
  box-shadow: 6px 8px 0 rgba(5, 7, 15, 0.55);
  color: #e8eaf2;
}
.ca-quiz__head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 10px; padding: 10px 16px;
  border-bottom: 1px solid #333a63;
  font-size: 13px;
}
.ca-quiz__skill { font-weight: 700; }
.ca-quiz__meta { color: #6b7398; white-space: nowrap; }
.ca-quiz__body {
  padding: 14px 16px;
  overflow-y: auto;
  display: flex; flex-direction: column; gap: 10px;
}
.ca-quiz__prompt {
  text-align: center;
  color: #f2f5ff;
  padding: 4px 0 8px;
  font-size: clamp(18px, 4.2vw, 24px);
  line-height: 1.5;
}
.ca-quiz__prompt .katex { font-size: 1.35em; }
.ca-quiz__opts { display: flex; flex-direction: column; gap: 8px; }
.ca-quiz__opt {
  display: flex; align-items: center; gap: 10px;
  width: 100%; text-align: left;
  padding: 10px 14px;
  background: #232a52;
  border: 2px solid #4a5288;
  color: #e8eaf2;
  font-size: clamp(15px, 3.6vw, 18px);
  font-family: inherit;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, transform 0.06s;
}
.ca-quiz__opt:hover:not(:disabled) { background: #2e3768; border-color: #6fa8ff; }
.ca-quiz__opt:active:not(:disabled) { transform: scale(0.995); }
.ca-quiz__opt:disabled { cursor: default; }
.ca-quiz__opt .katex { font-size: 1.12em; }
.ca-quiz__tag {
  flex: 0 0 auto;
  width: 1.6em; height: 1.6em;
  display: flex; align-items: center; justify-content: center;
  background: #1a1e38; border: 1px solid #4a5288;
  font-size: 0.8em; color: #9aa3c7;
}
.ca-quiz__opt--right { background: #24462f; border-color: #64c17a; }
.ca-quiz__opt--right .ca-quiz__tag { border-color: #64c17a; color: #8fe0a3; }
.ca-quiz__opt--wrong { background: #4a2426; border-color: #d9534f; }
.ca-quiz__opt--wrong .ca-quiz__tag { border-color: #d9534f; color: #f08a86; }
.ca-quiz__opt--dim { opacity: 0.5; }
.ca-quiz__feedback {
  border-top: 1px solid #333a63;
  padding-top: 10px;
  font-size: 14px; line-height: 1.65;
}
.ca-quiz__verdict { font-weight: 700; margin-bottom: 4px; }
.ca-quiz__verdict--ok { color: #8fe0a3; }
.ca-quiz__verdict--bad { color: #f08a86; }
.ca-quiz__explain { color: #9aa3c7; }
.ca-quiz__explain .katex { color: #c8d0ee; }
.ca-quiz__foot {
  display: flex; justify-content: flex-end; gap: 8px;
  padding: 10px 16px 14px;
  border-top: 1px solid #333a63;
}
.ca-quiz__btn {
  min-width: 120px; padding: 10px 18px;
  background: #2e3768; border: 2px solid #6fa8ff;
  color: #e8eaf2; font-family: inherit; font-size: 15px;
  cursor: pointer;
}
.ca-quiz__btn:hover { background: #38427c; }
.ca-quiz__btn:active { transform: scale(0.98); }
.ca-quiz__hint { color: #6b7398; font-size: 12px; margin-right: auto; align-self: center; }
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function renderMath(el, tex, displayMode = false) {
  try {
    katex.render(tex, el, { displayMode, throwOnError: false, strict: false, trust: false });
  } catch (e) {
    el.textContent = tex;
  }
}

/** 解析带 $...$ 的富文本，把公式段渲染成 KaTeX */
function renderRich(el, text) {
  el.textContent = '';
  const parts = String(text).split(/(\$[^$]+\$)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
      const span = document.createElement('span');
      renderMath(span, part.slice(1, -1));
      el.appendChild(span);
    } else {
      el.appendChild(document.createTextNode(part));
    }
  }
}

export function createQuizOverlay(options) {
  ensureStyle();
  const { question, skillName, skillColor, topicLabel, onAnswer, onContinue } = options;

  const root = document.createElement('div');
  root.className = 'ca-quiz';
  root.innerHTML = `
    <div class="ca-quiz__panel" role="dialog" aria-modal="true">
      <div class="ca-quiz__head">
        <span class="ca-quiz__skill"></span>
        <span class="ca-quiz__meta"></span>
      </div>
      <div class="ca-quiz__body">
        <div class="ca-quiz__prompt"></div>
        <div class="ca-quiz__opts"></div>
        <div class="ca-quiz__feedback" hidden>
          <div class="ca-quiz__verdict"></div>
          <div class="ca-quiz__explain"></div>
        </div>
      </div>
      <div class="ca-quiz__foot">
        <span class="ca-quiz__hint">A / B / C / D 也可作答</span>
        <button class="ca-quiz__btn" type="button" hidden>继续</button>
      </div>
    </div>
  `;

  const skillEl = root.querySelector('.ca-quiz__skill');
  const metaEl = root.querySelector('.ca-quiz__meta');
  const promptEl = root.querySelector('.ca-quiz__prompt');
  const optsEl = root.querySelector('.ca-quiz__opts');
  const fbEl = root.querySelector('.ca-quiz__feedback');
  const verdictEl = root.querySelector('.ca-quiz__verdict');
  const explainEl = root.querySelector('.ca-quiz__explain');
  const btnEl = root.querySelector('.ca-quiz__btn');

  skillEl.textContent = skillName;
  skillEl.style.color = skillColor || '#9dc4ff';
  metaEl.textContent = `${topicLabel}　难度 ${'★'.repeat(question.difficulty || 1)}`;

  // 题干：优先用 LaTeX，没有就按富文本渲染
  if (question.tex) {
    const box = document.createElement('div');
    renderMath(box, question.tex, true);
    promptEl.appendChild(box);
  } else {
    renderRich(promptEl, question.prompt || '');
  }

  const buttons = [];
  const answered = { value: false };

  question.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ca-quiz__opt';
    const tag = document.createElement('span');
    tag.className = 'ca-quiz__tag';
    tag.textContent = 'ABCD'[i];
    const body = document.createElement('span');
    body.style.flex = '1';
    // options 里可能是 LaTeX 源码，也可能已经是普通文本
    if (question.tex || /\\|\^|\{/.test(opt)) {
      renderMath(body, opt);
    } else {
      renderRich(body, opt);
    }
    btn.appendChild(tag);
    btn.appendChild(body);
    btn.addEventListener('click', () => {
      if (answered.value) return;
      answered.value = true;
      onAnswer(i);
    });
    optsEl.appendChild(btn);
    buttons.push({ btn, tag, body });
  });

  btnEl.addEventListener('click', () => onContinue());

  // 键盘：A-D / 1-4 作答，空格回车继续
  const onKey = (e) => {
    const key = e.key.toLowerCase();
    const idxByLetter = { a: 0, b: 1, c: 2, d: 3 }[key];
    const idxByDigit = { 1: 0, 2: 1, 3: 2, 4: 3 }[key];
    const idx = idxByLetter !== undefined ? idxByLetter : idxByDigit;
    if (idx !== undefined && !answered.value) {
      e.preventDefault();
      answered.value = true;
      onAnswer(idx);
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !btnEl.hidden) {
      e.preventDefault();
      onContinue();
    }
  };
  window.addEventListener('keydown', onKey);

  document.body.appendChild(root);

  return {
    /** 显示对错反馈；monsterDead 时按钮文案变成「结束战斗」 */
    showFeedback(result, monsterDead) {
      answered.value = true;
      buttons.forEach(({ btn, tag }, i) => {
        btn.disabled = true;
        if (i === question.answer) {
          btn.classList.add('ca-quiz__opt--right');
          tag.textContent = '✓';
        } else if (i === result.chosen) {
          btn.classList.add('ca-quiz__opt--wrong');
          tag.textContent = '✕';
        } else {
          btn.classList.add('ca-quiz__opt--dim');
        }
      });

      verdictEl.className = 'ca-quiz__verdict ' + (result.correct ? 'ca-quiz__verdict--ok' : 'ca-quiz__verdict--bad');
      verdictEl.textContent = result.correct ? '✓ 答对，技能命中！' : `✕ 答错，正确答案是 ${'ABCD'[question.answer]}`;
      renderRich(explainEl, question.explanation || '');
      fbEl.hidden = false;
      btnEl.textContent = monsterDead ? '结束战斗' : '继续';
      btnEl.hidden = false;
      // 让面板在长解析时滚到反馈处
      fbEl.scrollIntoView({ block: 'nearest' });
    },

    destroy() {
      window.removeEventListener('keydown', onKey);
      root.remove();
    },
  };
}
