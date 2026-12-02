import Phaser from 'phaser';
import { sfx } from './audio.js';

/** 统一色板：低饱和、无渐变，保持像素游戏观感 */
export const COLORS = {
  bg: 0x11142b,
  bgDeep: 0x0b0e20,
  panel: 0x1c2140,
  panelLight: 0x252b52,
  border: 0x4a5288,
  borderSoft: 0x333a63,
  text: '#e8eaf2',
  textDim: '#9aa3c7',
  textFaint: '#6b7398',
  accent: 0x6fa8ff,
  accentText: '#9dc4ff',
  good: 0x64c17a,
  goodText: '#8fe0a3',
  bad: 0xd9534f,
  badText: '#f08a86',
  gold: 0xe8c15a,
  goldText: '#f0d585',
  shadow: 0x05070f,
};

export const FONT = '"Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
export const MATH_FONT = '"Cambria Math", "Times New Roman", Georgia, serif';

export function textStyle(size, color = COLORS.text, extra = {}) {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    ...extra,
  };
}

/** 居中的一段文字 */
export function label(scene, x, y, str, size, color, extra = {}) {
  return scene.add.text(x, y, str, textStyle(size, color, extra)).setOrigin(0.5);
}

/** 像素风硬阴影面板 */
export function panel(scene, x, y, w, h, opts = {}) {
  const {
    fill = COLORS.panel,
    border = COLORS.border,
    alpha = 0.97,
    shadow = true,
    depth = 0,
  } = opts;
  const g = scene.add.graphics().setDepth(depth);
  if (shadow) {
    g.fillStyle(COLORS.shadow, 0.5);
    g.fillRect(x + 4, y + 5, w, h);
  }
  g.fillStyle(fill, alpha);
  g.fillRect(x, y, w, h);
  g.lineStyle(2, border, 1);
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  return g;
}

/**
 * 通用按钮。返回 { container, setText, setEnabled, destroy }
 */
export function makeButton(scene, opts) {
  const {
    x = 0,
    y = 0,
    w = 220,
    h = 52,
    label: str = '按钮',
    fontSize = 18,
    fill = COLORS.panelLight,
    fillHover = 0x323a6b,
    border = COLORS.border,
    textColor = COLORS.text,
    onClick = () => {},
    enabled = true,
    math = false,
  } = opts;

  const container = scene.add.container(x, y);
  const g = scene.add.graphics();
  const t = scene.add
    .text(0, 0, str, {
      fontFamily: math ? MATH_FONT : FONT,
      fontSize: `${fontSize}px`,
      color: textColor,
      align: 'center',
      wordWrap: { width: w - 20 },
    })
    .setOrigin(0.5);

  // 命中层用独立的 Rectangle，而不是给 Container 设 hitArea。
  // Container 的命中区在多层嵌套 / 模态遮罩场景下会被 Phaser 漏判（实测过），
  // Rectangle 自带尺寸型命中区，稳定得多。
  const hit = scene.add
    .rectangle(0, 0, w, h, 0x000000, 0)
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });

  let enabledState = enabled;
  let hover = false;

  const draw = () => {
    g.clear();
    const color = !enabledState ? 0x1a1e38 : hover ? fillHover : fill;
    g.fillStyle(COLORS.shadow, 0.55);
    g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    g.fillStyle(color, 1);
    g.fillRect(-w / 2, -h / 2, w, h);
    g.lineStyle(2, enabledState ? border : COLORS.borderSoft, 1);
    g.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2);
    if (hover && enabledState) {
      g.fillStyle(0xffffff, 0.05);
      g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 4);
    }
    t.setColor(enabledState ? textColor : COLORS.textFaint);
  };

  draw();
  container.add([g, t, hit]);
  container.setSize(w, h);

  hit.on('pointerover', () => {
    if (!enabledState) return;
    hover = true;
    draw();
  });
  hit.on('pointerout', () => {
    hover = false;
    draw();
  });
  hit.on('pointerdown', () => {
    if (!enabledState) return;
    sfx.ui();
    container.setScale(0.97);
  });
  hit.on('pointerup', () => {
    if (!enabledState) return;
    container.setScale(1);
    onClick();
  });

  return {
    container,
    hit,
    setText(s) {
      t.setText(s);
    },
    setEnabled(v) {
      enabledState = !!v;
      if (hit.input) hit.input.enabled = enabledState;
      draw();
    },
    get enabled() {
      return enabledState;
    },
    setVisible(v) {
      container.setVisible(v);
      hit.setVisible(v);
    },
    destroy() {
      container.destroy();
      hit.destroy();
    },
  };
}

/** 条形进度条（生命 / 经验） */
export function makeBar(scene, opts) {
  const {
    x = 0,
    y = 0,
    w = 200,
    h = 14,
    fill = COLORS.good,
    track = 0x0d1024,
    border = COLORS.borderSoft,
    showText = false,
    fontSize = 11,
  } = opts;

  let fillColor = fill;
  const container = scene.add.container(0, 0);
  const g = scene.add.graphics();
  const t = showText
    ? scene.add.text(x + w / 2, y + h / 2, '', textStyle(fontSize, COLORS.text)).setOrigin(0.5)
    : null;

  let ratio = 1;

  const draw = () => {
    g.clear();
    g.fillStyle(track, 1);
    g.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.round((w - 4) * Phaser.Math.Clamp(ratio, 0, 1)));
    if (fw > 0) {
      g.fillStyle(fillColor, 1);
      g.fillRect(x + 2, y + 2, fw, h - 4);
    }
    g.lineStyle(1, border, 1);
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  };
  draw();
  container.add(g);
  if (t) container.add(t);

  return {
    container,
    setRatio(v) {
      ratio = v;
      draw();
    },
    setColor(c) {
      fillColor = c;
      draw();
    },
    setText(s) {
      if (t) t.setText(s);
    },
    destroy() {
      container.destroy();
    },
  };
}

/** 屏幕中央飘字提示：带底板、停留更久、同一场景同时只显示一条 */
export function toast(scene, str, opts = {}) {
  const {
    color = COLORS.text,
    size = 20,
    y = null,
    duration = 2200,
    depth = 900,
    hold = false,
  } = opts;

  // 先把上一条撤掉，避免多条叠在一起看不清
  if (scene.__toast) {
    try {
      scene.__toast.destroy(true);
    } catch {
      /* ignore */
    }
    scene.__toast = null;
  }

  const cx = scene.scale.width / 2;
  const cy = y == null ? scene.scale.height * 0.4 : y;

  const text = scene.add
    .text(0, 0, str, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      align: 'center',
      wordWrap: { width: Math.min(scene.scale.width - 60, 620) },
    })
    .setOrigin(0.5);

  // 底板尺寸跟着文字走
  const padX = 18;
  const padY = 10;
  const w = Math.max(140, text.width + padX * 2);
  const h = text.height + padY * 2;
  const bg = scene.add.graphics();
  bg.fillStyle(0x05070f, 0.82);
  bg.fillRect(-w / 2, -h / 2, w, h);
  bg.lineStyle(2, COLORS.borderSoft, 1);
  bg.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2);

  const box = scene.add.container(cx, cy, [bg, text]).setDepth(depth).setScrollFactor(0);
  scene.__toast = box;

  scene.tweens.add({
    targets: box,
    alpha: 1,
    duration: 1,
  });

  if (!hold) {
    scene.tweens.add({
      targets: box,
      y: cy - 26,
      alpha: 0,
      delay: duration,
      duration: 420,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        if (scene.__toast === box) scene.__toast = null;
        box.destroy(true);
      },
    });
  }
  return box;
}

/** 当前屏幕是否竖屏 */
export function isPortrait(scene) {
  return scene.scale.height > scene.scale.width;
}

/** 依据屏幕宽度算一个安全的字号 */
export function fitSize(scene, base, min, max) {
  const w = scene.scale.width;
  const scale = Phaser.Math.Clamp(w / 900, 0.72, 1.25);
  return Math.round(Phaser.Math.Clamp(base * scale, min, max));
}
