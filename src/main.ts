import Phaser from 'phaser';
import { SchoolScene } from './scenes/SchoolScene';
import { BattleScene } from './scenes/BattleScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#10131c',
  pixelArt: true,
  scene: [SchoolScene, BattleScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};

const game = new Phaser.Game(config);
game.events.once(Phaser.Core.Events.READY, () => {
  game.canvas.tabIndex = 0;
  game.canvas.setAttribute('role', 'application');
  game.canvas.setAttribute('aria-label', 'UNDERFAIL 2D RPG. 화살표 키로 이동하고 Z 또는 Enter로 선택합니다.');
  game.canvas.focus();
});
