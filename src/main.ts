import Phaser from 'phaser';
import { gameAudio } from './audio/gameAudio';
import { SchoolScene } from './scenes/SchoolScene';
import { BattleScene } from './scenes/BattleScene';
import { CampaignScene } from './scenes/CampaignScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#10131c',
  pixelArt: true,
  scene: [SchoolScene, CampaignScene, BattleScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};

const game = new Phaser.Game(config);
const musicToggle = document.getElementById('music-toggle');
const effectsToggle = document.getElementById('effects-toggle');

function updateAudioControls(): void {
  if (musicToggle) {
    const enabled = gameAudio.isMusicEnabled();
    musicToggle.setAttribute('aria-pressed', String(enabled));
    musicToggle.textContent = `♫ 음악 ${enabled ? '켜짐' : '꺼짐'}`;
  }
  if (effectsToggle) {
    const enabled = gameAudio.isEffectsEnabled();
    effectsToggle.setAttribute('aria-pressed', String(enabled));
    effectsToggle.textContent = `♪ 효과음 ${enabled ? '켜짐' : '꺼짐'}`;
  }
}

musicToggle?.addEventListener('click', () => {
  gameAudio.unlock();
  gameAudio.toggleMusic();
  updateAudioControls();
});
effectsToggle?.addEventListener('click', () => {
  gameAudio.unlock();
  gameAudio.toggleEffects();
  updateAudioControls();
});
document.addEventListener('keydown', () => gameAudio.unlock(), { capture: true, once: true });
document.addEventListener('pointerdown', () => gameAudio.unlock(), { capture: true, once: true });

game.events.once(Phaser.Core.Events.READY, () => {
  game.canvas.tabIndex = 0;
  game.canvas.setAttribute('role', 'application');
  game.canvas.setAttribute('aria-label', 'UNDERFAIL 2D RPG. 화살표 키로 이동하고 Z 또는 Enter로 선택합니다.');
  game.canvas.focus();
});
