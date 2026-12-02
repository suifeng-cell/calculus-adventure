import Phaser from 'phaser';
import { createAllTextures } from '../core/art.js';
import { GameState } from '../core/state.js';
import { unlockAudio } from '../core/audio.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    // 一次性生成所有像素贴图
    createAllTextures(this);

    // 读档（没有存档就保持默认值）
    GameState.load();

    // 首个用户手势解锁音频
    this.input.once('pointerdown', () => unlockAudio());
    this.input.keyboard?.once('keydown', () => unlockAudio());

    this.scene.start('Title');
  }
}
