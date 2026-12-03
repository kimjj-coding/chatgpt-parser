import Phaser from 'phaser';
import { gameAudio } from '../audio/gameAudio';
import {
  campaignRooms,
  type CampaignCharacter,
  type CampaignEncounterId,
  type CampaignProp,
  type CampaignRoom,
  type CampaignRoomId,
} from '../data/campaignEvents';
import { loadGameState, saveGameState, type GameState } from '../state/gameState';

type DialogChoice = {
  label: string;
  select: () => void;
};

type InteractionTarget = {
  position: () => { x: number; y: number };
  name: string;
  interact: () => void;
};

export class CampaignScene extends Phaser.Scene {
  private state: GameState = loadGameState();
  private room!: CampaignRoom;
  private player!: Phaser.GameObjects.Image;
  private keys!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private cancelKey!: Phaser.Input.Keyboard.Key;
  private menuKey!: Phaser.Input.Keyboard.Key;
  private targets: InteractionTarget[] = [];
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private dialogChoices: DialogChoice[] = [];
  private selectedChoice = 0;
  private inDialog = false;
  private transitioning = false;
  private prompt!: Phaser.GameObjects.Text;
  private guideText!: Phaser.GameObjects.Text;
  private roomTitle!: Phaser.GameObjects.Text;
  private statusPanel?: Phaser.GameObjects.Container;
  private nearestTarget?: InteractionTarget;
  private bridgeStep = 0;
  private walkedInWater = 0;

  constructor() {
    super('CampaignScene');
  }

  preload(): void {
    this.load.svg('campaign-player', '/assets/player.svg');
    this.load.image('campaign-dormitoriel', '/assets/dormitoriel.png');
    this.load.svg('campaign-sanz', '/assets/nerd.svg');
    this.load.svg('campaign-paprika', '/assets/paprika.svg');
    this.load.svg('campaign-potatied', '/assets/potatied.svg');
    this.load.svg('campaign-ranked-first', '/assets/ranked-first.svg');
    this.load.svg('campaign-chamber', '/assets/chamber-teacher.svg');
  }

  create(): void {
    this.state = loadGameState();
    this.transitioning = false;
    this.inDialog = false;
    this.overlay = [];
    this.targets = [];
    this.bridgeStep = Math.min(2, this.state.storyEvents.filter((event) =>
      event.startsWith('v6_3_6_bridge_step_')).length);
    this.walkedInWater = 0;
    const savedRoom = campaignRooms[this.state.sceneId as CampaignRoomId];
    this.room = savedRoom ?? campaignRooms.dorm_room;
    this.state.chapterId = this.room.chapterId;
    this.state.sceneId = this.room.id;
    this.drawRoom();
    this.createPlayer();
    this.createActors();
    this.createHud();
    this.bindKeys();
    gameAudio.setTrack(this.room.chapterId === 'opening' ? 'school' : 'old_building');
    if (!savedRoom && !this.save()) return;
    this.cameras.main.fadeIn(180, 0, 0, 0);
    this.showRoomEntry();
  }

  update(_time: number, delta: number): void {
    if (this.statusPanel) {
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey) ||
        Phaser.Input.Keyboard.JustDown(this.menuKey)) this.closeStatus();
      return;
    }
    if (this.inDialog) {
      this.updateDialog();
      return;
    }
    if (this.transitioning) return;

    const previousX = this.player.x;
    const previousY = this.player.y;
    const speed = 190 * (delta / 1000);
    if (this.keys.left.isDown) this.player.x -= speed;
    if (this.keys.right.isDown) this.player.x += speed;
    if (this.keys.up.isDown) this.player.y -= speed;
    if (this.keys.down.isDown) this.player.y += speed;
    this.player.x = Phaser.Math.Clamp(this.player.x, 34, 926);
    this.player.y = Phaser.Math.Clamp(this.player.y, 208, 424);
    if (this.room.id === 'water_path' && !this.state.flags.waterStudentEncounterSeen) {
      this.walkedInWater += Phaser.Math.Distance.Between(
        previousX,
        previousY,
        this.player.x,
        this.player.y,
      );
      if (this.walkedInWater > 230 && Math.random() < 0.008) {
        this.recordEvent('v6_3_14_waterway_encounter');
        this.startEncounter('waterway_student');
        return;
      }
    }
    this.updatePrompt();
    this.tryEdgeTransition();
    if (Phaser.Input.Keyboard.JustDown(this.confirmKey) ||
      Phaser.Input.Keyboard.JustDown(this.enterKey)) this.interact();
    if (Phaser.Input.Keyboard.JustDown(this.menuKey)) this.openStatus();
  }

  private bindKeys(): void {
    this.keys = this.input.keyboard!.createCursorKeys();
    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.cancelKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.menuKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
  }

  private drawRoom(): void {
    const { palette } = this.room;
    this.cameras.main.setBackgroundColor(palette.wall);
    this.add.rectangle(480, 270, 960, 540, palette.wall);
    this.add.rectangle(480, 344, 960, 240, palette.floor);
    this.add.rectangle(480, 176, 960, 100, palette.wall);
    this.add.rectangle(480, 218, 960, 4, palette.accent, 0.7);
    for (let x = 26; x < 960; x += 64) {
      this.add.rectangle(x, 284, 2, 20, palette.light, 0.2);
      this.add.rectangle(x + 32, 401, 30, 2, palette.accent, 0.28);
    }
    this.drawWallArchitecture();

    if (this.room.chapterId === 'old_building') {
      this.add.rectangle(480, 405, 960, 48, 0x246079, 0.48);
      for (let x = -24; x < 1000; x += 96) {
        const ripple = this.add.ellipse(x, 401, 58, 4, 0x8dd4d5, 0.42);
        this.tweens.add({
          targets: ripple,
          x: x + 24,
          alpha: { from: 0.4, to: 0.12 },
          duration: 1900 + (x % 5) * 90,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut',
        });
      }
      this.add.rectangle(480, 234, 900, 12, 0x172b3b, 0.7);
      for (let i = 0; i < 9; i += 1) {
        this.add.rectangle(80 + i * 100, 242, 4, 66, 0x9dcac4, 0.14);
      }
    } else {
      this.add.rectangle(480, 410, 960, 40, 0x2d353b, 0.42);
      for (let x = 80; x < 920; x += 168) {
        this.add.rectangle(x, 270, 70, 72, palette.accent, 0.17)
          .setStrokeStyle(3, palette.light, 0.24);
      }
    }

    this.roomTitle = this.add.text(28, 22, this.room.title, {
      color: '#f5ead7',
      backgroundColor: '#0d1520cc',
      padding: { x: 10, y: 7 },
      fontFamily: 'monospace',
      fontSize: '18px',
    }).setDepth(10);

    this.add.text(780, 26, '제안 시안', {
      color: '#151923',
      backgroundColor: '#f1c97b',
      padding: { x: 8, y: 5 },
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(1, 0).setDepth(10);

    this.drawProps();
    this.drawPortals();
    this.drawSetDressing();
  }

  private drawWallArchitecture(): void {
    const { palette } = this.room;
    for (let x = 24; x < 960; x += 160) {
      this.add.rectangle(x, 114, 132, 72, 0x111722, 0.28)
        .setStrokeStyle(3, palette.accent, 0.6);
      this.add.rectangle(x, 148, 112, 3, palette.light, 0.34);
      this.add.rectangle(x - 44, 104, 3, 42, palette.light, 0.24);
      this.add.rectangle(x + 44, 104, 3, 42, palette.light, 0.24);
      this.add.ellipse(x, 72, 62, 10, palette.light, 0.28);
    }

    this.add.rectangle(480, 202, 920, 2, palette.light, 0.16);
    this.add.rectangle(480, 208, 920, 2, palette.accent, 0.24);
    if (this.room.chapterId === 'old_building') {
      for (let x = 72; x < 920; x += 112) {
        this.add.rectangle(x, 164, 34, 26, 0x101f2a, 0.52)
          .setStrokeStyle(2, palette.light, 0.42);
        this.add.ellipse(x, 164, 13, 6, 0x8dd4d5, 0.42);
      }
    }
  }

  private drawSetDressing(): void {
    const isOld = this.room.chapterId === 'old_building';
    const palette = this.room.palette;
    this.add.rectangle(42, 352, 32, 150, palette.accent, 0.3);
    this.add.rectangle(918, 352, 32, 150, palette.accent, 0.3);
    this.add.rectangle(480, 460, 960, 18, isOld ? 0x1d3947 : 0x423e42, 0.62);
    if (this.room.id === 'dorm_room') {
      this.add.rectangle(245, 316, 150, 48, 0xcbb89a).setStrokeStyle(3, 0x514b4c);
      this.add.rectangle(245, 299, 74, 22, 0xf2e5ce);
      this.add.rectangle(657, 314, 105, 46, 0x624a3d).setStrokeStyle(3, 0x291f20);
      this.add.rectangle(657, 290, 98, 8, 0x98734f);
    }
    if (this.room.id === 'home_ec') {
      this.add.rectangle(520, 360, 258, 82, 0x61463c).setStrokeStyle(4, 0xf0d4a0);
      this.add.ellipse(520, 340, 220, 42, 0xd0b48d);
    }
    if (this.room.chapterId === 'old_building') {
      this.add.rectangle(460, 375, 640, 14, 0x9fc8c4, 0.18);
      this.add.rectangle(460, 388, 640, 5, 0x83c7c7, 0.5);
    }
  }

  private drawProps(): void {
    for (const prop of this.room.props) {
      const tint = this.room.palette.accent;
      const object = this.add.container(prop.x, prop.y).setDepth(3);
      const shape = this.add.rectangle(0, 0, 62, 42, tint, 0.92)
        .setStrokeStyle(3, this.room.palette.light);
      const mark = this.add.text(0, 0, this.propGlyph(prop.id), {
        color: '#fff8df',
        fontFamily: 'monospace',
        fontSize: '20px',
      }).setOrigin(0.5);
      object.add([shape, mark]);
      this.add.text(prop.x, prop.y + 32, prop.name, {
        color: '#f8ead2',
        backgroundColor: '#131b26cc',
        padding: { x: 5, y: 3 },
        fontFamily: 'monospace',
        fontSize: '12px',
      }).setOrigin(0.5).setDepth(4);
      this.tweens.add({
        targets: object,
        y: { from: prop.y, to: prop.y - 3 },
        duration: 1300 + prop.x,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
      this.targets.push({
        position: () => ({ x: object.x, y: object.y }),
        name: prop.name,
        interact: () => this.interactProp(prop),
      });
    }
  }

  private propGlyph(id: CampaignProp['id']): string {
    const glyphs: Record<CampaignProp['id'], string> = {
      bed: 'Z',
      snack: '※',
      desk: '▤',
      exit: '⇥',
      san_sample: 'S',
      repair_box: '⚙',
      recipe_cards: '1·2·3',
      mixing_table: '◇',
      pantry: '▥',
      waterwheel: '◉',
      echo_flower: '✳',
      bridge_markers: '⋮',
      scope: '◎',
      fallen_sign: '↗',
      notebook_pile: '▤',
      quiet_lantern: '✦',
      chamber_trace: '∑',
    };
    return glyphs[id];
  }

  private drawPortals(): void {
    const west = this.room.exits.west;
    const east = this.room.exits.east;
    if (west) {
      this.add.rectangle(34, 334, 48, 145, 0x111722, 0.7)
        .setStrokeStyle(2, this.room.palette.light, 0.75);
      this.add.text(34, 424, '←', {
        color: '#f8ead2', fontFamily: 'monospace', fontSize: '24px',
      }).setOrigin(0.5);
    }
    if (east) {
      this.add.rectangle(926, 334, 48, 145, 0x111722, 0.7)
        .setStrokeStyle(2, this.room.palette.light, 0.75);
      this.add.text(926, 424, '→', {
        color: '#f8ead2', fontFamily: 'monospace', fontSize: '24px',
      }).setOrigin(0.5);
    }
  }

  private createPlayer(): void {
    const spawn = this.state.spawnPosition?.sceneId === this.room.id
      ? this.state.spawnPosition
      : undefined;
    this.player = this.add.image(spawn?.x ?? 140, spawn?.y ?? 350, 'campaign-player')
      .setDisplaySize(46, 68)
      .setDepth(8);
    this.tweens.add({
      targets: this.player,
      y: { from: this.player.y, to: this.player.y - 2 },
      duration: 600,
      yoyo: true,
      repeat: -1,
    });
  }

  private createActors(): void {
    const keys: Record<CampaignCharacter['id'], string> = {
      dormitoriel: 'campaign-dormitoriel',
      sanz: 'campaign-sanz',
      paprika: 'campaign-paprika',
      potatied: 'campaign-potatied',
      ranked_first: 'campaign-ranked-first',
      chamber: 'campaign-chamber',
    };
    for (const character of this.room.characters) {
      if (this.room.id === 'old_entry' && character.id === 'chamber') {
        const distant = this.add.image(character.x, character.y, keys[character.id])
          .setDisplaySize(56, 70)
          .setAlpha(0.56)
          .setDepth(2);
        this.time.delayedCall(1500, () => {
          this.tweens.add({
            targets: distant,
            x: character.x + 82,
            alpha: 0,
            duration: 800,
            onComplete: () => distant.destroy(),
          });
        });
        continue;
      }
      const actor = this.add.image(character.x, character.y, keys[character.id])
        .setDisplaySize(character.id === 'dormitoriel' ? 77 : 67,
          character.id === 'dormitoriel' ? 116 : 86)
        .setDepth(6);
      const label = this.add.text(character.x,
        character.y + (character.id === 'dormitoriel' ? 68 : 52), character.name, {
        color: '#fff4df',
        backgroundColor: '#111722dd',
        padding: { x: 6, y: 3 },
        fontFamily: 'monospace',
        fontSize: '13px',
      }).setOrigin(0.5).setDepth(7);
      this.tweens.add({
        targets: [actor, label],
        y: `+=${character.id === 'potatied' ? 5 : 3}`,
        duration: character.id === 'sanz' ? 1900 : 1250,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
      if (character.id === 'potatied' || character.id === 'sanz') {
        this.tweens.add({
          targets: [actor, label],
          x: character.x + (character.id === 'sanz' ? 22 : 14),
          duration: 2600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
        });
      }
      this.targets.push({
        position: () => ({ x: actor.x, y: actor.y }),
        name: character.name,
        interact: () => this.interactCharacter(character),
      });
    }
  }

  private createHud(): void {
    this.prompt = this.add.text(480, 497, '', {
      color: '#f8ead2',
      backgroundColor: '#0d1520df',
      padding: { x: 12, y: 7 },
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5).setDepth(20);
    this.guideText = this.add.text(480, 526, '↑↓←→ 이동  ·  Z/Enter 조사  ·  C 상태  ·  X 취소', {
      color: '#bdc8c9',
      fontFamily: 'monospace',
      fontSize: '12px',
    }).setOrigin(0.5).setDepth(20);
    this.roomTitle.setDepth(20);
    this.add.text(940, 24, this.state.playerName || 'PLAYER', {
      color: '#f5d686',
      backgroundColor: '#111722dd',
      padding: { x: 7, y: 4 },
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(1, 0).setDepth(20);
  }

  private showRoomEntry(): void {
    if (this.state.flags.v6EntrySeen) return;
    this.state.flags.v6EntrySeen = true;
    this.recordEvent('v6_1_7_complete', 'nerd');
    if (!this.save()) return;
    this.showDialog('장면 안내', [
      '너드스타블룩과의 첫 조우가 끝났다. 돌아온 복도에는 아직 살펴볼 곳이 남아 있다.',
      '생활 공간에서 쉴 수 있으며, 복도를 통해 학교의 다른 구역으로 이동할 수 있다.',
    ]);
  }

  private updatePrompt(): void {
    let nearest: InteractionTarget | undefined;
    let nearestDistance = 84;
    for (const target of this.targets) {
      const position = target.position();
      const distance = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        position.x,
        position.y,
      );
      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }
    this.nearestTarget = nearest;
    const exitHint = this.player.x < 72 && this.room.exits.west
      ? '← 이전 방'
      : this.player.x > 888 && this.room.exits.east
        ? '다음 방 →'
        : '';
    this.prompt.setText(nearest
      ? `Z  조사: ${nearest.name}`
      : exitHint);
  }

  private interact(): void {
    if (this.nearestTarget) {
      gameAudio.play('interact');
      this.nearestTarget.interact();
      return;
    }
    this.showDialog('주변', ['가까이 다가가면 조사할 수 있는 대상이 표시된다.']);
  }

  private interactProp(prop: CampaignProp): void {
    this.recordEvent(prop.eventId);
    if (!this.save()) return;
    if (prop.id === 'bed') {
      const choices = [
        { label: '잠시 쉰다', select: () => {
          this.state.hp = 20;
          this.recordEvent('v6_1_10_rested', 'dormitoriel');
          if (!this.save()) return;
          this.showDialog('생활 공간', ['잠깐 쉬었다. 몸 상태가 회복되었다.']);
        } },
        { label: '그만두고 일어난다', select: () =>
          this.showDialog('생활 공간', ['잠자리에서 일어났다.']) },
      ];
      this.showDialog('정돈된 잠자리', prop.description, choices);
      return;
    }
    if (prop.id === 'snack') {
      this.showDialog(prop.name, [
        ...prop.description,
        '가격·판매 주체·아이템 효과는 아직 제안 상태이므로 이 시안에서는 구매를 확정하지 않는다.',
      ]);
      return;
    }
    if (prop.id === 'exit' && this.room.id === 'welfare_exit') {
      this.tryWelfareExit();
      return;
    }
    if (prop.id === 'exit' && this.room.id === 'dorm_room') {
      this.showDialog('생활 공간', ['복도로 나가면 교육복지실 출구에 도착한다.'], [{
        label: '복도로 나간다',
        select: () => this.moveRoom('east'),
      }, {
        label: '조금 더 머문다',
        select: () => this.showDialog('생활 공간', ['필요한 만큼 더 둘러볼 수 있다.']),
      }]);
      return;
    }
    if (prop.id === 'pantry') {
      this.state.flags.homeEcPrepared = true;
      if (!this.save()) return;
      this.showDialog(prop.name, [
        '준비 재료를 확인했다. 다음 순서로 준비대를 살펴보자.',
        ...prop.description,
      ]);
      return;
    }
    if (prop.id === 'mixing_table') {
      if (!this.state.flags.homeEcPrepared) {
        this.showDialog(prop.name, ['먼저 수납장에서 준비 표시를 확인해야 한다.']);
      } else {
        this.state.flags.homeEcMixed = true;
        if (!this.save()) return;
        this.showDialog(prop.name, [
          '준비한 재료를 빈 그릇에 옮겼다.',
          '순서 카드를 조사하면 실습 준비를 마칠 수 있다.',
        ]);
      }
      return;
    }
    if (prop.id === 'recipe_cards') {
      if (this.state.flags.homeEcPrepared && this.state.flags.homeEcMixed) {
        this.state.flags.homeEcPuzzleSolved = true;
        this.recordEvent('v6_2_4_puzzle_solved', 'paprika');
        if (!this.save()) return;
        this.showDialog(prop.name, [
          '재료 준비 → 그릇에 담기 → 순서 확인. 세 단계가 맞게 이어졌다.',
          '실습 준비가 끝났다. 파프리카와 이야기를 나누고 다음 통로로 갈 수 있다.',
        ]);
      } else {
        this.showDialog(prop.name, [
          '카드에는 준비, 담기, 확인의 순서가 그려져 있다.',
          '먼저 수납장을 확인하고, 그다음 준비대를 조사하자.',
        ]);
      }
      return;
    }
    if (prop.id === 'bridge_markers') {
      if (this.state.flags.waterBridgeSolved) {
        this.showDialog(prop.name, ['발판은 이미 물살을 가로질러 이어져 있다.']);
        return;
      }
      this.showDialog(prop.name, [
        '세 표식은 물살의 시작점에서 출구 쪽으로 이어져야 한다.',
        `현재 순서 ${this.bridgeStep}/3 · 잘못 고르면 순서가 처음으로 돌아간다.`,
      ], [
        { label: '물이 들어오는 쪽 표식', select: () => this.chooseBridgeMarker(1) },
        { label: '가운데 표식', select: () => this.chooseBridgeMarker(2) },
        { label: '물이 빠져나가는 쪽 표식', select: () => this.chooseBridgeMarker(3) },
      ]);
      return;
    }
    if (prop.id === 'scope' && this.room.id === 'chamber_gate') {
      this.startEncounter('chamber_boss');
      return;
    }
    this.showDialog(prop.name, prop.description);
  }

  private chooseBridgeMarker(marker: number): void {
    const expected = this.bridgeStep + 1;
    if (marker !== expected) {
      this.bridgeStep = 0;
      this.state.storyEvents = this.state.storyEvents.filter((event) =>
        !event.startsWith('v6_3_6_bridge_step_'));
      if (!this.save()) return;
      this.showDialog('발판 표식', [
        '발판 조각이 물살에 밀려 제자리로 돌아갔다.',
        '물은 들어오는 쪽에서 가운데를 지나 바깥으로 흐른다. 순서를 다시 읽어 보자.',
      ]);
      return;
    }
    this.bridgeStep = marker;
    this.recordEvent(`v6_3_6_bridge_step_${marker}`);
    if (marker === 3) {
      this.state.flags.waterBridgeSolved = true;
      this.recordEvent('v6_3_6_bridge_solved');
      if (!this.save()) return;
      this.showDialog('발판 표식', [
        '세 표식이 물살의 순서대로 맞물렸다. 임시 발판이 이어진다.',
        '이 퍼즐의 세부 규칙은 제안 시안이다.',
      ]);
      return;
    }
    if (!this.save()) return;
    this.showDialog('발판 표식', [
      `표식 ${marker}/3이 이어졌다.`,
      marker === 1
        ? '가운데 표식을 맞춰 보자.'
        : '마지막으로 물이 빠져나가는 쪽을 맞춰 보자.',
    ]);
  }

  private interactCharacter(character: CampaignCharacter): void {
    this.recordEvent(character.eventId, character.id);
    if (!this.save()) return;
    if (character.id === 'dormitoriel') {
      this.tryWelfareExit();
      return;
    }
    if (character.id === 'paprika') {
      const choices = [
        { label: '실습 준비를 확인했다', select: () =>
          this.showDialog(character.name, [
            this.state.flags.homeEcPuzzleSolved
              ? '준비를 마친 것이 확인됐다. 앞쪽 통로가 열려 있다.'
              : '아직 준비가 끝나지 않았다. 수납장, 준비대, 순서 카드를 확인해 보자.',
          ]) },
        { label: '다른 길을 가고 싶다고 말한다', select: () =>
          this.showDialog(character.name, [
            '파프리카는 준비를 마친 뒤 다시 이야기하자고 답한다.',
            '가정 교사와 첫 주요 보스라는 설정은 확정되어 있지만, 이 반응은 제안 시안이다.',
          ]) },
      ];
      this.showDialog(character.name, character.description, choices);
      return;
    }
    if (character.id === 'ranked_first') {
      this.startEncounter('ranked_first_boss');
      return;
    }
    if (character.id === 'chamber' && this.room.id === 'chamber_gate') {
      this.startEncounter('chamber_boss');
      return;
    }
    const choices = character.id === 'potatied'
      ? [
        { label: '무엇을 존경하는지 묻는다', select: () => {
          this.recordEvent('v6_3_2_listened', 'potatied');
          this.showDialog(character.name, [
            '포테이티드는 잠시 말을 고른다.',
            '체임버쌤을 동경하는 학생이라는 점은 확정되어 있다. 구체적인 이유는 제안 시안이다.',
          ]);
        } },
        { label: '먼저 길을 살핀다', select: () =>
          this.showDialog(character.name, ['포테이티드는 길 가장자리로 비켜 선다.']) },
      ]
      : [
        { label: '작업을 살펴본다', select: () =>
          this.showDialog(character.name, character.description) },
        { label: '이름의 뜻을 묻는다', select: () => {
          this.recordEvent('v6_2_2_asked_sanz', 'sanz');
          this.showDialog(character.name, [
            'SANZ는 질문을 듣고 표본장 쪽을 가리킨다.',
            'SAN 수지에서 이름이 유래했다는 점은 사용자 확정이다. 이 대화는 제안 시안이다.',
          ]);
        } },
      ];
    this.showDialog(character.name, character.description, choices);
  }

  private tryWelfareExit(): void {
    if (this.state.flags.dormitorielBossResolved) {
      this.moveRoom('east');
      return;
    }
    const choices: DialogChoice[] = [
      {
        label: '내가 가고 싶은 길을 말한다',
        select: () => {
          const attempts = this.state.storyEvents.filter((event) =>
            event.startsWith('v6_1_11_will_')).length + 1;
          this.recordEvent(`v6_1_11_will_${attempts}`, 'dormitoriel');
          this.recordRelationship('dormitoriel', 'asserted_own_path');
          if (!this.save()) return;
          if (attempts >= 3) this.startEncounter('dormitoriel_boss');
          else this.showDialog('도미토리엘', [
            `주인공은 자신의 선택을 다시 말했다. (${attempts}/3)`,
            '공격 없이 자기 길을 가겠다는 의사를 반복하면 출구를 열어준다는 방향은 확정이다.',
            '구체적인 반복 횟수와 문구는 제안 시안이다.',
          ]);
        },
      },
      {
        label: '왜 걱정하는지 묻는다',
        select: () => {
          this.recordRelationship('dormitoriel', 'asked_about_concern');
          if (!this.save()) return;
          this.showDialog('도미토리엘', [
            '도미토리엘은 바깥 구역을 걱정하며 잠시 더 생각해 보라고 한다.',
            '이 대사의 세부 내용은 제안 시안이다.',
          ]);
        },
      },
      {
        label: '생활 공간으로 돌아간다',
        select: () => this.moveRoom('west'),
      },
    ];
    this.showDialog('도미토리엘', [
      '도미토리엘은 출구 앞에서 주인공을 걱정한다.',
      '대화를 이어가거나 잠시 물러날 수 있다.',
    ], choices);
  }

  private tryEdgeTransition(): void {
    if (this.player.x < 45 && this.room.exits.west) {
      this.moveRoom('west');
      return;
    }
    if (this.player.x > 915 && this.room.exits.east) this.moveRoom('east');
  }

  private moveRoom(direction: 'west' | 'east'): void {
    if (this.transitioning) return;
    const destination = this.room.exits[direction];
    if (!destination) return;
    if (this.room.id === 'welfare_exit' && direction === 'east' &&
      !this.state.flags.dormitorielBossResolved) {
      this.showDialog('출구', ['도미토리엘이 아직 문을 열어 주지 않았다. 먼저 이야기를 나눠 보자.']);
      return;
    }
    if (this.room.id === 'home_ec' && direction === 'east' &&
      !this.state.flags.paprikaBossResolved) {
      if (!this.state.flags.homeEcPuzzleSolved) {
        this.showDialog('가정실', ['준비대의 순서를 확인하고 실습을 마쳐야 한다.']);
        return;
      }
      this.startEncounter('paprika_boss');
      return;
    }
    if (this.room.id === 'water_path' && direction === 'east' &&
      !this.state.flags.waterBridgeSolved) {
      this.showDialog('수로', ['물 위의 발판을 연결하면 다음 방으로 갈 수 있다.']);
      return;
    }
    const current = this.room.id;
    const spawnX = direction === 'east' ? 74 : 886;
    this.state.previousPosition = {
      sceneId: current,
      x: this.player.x,
      y: this.player.y,
    };
    this.state.sceneId = destination;
    this.state.chapterId = campaignRooms[destination].chapterId;
    this.state.spawnPosition = { sceneId: destination, x: spawnX, y: 350 };
    this.recordEvent(`entered_${destination}`);
    if (!this.save()) return;
    this.transitioning = true;
    gameAudio.play('interact');
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart();
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }

  private startEncounter(id: CampaignEncounterId): void {
    if (this.transitioning) return;
    const location = {
      sceneId: this.room.id,
      x: this.player.x,
      y: this.player.y,
    };
    this.state.encounterReturn = location;
    this.state.spawnPosition = location;
    this.state.sceneId = this.room.id;
    if (id === 'chamber_boss') {
      this.state.flags.chamberFirstBossStarted = true;
      this.recordEvent('v6_3_40_chamber_battle_started');
    }
    if (!this.save()) return;
    this.registry.set('encounterId', id);
    this.transitioning = true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('BattleScene');
    });
    this.cameras.main.fadeOut(220, 0, 0, 0);
  }

  private recordEvent(eventId: string, characterId?: string): void {
    if (!this.state.storyEvents.includes(eventId)) this.state.storyEvents.push(eventId);
    if (characterId) this.recordRelationship(characterId, eventId);
  }

  private recordRelationship(characterId: string, eventId: string): void {
    const events = this.state.relationships[characterId] ?? [];
    if (!events.includes(eventId)) this.state.relationships[characterId] = [...events, eventId];
  }

  private save(): boolean {
    if (!saveGameState(this.state)) {
      this.showDialog('저장 오류', [
        '진행을 저장하지 못했다. 브라우저 저장 공간을 확인해 주세요.',
        '개발 로그에도 오류가 기록되었다.',
      ]);
      return false;
    }
    return true;
  }

  private showDialog(
    speaker: string,
    lines: string[],
    choices: DialogChoice[] = [],
  ): void {
    this.closeDialog();
    this.inDialog = true;
    this.dialogChoices = choices;
    this.selectedChoice = 0;
    const panel = this.add.rectangle(480, 391, 884, 170, 0x0b111b, 0.97)
      .setStrokeStyle(3, 0xe7d9bb).setDepth(30);
    const title = this.add.text(72, 317, `${speaker}  ·  제안 시안`, {
      color: '#f1cc7d',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setDepth(31);
    const text = this.add.text(72, 342, lines.join('\n'), {
      color: '#f5eee2',
      fontFamily: 'monospace',
      fontSize: '15px',
      lineSpacing: 4,
      wordWrap: { width: 800 },
    }).setDepth(31);
    this.overlay.push(panel, title, text);

    choices.forEach((choice, index) => {
      const label = this.add.text(78, 416 + index * 22,
        `${index === this.selectedChoice ? '▶' : ' '} ${choice.label}`, {
          color: index === this.selectedChoice ? '#f6d177' : '#c8d1d1',
          fontFamily: 'monospace',
          fontSize: '13px',
        }).setDepth(31);
      this.overlay.push(label);
    });
    const hint = this.add.text(900, 488, choices.length ? '↑↓ 선택 · Z 결정 · X 닫기' : 'Z 닫기', {
      color: '#aeb8bb',
      fontFamily: 'monospace',
      fontSize: '12px',
    }).setOrigin(1, 0).setDepth(31);
    this.overlay.push(hint);
    this.prompt.setVisible(false);
    this.guideText.setVisible(false);
  }

  private updateDialog(): void {
    if (this.dialogChoices.length) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.up!) ||
        Phaser.Input.Keyboard.JustDown(this.keys.left!)) {
        this.selectedChoice =
          (this.selectedChoice - 1 + this.dialogChoices.length) % this.dialogChoices.length;
        this.redrawChoices();
      }
      if (Phaser.Input.Keyboard.JustDown(this.keys.down!) ||
        Phaser.Input.Keyboard.JustDown(this.keys.right!)) {
        this.selectedChoice = (this.selectedChoice + 1) % this.dialogChoices.length;
        this.redrawChoices();
      }
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
        this.closeDialog();
        return;
      }
      if (Phaser.Input.Keyboard.JustDown(this.confirmKey) ||
        Phaser.Input.Keyboard.JustDown(this.enterKey)) {
        const selected = this.dialogChoices[this.selectedChoice];
        this.closeDialog();
        selected.select();
      }
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.confirmKey) ||
      Phaser.Input.Keyboard.JustDown(this.enterKey) ||
      Phaser.Input.Keyboard.JustDown(this.cancelKey)) this.closeDialog();
  }

  private redrawChoices(): void {
    for (const item of this.overlay.slice(3, 3 + this.dialogChoices.length)) item.destroy();
    this.overlay.splice(3, this.dialogChoices.length);
    this.dialogChoices.forEach((choice, index) => {
      const label = this.add.text(78, 416 + index * 22,
        `${index === this.selectedChoice ? '▶' : ' '} ${choice.label}`, {
          color: index === this.selectedChoice ? '#f6d177' : '#c8d1d1',
          fontFamily: 'monospace',
          fontSize: '13px',
        }).setDepth(31);
      this.overlay.push(label);
    });
  }

  private closeDialog(): void {
    this.overlay.forEach((item) => item.destroy());
    this.overlay = [];
    this.dialogChoices = [];
    this.inDialog = false;
    this.prompt.setVisible(true);
    this.guideText.setVisible(true);
  }

  private openStatus(): void {
    this.statusPanel = this.add.container(480, 300).setDepth(50);
    const background = this.add.rectangle(0, 0, 488, 284, 0x0b111b, 0.98)
      .setStrokeStyle(3, 0xf1e8d6);
    const title = this.add.text(0, -104, '상태 · 캠페인 진행', {
      color: '#f5d686', fontFamily: 'monospace', fontSize: '20px',
    }).setOrigin(0.5);
    const body = this.add.text(-205, -66, [
      `이름  ${this.state.playerName || 'PLAYER'}`,
      `장소  ${this.room.title}`,
      `HP   ${this.state.hp}/20`,
      `간식  ${this.state.inventory.length ? this.state.inventory.join(', ') : '없음'}`,
      `도미토리엘  ${this.state.relationships.dormitoriel?.length ?? 0}회 상호작용`,
      `진행  ${this.state.storyEvents.length}개 이벤트 기록`,
      '새 지역 대사는 승인 전 제안 시안으로 표시됩니다.',
    ].join('\n'), {
      color: '#e5e9e4', fontFamily: 'monospace', fontSize: '15px', lineSpacing: 8,
    });
    const help = this.add.text(0, 120, 'C / X 닫기', {
      color: '#abb8bb', fontFamily: 'monospace', fontSize: '13px',
    }).setOrigin(0.5);
    this.statusPanel.add([background, title, body, help]);
  }

  private closeStatus(): void {
    this.statusPanel?.destroy();
    this.statusPanel = undefined;
  }
}
