import Phaser from 'phaser';
import { gameAudio } from '../audio/gameAudio';
import { openingDialogue, type DialogueBlock } from '../data/dialogue';
import {
  createInitialState,
  loadGameState,
  saveGameState,
  type GameState,
  type WorldPosition,
} from '../state/gameState';

type RoomId =
  | 'title'
  | 'prologue'
  | 'flower'
  | 'bully_room'
  | 'rescue'
  | 'gate'
  | 'welfare'
  | 'switch_hall'
  | 'practice'
  | 'rest'
  | 'supply'
  | 'hallway'
  | 'nerd';
type NpcId = 'bully' | 'dormitoriel' | 'nerd' | 'proggithub' | 'ranked';
type EncounterId =
  | 'bully_tutorial'
  | 'proggithub_tutorial'
  | 'proggithub_random'
  | 'ranked_first'
  | 'nerd_first';

export class SchoolScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Rectangle;
  private prompt!: Phaser.GameObjects.Text;
  private dialoguePanel?: Phaser.GameObjects.Rectangle;
  private dialogueSpeaker?: Phaser.GameObjects.Text;
  private dialogueText?: Phaser.GameObjects.Text;
  private dialoguePortrait?: Phaser.GameObjects.Image;
  private dialogueContinue?: Phaser.GameObjects.Text;
  private choiceTexts: Phaser.GameObjects.Text[] = [];
  private statusPanel?: Phaser.GameObjects.Container;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private cancelKey!: Phaser.Input.Keyboard.Key;
  private menuKey!: Phaser.Input.Keyboard.Key;
  private state: GameState = loadGameState();
  private room: RoomId = 'title';
  private activeBlock?: DialogueBlock;
  private activeDialogueId?: string;
  private lineIndex = 0;
  private choiceMode = false;
  private dialogueOpen = false;
  private statusOpen = false;
  private selectedChoice = 0;
  private nameBuffer = '';
  private nameText?: Phaser.GameObjects.Text;
  private nameCursor = 0;
  private nameOptionTexts: Phaser.GameObjects.Text[] = [];
  private prologueText?: Phaser.GameObjects.Text;
  private prologueArt?: Phaser.GameObjects.Container;
  private prologueIndex = 0;
  private resetKey!: Phaser.Input.Keyboard.Key;
  private npcActors = new Map<NpcId, Phaser.GameObjects.Container>();
  private solidZones: Phaser.Geom.Rectangle[] = [];
  private walkedSinceEncounter = 0;
  private encounterStepTarget = 0;
  private nerdAmbushPending = false;
  private readonly puzzleOrder = [1, 2, 0];
  private switchIndicators: Phaser.GameObjects.Rectangle[] = [];
  private switchHallDoor?: Phaser.GameObjects.Rectangle;
  private transitioning = false;

  constructor() {
    super('SchoolScene');
  }

  preload(): void {
    this.load.image('dormitoriel', '/assets/dormitoriel.png');
    this.load.svg('player', '/assets/player.svg');
    this.load.svg('bully', '/assets/bully.svg');
    this.load.svg('ranked', '/assets/ranked.svg');
    this.load.svg('nerd', '/assets/nerd.svg');
    this.load.svg('proggithub', '/assets/proggithub.svg');
    this.load.svg('notice-board', '/assets/notice-board.svg');
    this.load.svg('switch-panel', '/assets/switch-panel.svg');
    this.load.svg('record-terminal', '/assets/record-terminal.svg');
    this.load.svg('snack-basket', '/assets/snack-basket.svg');
  }

  create(): void {
    this.state = loadGameState();
    this.transitioning = false;
    this.cameras.main.fadeIn(180, 0, 0, 0);
    this.npcActors.clear();
    this.solidZones = [];
    this.switchIndicators = [];
    this.switchHallDoor = undefined;
    this.nerdAmbushPending = false;
    if (!this.state.playerName) {
      this.state.playerName = '';
      this.state.sceneId = 'title';
      this.state.prologueIndex = 0;
      saveGameState(this.state);
    }
    const completed = this.registry.get('completedEncounter') as EncounterId | undefined;
    if (this.state.playerName && (
      completed === 'nerd_first' ||
      this.state.chapterId !== 'opening' ||
      this.state.flags.nerdFirstEncounter
    )) {
      if (completed === 'nerd_first' ||
        (this.state.flags.nerdFirstEncounter && this.state.sceneId === 'nerd')) {
        this.state.chapterId = 'opening';
        this.state.sceneId = 'dorm_room';
        this.state.flags.nerdFirstEncounter = true;
        this.state.storyEvents = [...new Set([...this.state.storyEvents, 'v6_1_7_complete'])];
        saveGameState(this.state);
      }
      this.registry.set('completedEncounter', undefined);
      this.scene.start('CampaignScene');
      return;
    }
    const savedRoom = this.state.sceneId as RoomId;
    this.room = this.validRoom(savedRoom) ? savedRoom : 'title';
    gameAudio.setTrack(
      this.room === 'title' || this.room === 'prologue' || this.room === 'flower' ||
      this.room === 'rescue'
        ? 'opening'
        : 'school',
    );
    this.choiceTexts = [];
    this.nameBuffer = this.state.playerName || '';
    this.prologueIndex = this.state.prologueIndex || 0;

    if (completed === 'bully_tutorial') {
      this.room = 'rescue';
      this.state.sceneId = 'rescue';
      this.state.spawnPosition = { sceneId: 'rescue', x: 480, y: 390 };
      saveGameState(this.state);
    }
    if (completed === 'ranked_first') {
      this.room = 'hallway';
      this.state.sceneId = 'hallway';
      saveGameState(this.state);
    }
    if (completed === 'nerd_first') {
      this.room = 'nerd';
      this.state.sceneId = 'nerd';
      saveGameState(this.state);
    }
    this.registry.set('completedEncounter', undefined);

    this.drawRoom();
    this.createPlayer();
    this.createNpc();
    this.bindKeys();
    if (completed === 'ranked_first') {
      this.openDialogueBlock('rankedAftermath', {
        speaker: '도미토리엘',
        lines: [
          '아이고, 놀라게 할 생각은 없었는데… 늘 저렇게 급하단다.',
          '책을 끝까지 읽고 나면 인사하러 오겠지. 자, 우리도 가 보자.',
        ],
      });
    }
    this.encounterStepTarget = Phaser.Math.Between(10, 20) * 18;
  }

  private validRoom(room: RoomId): boolean {
    return [
      'title',
      'prologue',
      'flower',
      'bully_room',
      'rescue',
      'gate',
      'welfare',
      'switch_hall',
      'practice',
      'rest',
      'supply',
      'hallway',
      'nerd',
    ].includes(room);
  }

  private bindKeys(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.cancelKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.menuKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.resetKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.prompt = this.add.text(480, 510, '', {
      color: '#cbd5e1',
      backgroundColor: '#090d16',
      padding: { x: 12, y: 7 },
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5);
  }

  private drawRoom(): void {
    this.cameras.main.setBackgroundColor('#0d121b');
    if (this.room === 'title') {
      this.add.rectangle(480, 270, 960, 540, 0x10131c);
      this.add.rectangle(480, 300, 740, 330, 0x1b2532)
        .setStrokeStyle(3, 0x6a587b);
      this.drawTitle();
      return;
    }
    this.add.rectangle(480, 270, 960, 540, 0x0d121b);
    const palette: Partial<Record<RoomId, { wall: number; floor: number; trim: number }>> = {
      bully_room: { wall: 0x382d43, floor: 0x49384b, trim: 0x96758e },
      gate: { wall: 0x26384b, floor: 0x3c4d5b, trim: 0x8c9cab },
      welfare: { wall: 0x34433f, floor: 0x48534b, trim: 0xb59b6d },
      switch_hall: { wall: 0x33394d, floor: 0x414458, trim: 0x8e8ab3 },
      practice: { wall: 0x263e4b, floor: 0x3b5155, trim: 0x76a1a0 },
      rest: { wall: 0x3c4038, floor: 0x4c5043, trim: 0xb1a278 },
      supply: { wall: 0x40382e, floor: 0x514638, trim: 0xb49160 },
      hallway: { wall: 0x303b49, floor: 0x414c58, trim: 0x8795a7 },
      nerd: { wall: 0x34404c, floor: 0x45515c, trim: 0x91a3b6 },
      rescue: { wall: 0x3b3934, floor: 0x4a4940, trim: 0xb9a777 },
    };
    const colors = palette[this.room] ?? { wall: 0x263344, floor: 0x45515d, trim: 0x8a7554 };
    this.add.rectangle(480, 133, 960, 122, colors.wall);
    this.add.rectangle(480, 193, 960, 4, 0x141d2a);
    this.add.rectangle(480, 307, 960, 266, colors.floor);
    for (let x = 0; x <= 960; x += 64) {
      this.add.rectangle(x, 320, 2, 242, 0x34404b, 0.9);
      this.add.rectangle(x + 32, 259, 1, 120, 0x606b73, 0.55);
      this.add.rectangle(x + 32, 382, 1, 122, 0x606b73, 0.55);
    }
    this.add.rectangle(480, 197, 960, 8, 0x1b2532);
    this.add.rectangle(480, 447, 960, 17, 0x242f3c);
    this.add.rectangle(480, 439, 960, 3, colors.trim);
    if (this.room !== 'supply' && this.room !== 'switch_hall') {
      for (let x = 90; x < 900; x += 202) {
        this.add.rectangle(x, 126, 106, 75, 0x152333).setStrokeStyle(5, 0x536273);
        this.add.rectangle(x, 126, 92, 61, 0x587383);
        this.add.rectangle(x, 126, 3, 61, 0xb4a27c);
        this.add.rectangle(x, 126, 92, 3, 0xb4a27c);
      }
    }
    this.add.rectangle(480, 46, 960, 92, 0x101722);
    this.add.rectangle(480, 90, 960, 3, 0x6a587b);
    this.add.text(42, 48, this.title(), {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '20px',
    });
    this.add.rectangle(478, 502, 920, 60, 0x0d121b, 0.95)
      .setStrokeStyle(2, 0x776b88);

    if (this.room === 'prologue') this.drawPrologue();
    if (this.room === 'flower') this.drawFlower();
    if (this.room === 'bully_room') this.drawBullyRoom();
    if (this.room === 'rescue') this.drawRescue();
    if (this.room === 'gate') this.drawGate();
    if (this.room === 'welfare') this.drawWelfare();
    if (this.room === 'switch_hall') this.drawSwitchHall();
    if (this.room === 'practice') this.drawPractice();
    if (this.room === 'rest') this.drawRest();
    if (this.room === 'supply') this.drawSupply();
    if (this.room === 'hallway') this.drawHallway();
    if (this.room === 'nerd') this.drawNerd();
    this.drawRoomDetails();
  }

  private drawRoomDetails(): void {
    if (this.room === 'welfare') {
      this.add.rectangle(478, 214, 176, 12, 0x8c785a);
      this.add.rectangle(390, 240, 32, 54, 0x684d3c).setStrokeStyle(2, 0xa5815d);
      this.add.rectangle(565, 240, 32, 54, 0x684d3c).setStrokeStyle(2, 0xa5815d);
      this.add.rectangle(130, 414, 74, 16, 0x34433f);
      this.add.rectangle(130, 401, 38, 6, 0x608466);
      this.add.rectangle(130, 393, 26, 6, 0x76a17b);
      this.add.text(720, 340, '상담실', {
        color: '#b9c9d4', fontFamily: 'monospace', fontSize: '11px',
      }).setOrigin(0.5);
    } else if (this.room === 'switch_hall') {
      for (let x = 340; x <= 680; x += 34) {
        this.add.rectangle(x, 390, 20, 6, x % 68 === 0 ? 0x9084a8 : 0x665f79, 0.8);
      }
      this.add.rectangle(480, 210, 700, 4, 0x817998, 0.6);
      this.add.text(480, 118, '표시를 따라 차례대로 이동하세요', {
        color: '#c4bfd4', fontFamily: 'monospace', fontSize: '13px',
      }).setOrigin(0.5);
    } else if (this.room === 'practice') {
      this.add.rectangle(480, 219, 320, 86, 0x1d343a).setStrokeStyle(4, 0x7ca3a0);
      this.add.text(480, 218, '모의 조우 실습', {
        color: '#c4d6ce', fontFamily: 'monospace', fontSize: '14px',
      }).setOrigin(0.5);
      for (const x of [390, 590]) {
        this.add.rectangle(x, 335, 54, 12, 0x4c5a58);
        this.add.rectangle(x, 350, 8, 24, 0x313d3c);
      }
    } else if (this.room === 'rest') {
      this.add.rectangle(780, 386, 124, 54, 0x5c4c42).setStrokeStyle(3, 0xae9271);
      this.add.rectangle(780, 364, 124, 18, 0x7c6250);
      this.add.rectangle(730, 420, 10, 28, 0x392f2a);
      this.add.rectangle(830, 420, 10, 28, 0x392f2a);
      this.add.rectangle(200, 397, 72, 22, 0x526d54);
      this.add.rectangle(200, 377, 34, 24, 0x6d9069);
      this.add.rectangle(185, 415, 102, 14, 0x594a3d);
    } else if (this.room === 'supply') {
      for (const x of [170, 790]) {
        this.add.rectangle(x, 275, 104, 132, 0x4d4034).setStrokeStyle(3, 0xa8875e);
        for (const y of [236, 274, 312]) {
          this.add.rectangle(x, y, 92, 5, 0xb99b6f);
          this.add.rectangle(x - 22, y - 10, 22, 14, 0x897251);
          this.add.rectangle(x + 16, y - 11, 24, 16, 0x6e6250);
        }
      }
      this.add.text(480, 374, '교실 비품 · 수업 자료', {
        color: '#c5b18c', fontFamily: 'monospace', fontSize: '12px',
      }).setOrigin(0.5);
    } else if (this.room === 'hallway' || this.room === 'nerd') {
      for (const x of [180, 365, 550, 735]) {
        this.add.rectangle(x, 206, 112, 42, 0x263542).setStrokeStyle(2, 0x728294);
        this.add.rectangle(x, 204, 74, 4, 0xa9a27e);
        this.add.text(x, 218, `${this.room === 'nerd' ? '도서' : '교실'} ${Math.floor(x / 10)}`, {
          color: '#cbd5e1', fontFamily: 'monospace', fontSize: '10px',
        }).setOrigin(0.5);
      }
      if (this.room === 'nerd') {
        this.add.rectangle(765, 300, 112, 96, 0x493b32).setStrokeStyle(3, 0xa28668);
        for (let y = 266; y <= 330; y += 24) {
          this.add.rectangle(765, y, 96, 4, 0xb09068);
        }
        for (const [x, y, color] of [
          [735, 253, 0x6d7f9a], [765, 253, 0x8d694f], [795, 253, 0x64775f],
          [748, 277, 0x9b7856], [780, 277, 0x777397], [760, 301, 0x6a8292],
        ]) {
          this.add.rectangle(x, y, 18, 20, color);
        }
      }
    }
  }

  private title(): string {
    const titles: Record<RoomId, string> = {
      title: 'UNDERFAIL',
      prologue: '풍화양상 중학교 배정',
      flower: '꽃밭',
      rescue: '도미토리엘의 구출',
      bully_room: '교문 복도',
      gate: '풍화양상 고등학교',
      welfare: '교육복지반',
      switch_hall: '표시 스위치 연습실',
      practice: '모의 조우 교실',
      rest: '교육복지반 휴게실',
      supply: '교육복지반 보관실',
      hallway: '기초학력동 복도',
      nerd: '기초학력동 복도',
    };
    return titles[this.room];
  }

  private drawTitle(): void {
    this.add.text(480, 180, 'UNDERFAIL', {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '44px',
    }).setOrigin(0.5);
    this.add.text(480, 250, '이름을 입력하세요', {
      color: '#cbd5e1',
      fontFamily: 'monospace',
      fontSize: '18px',
    }).setOrigin(0.5);
    this.nameText = this.add.text(480, 320, this.nameBuffer || '＿', {
      color: '#fde68a',
      fontFamily: 'monospace',
      fontSize: '28px',
    }).setOrigin(0.5);
    this.add.text(480, 360, 'Z / Enter · 선택   X · 지움', {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5);
    this.renderNameOptions();
  }

  private nameOptions(): string[] {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return [...letters, 'BACK', 'DONE', 'RESET'];
  }

  private renderNameOptions(): void {
    this.nameOptionTexts.forEach((text) => text.destroy());
    this.nameOptionTexts = [];
    const options = this.nameOptions();
    const columns = 8;
    options.forEach((option, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const marker = index === this.nameCursor ? '▶ ' : '  ';
      this.nameOptionTexts.push(this.add.text(
        250 + column * 66,
        385 + row * 20,
        `${marker}${option}`,
        {
          color: index === this.nameCursor ? '#fbbf24' : '#f8fafc',
          fontFamily: 'monospace',
          fontSize: option.length > 1 ? '13px' : '16px',
        },
      ).setOrigin(0.5));
    });
  }

  private moveNameCursor(direction: 'left' | 'right' | 'up' | 'down'): void {
    const options = this.nameOptions();
    const columns = 8;
    const rows = Math.ceil(options.length / columns);
    const lastRowStart = (rows - 1) * columns;
    const lastRowCount = options.length - lastRowStart;
    const row = Math.floor(this.nameCursor / columns);
    const column = this.nameCursor % columns;

    if (direction === 'left') {
      this.nameCursor = column > 0
        ? this.nameCursor - 1
        : row * columns + (row === rows - 1 ? lastRowCount - 1 : columns - 1);
    } else if (direction === 'right') {
      const rowCount = row === rows - 1 ? lastRowCount : columns;
      this.nameCursor = column < rowCount - 1
        ? this.nameCursor + 1
        : row * columns;
    } else if (direction === 'up') {
      this.nameCursor = row > 0
        ? this.nameCursor - columns
        : lastRowStart + Math.min(column, lastRowCount - 1);
    } else {
      const next = this.nameCursor + columns;
      if (row < rows - 1 && next < options.length) {
        this.nameCursor = next;
      } else if (row < rows - 1) {
        this.nameCursor = lastRowStart + Math.min(column, lastRowCount - 1);
      } else {
        this.nameCursor = column;
      }
    }

    gameAudio.play('select');
    this.renderNameOptions();
  }

  private drawPrologue(): void {
    this.add.text(480, 115, '프롤로그', {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '16px',
    }).setOrigin(0.5);
    this.add.rectangle(480, 285, 780, 250, 0x1f2937).setStrokeStyle(3, 0x64748b);
    this.drawPrologueIllustration(this.prologueIndex);
    this.prologueText = this.add.text(650, 285, '', {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '20px',
      align: 'left',
      wordWrap: { width: 325 },
      lineSpacing: 10,
    }).setOrigin(0.5);
    this.updateProloguePanel();
  }

  private drawPrologueIllustration(index: number): void {
    this.prologueArt?.destroy(true);
    const art = this.add.container(0, 0).setAlpha(0).setScale(0.96);
    this.prologueArt = art;
    this.tweens.add({
      targets: art,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 320,
      ease: 'Cubic.Out',
    });
    const rect = (x: number, y: number, width: number, height: number, color: number) => {
      art.add(this.add.rectangle(x, y, width, height, color));
    };
    const text = (x: number, y: number, value: string, color: string, size: string) => {
      art.add(this.add.text(x, y, value, {
        color, fontFamily: 'monospace', fontSize: size,
      }).setOrigin(0.5));
    };
    const card = (color: number) => {
      rect(320, 285, 340, 174, color);
      const border = this.add.rectangle(320, 285, 340, 174, 0x000000, 0)
        .setStrokeStyle(2, 0x8c8a83);
      art.add(border);
    };

    if (index === 0) {
      card(0x9bb7bd);
      rect(320, 306, 174, 86, 0xede0bd);
      rect(320, 283, 188, 12, 0x5d6570);
      rect(320, 265, 150, 25, 0xb9a987);
      rect(320, 245, 112, 16, 0xc6b58f);
      for (const [x, y] of [[266, 270], [299, 270], [334, 270], [367, 270], [282, 244], [320, 244], [358, 244]]) {
        rect(x, y, 10, 12, 0x5c8290);
      }
      rect(320, 365, 340, 14, 0x607a55);
      for (const [x, color] of [[256, 0x596f8a], [290, 0x8b5969], [326, 0x667f63], [361, 0x9a7954]]) {
        rect(x, 345, 14, 24, color);
        rect(x, 329, 15, 11, 0xd4aa83);
      }
      text(320, 214, '합주곡 혼합고등학교', '#172434', '13px');
      text(390, 240, '♪', '#985d64', '24px');
    } else if (index === 1) {
      card(0x655e57);
      rect(320, 285, 302, 136, 0xb2a58a);
      rect(320, 252, 208, 54, 0x657d84);
      rect(320, 281, 210, 8, 0xe2d6b8);
      rect(320, 305, 208, 7, 0x554f49);
      for (const [x, color] of [[250, 0x536e88], [279, 0x8b5969], [309, 0x5e7c64], [340, 0x957953], [370, 0x706588], [399, 0x507078]]) {
        rect(x, 330, 13, 30, color);
        rect(x, 310, 14, 12, 0xd7b08c);
      }
      text(320, 226, '각자의 소리가 모여', '#f1eadb', '12px');
      text(320, 238, '하나의 무대가 되었다', '#f1eadb', '12px');
      text(396, 273, '♫', '#f4da91', '24px');
    } else if (index === 2) {
      card(0x524c49);
      rect(316, 289, 164, 120, 0xe6ddc9);
      rect(316, 244, 136, 18, 0x7d3739);
      text(316, 244, '폐교 확인', '#fff1e5', '12px');
      rect(316, 269, 112, 3, 0x8a8275);
      rect(316, 280, 112, 3, 0x8a8275);
      rect(316, 291, 112, 3, 0x8a8275);
      rect(316, 317, 84, 20, 0x762e31);
      text(316, 317, '확  인', '#fff1e5', '12px');
      rect(390, 336, 22, 46, 0x23252a);
      rect(380, 354, 10, 28, 0x23252a);
      text(398, 293, '•', '#77b9d1', '26px');
      text(388, 310, '•', '#77b9d1', '22px');
      text(380, 219, '날짜가 적힌 서류', '#ded3c0', '11px');
    } else {
      card(0x313942);
      rect(320, 293, 172, 116, 0xd7cfbb);
      rect(320, 252, 142, 18, 0x4b5560);
      text(320, 252, '202X  배정 통지', '#f3ead4', '11px');
      for (let y = 274; y <= 311; y += 12) rect(320, y, 116, 2, 0x8a857a);
      rect(320, 329, 106, 28, 0xa39a87);
      text(320, 329, '풍화양상 중학교', '#292e33', '10px');
      rect(390, 285, 64, 82, 0x1a2531);
      rect(390, 282, 72, 10, 0x647383);
      rect(369, 293, 5, 68, 0x9aa3a3);
      rect(411, 293, 5, 68, 0x9aa3a3);
      rect(390, 307, 7, 18, 0x9aa3a3);
      rect(390, 336, 7, 18, 0x9aa3a3);
      text(320, 226, '닫힌 문 앞에 남은 통지서', '#cad0d1', '11px');
    }
  }

  private updateProloguePanel(): void {
    const panels = [
      '꿈을 향해 나아가는 학생이, 그 꿈 위에 함께하는 학교가 있었다.',
      '많은 학생의 꿈이 함께하는 합주곡 혼합고등학교.',
      '그러나 학적과 성적 부진이 학교의 문을 닫게 했다.',
      '202X년, 풍화양상 중학교의 배정 통지서가 펼쳐진다.',
    ];
    if (!this.prologueText) return;
    this.prologueText.setText(panels[this.prologueIndex] ?? panels[panels.length - 1]);
    this.prologueText.setAlpha(0);
    this.tweens.add({
      targets: this.prologueText,
      alpha: 1,
      duration: 250,
      delay: 80,
      ease: 'Sine.Out',
    });
  }

  private drawFlower(): void {
    this.add.rectangle(480, 300, 860, 290, 0x26364a);
    this.add.rectangle(480, 164, 860, 16, 0x7b6a50).setStrokeStyle(3, 0xc7b58a);
    for (let i = 0; i < 18; i += 1) {
      const x = 110 + (i % 6) * 148;
      const y = 210 + Math.floor(i / 6) * 62;
      this.add.rectangle(x, y + 5, 5, 18, 0x5f8f63);
      const bloom = this.add.container(x - 4, y - 8, [
        this.add.rectangle(0, 0, 18, 12, i % 3 === 0 ? 0xfde68a : 0x8bd3a3),
        this.add.rectangle(4, -4, 10, 10, i % 3 === 0 ? 0xeabf52 : 0x65b985),
      ]);
      this.tweens.add({
        targets: bloom,
        angle: { from: -3, to: 3 },
        duration: 1500 + (i % 5) * 190,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
        delay: (i % 6) * 110,
      });
    }
    this.add.rectangle(80, 300, 18, 220, 0x1b2635).setStrokeStyle(3, 0x718096);
    this.add.rectangle(880, 300, 18, 220, 0x1b2635).setStrokeStyle(3, 0x718096);
    this.drawNpc('bully', 480, 260, 0xc084fc, '불리');
  }

  private drawRescue(): void {
    this.add.rectangle(480, 300, 860, 290, 0x26364a);
    this.add.rectangle(480, 164, 860, 16, 0x7b6a50).setStrokeStyle(3, 0xc7b58a);
    this.add.rectangle(140, 300, 170, 34, 0x3f4f63).setStrokeStyle(3, 0x9aa8ba);
    this.add.rectangle(820, 300, 170, 34, 0x3f4f63).setStrokeStyle(3, 0x9aa8ba);
    this.add.rectangle(140, 282, 46, 6, 0x8a7354);
    this.add.rectangle(820, 282, 46, 6, 0x8a7354);
    this.add.rectangle(870, 300, 24, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.drawNpc('dormitoriel', 480, 260, 0xfbbf24, '도미토리엘');
  }

  private drawBullyRoom(): void {
    this.add.rectangle(480, 270, 860, 130, 0x202936);
    this.add.rectangle(480, 146, 124, 92, 0x172033).setStrokeStyle(3, 0x96758e);
    this.drawNpc('bully', 480, 250, 0xc084fc, '불리');
  }

  private drawGate(): void {
    this.add.rectangle(480, 270, 180, 220, 0x182436).setStrokeStyle(5, 0x94a3b8);
  }

  private drawWelfare(): void {
    this.add.rectangle(90, 300, 24, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.rectangle(870, 300, 24, 136, 0x172033).setStrokeStyle(3, 0xb59b6d);
    this.add.image(210, 230, 'notice-board').setDisplaySize(144, 96);
    this.add.rectangle(720, 300, 100, 130, 0x283448).setStrokeStyle(3, 0x718096);
    this.addSolidZone(720, 300, 100, 130);
    this.add.rectangle(720, 246, 74, 8, 0x526172);
    this.add.rectangle(720, 226, 36, 36, 0xf3f4f6).setStrokeStyle(3, 0x94a3b8);
    this.add.text(720, 226, '담임실', {
      color: '#263449',
      fontFamily: 'monospace',
      fontSize: '10px',
    }).setOrigin(0.5);
    this.add.text(210, 292, '안내 자료', {
      color: '#cbd5e1',
      fontFamily: 'monospace',
      fontSize: '14px',
    }).setOrigin(0.5);
  }

  private drawSwitchHall(): void {
    this.add.rectangle(480, 270, 860, 320, 0x26364a).setStrokeStyle(3, 0x172334);
    this.add.rectangle(480, 170, 860, 28, 0x7b8a9d);
    this.add.rectangle(480, 420, 860, 28, 0x7b8a9d);
    this.add.rectangle(90, 292, 24, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.image(240, 260, 'notice-board').setDisplaySize(174, 116);
    this.add.text(240, 239, '안내', {
      color: '#f1f5f9',
      fontFamily: 'monospace',
      fontSize: '17px',
    }).setOrigin(0.5);
    this.add.text(240, 272, '● → ▲ → ◆', {
      color: '#cbd5e1',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5);
    const active = this.state.flags.switchHallSolved;
    [390, 510, 630].forEach((x, index) => {
      const progress = this.state.puzzleProgress ?? 0;
      const lit = active || this.puzzleOrder.slice(0, progress).includes(index);
      this.add.image(x, 310, 'switch-panel').setDisplaySize(52, 52);
      this.switchIndicators.push(this.add.rectangle(
        x, 310, 14, 14, lit ? 0x22c55e : 0x526172,
      ));
      this.add.text(x, 356, ['◆', '●', '▲'][index], {
        color: lit ? '#86efac' : '#dce7ef',
        fontFamily: 'monospace',
        fontSize: '17px',
      }).setOrigin(0.5);
    });
    if (active) {
      this.switchHallDoor = this.add.rectangle(870, 292, 28, 136, 0x172033)
        .setStrokeStyle(3, 0x22c55e);
    } else {
      this.switchHallDoor = this.add.rectangle(870, 292, 28, 136, 0x172033)
        .setStrokeStyle(3, 0x718096);
    }
  }

  private drawPractice(): void {
    this.add.rectangle(480, 270, 860, 320, 0x26364a).setStrokeStyle(3, 0x172334);
    this.add.rectangle(480, 170, 860, 28, 0x7b8a9d);
    this.add.rectangle(480, 420, 860, 28, 0x7b8a9d);
    this.add.rectangle(90, 292, 24, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.rectangle(870, 292, 28, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.rectangle(220, 260, 156, 90, 0x5a4d42).setStrokeStyle(3, 0xb5a17e);
    this.addSolidZone(220, 260, 156, 90);
    this.add.rectangle(220, 238, 120, 10, 0x3c4656);
    this.add.text(220, 222, '연습용 교탁', {
      color: '#f1e8d5',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5);
    this.add.rectangle(490, 260, 180, 62, 0x34465a).setStrokeStyle(3, 0x91a1b5);
    this.add.text(490, 260,
      this.state.flags.proggithubTutorial ? '모의 조우 완료' : '전투 연습 안내', {
        color: '#e2e8f0',
        fontFamily: 'monospace',
        fontSize: '15px',
      }).setOrigin(0.5);
    if (this.state.flags.proggithubTutorial) {
      this.add.rectangle(870, 292, 28, 136, 0x172033)
        .setStrokeStyle(3, 0x22c55e);
    }
  }

  private drawRest(): void {
    this.add.rectangle(480, 270, 860, 320, 0x26364a).setStrokeStyle(3, 0x172334);
    this.add.rectangle(480, 170, 860, 28, 0x7b8a9d);
    this.add.rectangle(480, 420, 860, 28, 0x7b8a9d);
    this.add.rectangle(90, 292, 24, 136, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.rectangle(480, 145, 110, 96, 0x172033).setStrokeStyle(3, 0xb1a278);
    this.add.image(360, 278, 'record-terminal').setDisplaySize(64, 64);
    const saveMark = this.add.star(360, 250, 4, 4, 10,
      this.state.flags.welfareCheckpoint ? 0xfbbf24 : 0xf8fafc)
      .setStrokeStyle(1, 0xfff1b6);
    this.tweens.add({
      targets: saveMark,
      alpha: { from: 0.45, to: 1 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    this.add.text(360, 328,
      this.state.flags.welfareCheckpoint ? '기록 저장됨' : '기록 단말기', {
        color: '#dce7ef',
        fontFamily: 'monospace',
        fontSize: '13px',
      }).setOrigin(0.5);
    this.add.image(680, 278, 'notice-board').setDisplaySize(82, 54);
    this.add.text(680, 328, '보관실 안내', {
      color: '#dce7ef',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5);
    this.add.rectangle(870, 292, 28, 136, 0x172033)
      .setStrokeStyle(3, 0x718096);
    this.add.text(480, 199, '교육복지반 휴게실', {
      color: '#dce7ef',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5);
  }

  private drawSupply(): void {
    this.add.rectangle(480, 280, 760, 260, 0x26364a).setStrokeStyle(4, 0x1b2432);
    this.add.rectangle(480, 428, 112, 80, 0x172033).setStrokeStyle(3, 0xb49160);
    this.add.image(280, 260, 'notice-board').setDisplaySize(180, 118);
    this.add.image(480, 260, 'snack-basket').setDisplaySize(92, 68);
    this.add.image(680, 260, 'record-terminal').setDisplaySize(84, 84);
    this.add.text(280, 330, '복도 안내도', {
      color: '#dce7ef', fontFamily: 'monospace', fontSize: '14px',
    }).setOrigin(0.5);
    this.add.text(480, 330, this.state.flags.candyClaimed ? '사탕을 챙김' : '간식 바구니', {
      color: '#dce7ef', fontFamily: 'monospace', fontSize: '14px',
    }).setOrigin(0.5);
    this.add.text(680, 330, '낡은 기록기', {
      color: '#dce7ef', fontFamily: 'monospace', fontSize: '14px',
    }).setOrigin(0.5);
    this.add.text(480, 190, '교육복지반 보관실', {
      color: '#dce7ef', fontFamily: 'monospace', fontSize: '16px',
    }).setOrigin(0.5);
  }

  private addSolidZone(x: number, y: number, width: number, height: number): void {
    this.solidZones.push(new Phaser.Geom.Rectangle(
      x - width / 2,
      y - height / 2,
      width,
      height,
    ));
  }

  private drawHallway(): void {
    this.add.rectangle(480, 270, 860, 180, 0x3d4a5c).setStrokeStyle(4, 0x1b2432);
    this.add.rectangle(480, 174, 860, 28, 0x7b8a9d);
    this.add.rectangle(480, 366, 860, 28, 0x7b8a9d);
    for (let x = 120; x < 860; x += 170) {
      this.add.rectangle(x, 270, 90, 82, 0x2a3545).setStrokeStyle(3, 0x718096);
      this.add.rectangle(x - 30, 255, 18, 48, 0x526172);
      this.add.rectangle(x + 30, 255, 18, 48, 0x526172);
    }
    this.add.rectangle(90, 270, 24, 112, 0x172033).setStrokeStyle(3, 0x718096);
    this.add.rectangle(870, 270, 24, 112, 0x172033).setStrokeStyle(3, 0x718096);
    if (!this.state.flags.rankedFirstEncounter) {
      this.add.text(480, 205, '복도 끝에서 책장을 넘기는 소리가 난다.', {
        color: '#94a3b8',
        fontFamily: 'monospace',
        fontSize: '16px',
      }).setOrigin(0.5);
    }
  }

  private drawNerd(): void {
    this.add.rectangle(480, 270, 860, 180, 0x3d4a5c).setStrokeStyle(4, 0x1b2432);
    this.add.rectangle(480, 174, 860, 28, 0x7b8a9d);
    this.add.rectangle(480, 366, 860, 28, 0x7b8a9d);
    this.add.rectangle(130, 270, 120, 90, 0x283548).setStrokeStyle(3, 0x718096);
    this.add.rectangle(350, 270, 120, 90, 0x283548).setStrokeStyle(3, 0x718096);
    this.add.rectangle(90, 270, 24, 112, 0x172033).setStrokeStyle(3, 0x718096);
    if (this.state.flags.nerdFirstEncounter) {
      this.add.text(480, 205, '너드스타블룩이 비킨 길', {
        color: '#86efac',
        fontFamily: 'monospace',
        fontSize: '16px',
      }).setOrigin(0.5);
    }
  }

  private createPlayer(): void {
    if (this.room === 'title' || this.room === 'prologue') return;
    const positions: Record<RoomId, { x: number; y: number }> = {
      title: { x: 480, y: 350 },
      prologue: { x: 480, y: 350 },
      flower: { x: 480, y: 390 },
      rescue: { x: 480, y: 390 },
      bully_room: { x: 480, y: 350 },
      gate: { x: 480, y: 390 },
      welfare: { x: 180, y: 350 },
      switch_hall: { x: 180, y: 350 },
      practice: { x: 180, y: 350 },
      rest: { x: 180, y: 350 },
      supply: { x: 480, y: 360 },
      hallway: { x: 180, y: 350 },
      nerd: { x: 480, y: 350 },
    };
    const savedPosition = this.state.spawnPosition;
    const position = savedPosition?.sceneId === this.room
      ? { x: savedPosition.x, y: savedPosition.y }
      : positions[this.room];
    this.player = this.add.rectangle(position.x, position.y, 22, 22, 0xf87171, 0);
    this.player.setData('shadow', this.add.ellipse(position.x, position.y + 23, 24, 8, 0x10131c, 0.62));
    this.player.setData('sprite', this.add.image(position.x, position.y, 'player')
      .setDisplaySize(38, 56));
    this.player.setData('facing', 1);
    this.player.setData('lastX', position.x);
    this.player.setData('lastY', position.y);
  }

  private createNpc(): void {
    if (this.room === 'welfare') this.drawNpc('dormitoriel', 720, 280, 0xfbbf24, '도미토리엘');
    if (this.room === 'practice' && !this.state.flags.proggithubTutorial) {
      this.drawNpc('proggithub', 700, 270, 0x60a5fa, '프로깃허브');
    }
    if (this.room === 'hallway') {
      this.drawNpc(
        'dormitoriel',
        this.state.flags.rankedFirstEncounter ? 640 : 270,
        270,
        0xfbbf24,
        '도미토리엘',
      );
      if (!this.state.flags.rankedFirstEncounter) {
        this.drawNpc('ranked', 700, 270, 0x60a5fa, '전교 2등');
      }
    }
  }

  private drawNpc(id: NpcId, x: number, y: number, color: number, label: string): void {
    const body = this.add.image(0, -2, id).setDisplaySize(
      id === 'proggithub' ? 68 : id === 'dormitoriel' ? 76 : 80,
      id === 'proggithub' ? 88 : id === 'dormitoriel' ? 112 : 112,
    );
    const shadow = this.add.ellipse(0, 48, 34, 9, 0x10131c, 0.55);
    const name = this.add.text(0, 52, label, {
      color: '#f8fafc',
      backgroundColor: '#111827',
      padding: { x: 6, y: 4 },
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5);
    const actor = this.add.container(x, y, [shadow, body, name]);
    this.npcActors.set(id, actor);
    this.tweens.add({
      targets: body,
      y: { from: -1, to: -5 },
      duration: Phaser.Math.Between(900, 1400),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    const patrol = id === 'bully' || id === 'ranked'
      ? 24
      : id === 'dormitoriel' || id === 'nerd'
        ? 12
        : 18;
    this.tweens.add({
      targets: actor,
      x: { from: x - patrol, to: x + patrol },
      duration: Phaser.Math.Between(3200, 4300),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
      onUpdate: () => body.setFlipX(actor.x < x),
    });
  }

  update(time: number, delta: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.resetKey)) {
      this.resetGame();
      return;
    }
    if (this.transitioning) return;
    this.animatePlayer(time, false);
    if (this.room === 'title') {
      this.prompt?.setText('');
      this.prompt?.setVisible(false);
      const options = this.nameOptions();
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left!)) {
        this.moveNameCursor('left');
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right!)) {
        this.moveNameCursor('right');
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.up!)) {
        this.moveNameCursor('up');
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.down!)) {
        this.moveNameCursor('down');
      }
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
        this.nameBuffer = this.nameBuffer.slice(0, -1);
        this.nameText?.setText(this.nameBuffer || '＿');
      }
      if (this.confirmPressed()) {
        const option = options[this.nameCursor];
        if (option === 'BACK') {
          this.nameBuffer = this.nameBuffer.slice(0, -1);
          this.nameText?.setText(this.nameBuffer || '＿');
        } else if (option === 'RESET') {
          this.resetGame();
        } else if (option === 'DONE') {
          this.state.playerName = this.nameBuffer.trim() || 'PLAYER';
          this.state.sceneId = 'prologue';
          saveGameState(this.state);
          this.changeRoom('prologue');
        } else {
          if (this.nameBuffer.length < 6) {
            this.nameBuffer += option;
            this.nameText?.setText(this.nameBuffer);
          }
        }
      }
      return;
    }
    this.prompt?.setVisible(true);
    if (this.room === 'prologue') {
      this.prompt?.setText('Z / Enter · 다음 장면');
      if (this.confirmPressed()) {
        this.prologueIndex += 1;
        if (this.prologueIndex >= 4) {
          this.state.prologueIndex = 4;
          this.state.sceneId = 'flower';
          saveGameState(this.state);
          this.changeRoom('flower');
        } else {
          this.state.prologueIndex = this.prologueIndex;
          saveGameState(this.state);
          this.drawPrologueIllustration(this.prologueIndex);
          this.updateProloguePanel();
        }
      }
      return;
    }
    if (this.statusOpen) {
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey) ||
        Phaser.Input.Keyboard.JustDown(this.menuKey)) this.closeStatus();
      return;
    }
    if (this.dialogueOpen) {
      this.updateDialogue();
      return;
    }
    if (this.nerdAmbushPending) return;
    if (this.room === 'flower') {
      this.prompt?.setText('Z / Enter · 불리와 대화');
      if (this.confirmPressed()) this.openDialogue('bully');
      return;
    }
    if (this.room === 'rescue' && !this.state.flags.welfareGuideSeen) {
      this.prompt?.setText('Z / Enter · 도미토리엘과 대화');
      if (this.confirmPressed()) this.openDialogue('dormitoriel');
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.menuKey)) {
      this.openStatus();
      return;
    }

    const frameScale = delta / 16.667;
    const moveX = Number(this.cursors.right.isDown) - Number(this.cursors.left.isDown);
    const moveY = Number(this.cursors.down.isDown) - Number(this.cursors.up.isDown);
    const movementLength = Math.hypot(moveX, moveY) || 1;
    const moved = moveX !== 0 || moveY !== 0
      ? this.move(
        moveX / movementLength * 2.6 * frameScale,
        moveY / movementLength * 2.6 * frameScale,
      )
      : false;
    this.animatePlayer(time, moved);
    if (this.checkRandomEncounter()) return;

    if (this.room === 'nerd' && !this.state.flags.nerdFirstEncounter &&
      this.player.x >= 500) {
      this.triggerNerdAmbush();
      return;
    }

    const npc = this.nearbyNpc();
    if (npc) {
      this.prompt.setText(`Z / Enter - ${this.npcName(npc)}와 대화`);
      if (this.confirmPressed()) this.openDialogue(npc);
      return;
    }

    if (this.room === 'bully_room') {
      this.prompt.setText('Z / Enter - 불리와 대화');
      if (this.player.y <= 150 && this.state.flags.bullyTutorial) {
        this.changeRoom('gate', { x: 480, y: 390 });
      }
    } else if (this.room === 'gate') {
      if (this.player.y <= 150 && this.state.flags.bullyTutorial) {
        this.changeRoom('welfare', { x: 480, y: 390 });
      } else if (this.player.y >= 418 && this.state.flags.bullyTutorial) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('주변을 살펴볼 수 있다');
      }
    } else if (this.room === 'welfare') {
      const nearBoard = Phaser.Math.Distance.Between(this.player.x, this.player.y, 210, 230) < 70;
      if (nearBoard) {
        this.prompt.setText('Z / Enter - 안내 자료 살펴보기');
        if (this.confirmPressed()) {
          this.openMessage('안내 자료', [
            '여러 안내물이 꽂혀 있다. 필요한 자료를 직접 골라 볼 수 있다.',
          ]);
        }
      } else if (this.player.x >= 872 && this.atSideDoor()) {
        this.changeRoom('switch_hall');
      } else if (this.player.x <= 88 && this.atSideDoor()) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('Z / Enter - 주변 살펴보기 · C - 상태');
      }
    } else if (this.room === 'switch_hall') {
      const nearSign = Phaser.Math.Distance.Between(this.player.x, this.player.y, 240, 260) < 68;
      const switchXs = [390, 510, 630];
      const nearSwitch = switchXs.findIndex((x) =>
        Phaser.Math.Distance.Between(this.player.x, this.player.y, x, 310) < 55);
      if (nearSign) {
        this.prompt.setText('Z / Enter - 안내 표지 읽기');
        if (this.confirmPressed()) {
          this.state.flags.switchHallHintSeen = true;
          saveGameState(this.state);
          this.openMessage('안내 표지', [
            '발판의 모양을 ●, ▲, ◆ 순으로 밟아야 한다.',
            '순서가 틀리면 처음부터 다시 시작한다.',
          ]);
        }
      } else if (nearSwitch >= 0 && !this.state.flags.switchHallSolved) {
        const progress = this.state.puzzleProgress ?? 0;
        const expected = this.puzzleOrder[progress];
        this.prompt.setText(`Z / Enter - ${['◆', '●', '▲'][nearSwitch]} 발판`);
        if (this.confirmPressed()) {
          if (nearSwitch === expected) {
            this.state.puzzleProgress = progress + 1;
            this.switchIndicators[nearSwitch]?.setFillStyle(0x22c55e);
            this.tweens.add({
              targets: this.switchIndicators[nearSwitch],
              scale: { from: 0.7, to: 1.35 },
              alpha: { from: 0.5, to: 1 },
              duration: 180,
              yoyo: true,
              ease: 'Back.Out',
            });
            if (this.state.puzzleProgress >= this.puzzleOrder.length) {
              this.state.flags.switchHallSolved = true;
              this.state.puzzleProgress = 0;
              this.switchHallDoor?.setStrokeStyle(3, 0x22c55e);
              saveGameState(this.state);
              this.openMessage('발판', ['세 표시가 차례로 켜진다. 잠금장치가 풀렸다.']);
            } else {
              saveGameState(this.state);
              this.openMessage('발판', ['표시가 켜졌다. 안내판의 다음 모양을 찾아보자.']);
            }
          } else {
            this.state.puzzleProgress = 0;
            this.switchIndicators.forEach((indicator) => indicator.setFillStyle(0x526172));
            saveGameState(this.state);
            this.openMessage('발판', ['순서가 맞지 않는다. 안내판을 다시 확인하자.']);
          }
        }
      } else if (this.state.flags.switchHallSolved && this.player.x >= 872 && this.atSideDoor()) {
        this.changeRoom('practice', { x: 130, y: 350 });
      } else if (this.player.x <= 88 && this.atSideDoor()) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('주변을 살펴볼 수 있다');
      }
    } else if (this.room === 'practice') {
      const nearGuide = Phaser.Math.Distance.Between(this.player.x, this.player.y, 490, 260) < 78;
      if (nearGuide) {
        this.prompt.setText('Z / Enter - 전투 연습 안내 읽기');
        if (this.confirmPressed()) {
          this.openMessage('전투 연습 안내', [
            '전투에서는 FIGHT, ACT, ITEM, MERCY 중 행동을 고른다.',
            '상대 차례에는 상자 안을 움직여 공격을 피한다.',
          ]);
        }
      } else if (this.player.x >= 872 && this.atSideDoor()) {
        this.changeRoom('rest', { x: 130, y: 350 });
      } else if (this.player.x <= 88 && this.atSideDoor()) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('Z / Enter - 주변 살펴보기');
      }
    } else if (this.room === 'rest') {
      const atSave = Phaser.Math.Distance.Between(this.player.x, this.player.y, 360, 278) < 62;
      const atNotice = Phaser.Math.Distance.Between(this.player.x, this.player.y, 680, 278) < 62;
      if (atSave) {
        this.prompt.setText('Z / Enter - 기록 단말기');
        if (this.confirmPressed()) {
          this.state.checkpoint = {
            sceneId: 'rest',
            x: this.player.x,
            y: this.player.y,
          };
          this.state.flags.welfareCheckpoint = true;
          this.state.sceneId = 'rest';
          this.state.spawnPosition = this.state.checkpoint;
          const saved = saveGameState(this.state);
          this.openMessage('기록 단말기', saved
            ? ['화면에 짧은 문장이 떠오른다.', '진행 상황을 기록했다.']
            : ['진행 상황을 저장하지 못했다.', '저장 공간을 확인한 뒤 다시 시도하자.']);
        }
      } else if (atNotice) {
        this.prompt.setText('Z / Enter - 보관실 안내 읽기');
        if (this.confirmPressed()) {
          this.openMessage('보관실 안내', ['보관실은 휴게실 위쪽 문으로 이어진다.']);
        }
      } else if (this.player.y <= 172 && this.player.x >= 420 && this.player.x <= 540) {
        this.changeRoom('supply', { x: 480, y: 380 });
      } else if (this.player.x >= 872 && this.atSideDoor()) {
        this.changeRoom('hallway', { x: 130, y: 350 });
      } else if (this.player.x <= 88 && this.atSideDoor()) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('Z / Enter - 주변 살펴보기');
      }
    } else if (this.room === 'supply') {
      const atCandy = Phaser.Math.Distance.Between(this.player.x, this.player.y, 480, 260) < 68;
      const atNotice = Phaser.Math.Distance.Between(this.player.x, this.player.y, 280, 260) < 90;
      const atTerminal = Phaser.Math.Distance.Between(this.player.x, this.player.y, 680, 260) < 68;
      if (atCandy && !this.state.flags.candyClaimed) {
        this.prompt.setText('Z / Enter - 사탕 하나 챙기기');
        if (this.confirmPressed()) {
          this.state.flags.candyClaimed = true;
          this.state.flags.candy = true;
          saveGameState(this.state);
          this.openMessage('간식 바구니', ['색이 바랜 사탕 하나를 챙겼다. 전투 중 ITEM에서 쓸 수 있다.']);
        }
      } else if (atCandy) {
        this.prompt.setText('바구니는 비어 있다');
      } else if (atNotice) {
        this.prompt.setText('Z / Enter - 복도 안내도를 살펴본다');
        if (this.confirmPressed()) {
          this.openMessage('복도 안내도', [
            '교육복지반은 여러 복도와 교실을 이어 붙인 오래된 구역이다.',
            '표시를 따라가면 처음 온 학생도 출구를 찾을 수 있다.',
          ]);
        }
      } else if (atTerminal) {
        this.prompt.setText('Z / Enter - 낡은 기록기 살펴보기');
        if (this.confirmPressed()) {
          this.openMessage('낡은 기록기', ['화면은 켜지지 않는다.']);
        }
      } else if (this.player.y >= 408 && this.player.x >= 420 && this.player.x <= 540) {
        this.returnToPreviousRoom();
      } else {
        this.prompt.setText('Z / Enter - 주변 살펴보기');
      }
    } else if (this.room === 'hallway') {
      if (this.player.x <= 88) {
        this.returnToPreviousRoom();
      } else if (!this.state.flags.rankedIntroduced) {
        this.prompt.setText('도미토리엘에게 전교 2등을 소개받자');
      } else if (!this.state.flags.rankedFirstEncounter) {
        this.prompt.setText('책을 든 학생에게 다가가 인사해 보자');
      } else if (this.player.x >= 872 && this.atSideDoor()) {
        this.changeRoom('nerd', { x: 130, y: 350 });
      } else {
        this.prompt.setText('주변을 살펴볼 수 있다');
      }
    } else if (this.room === 'nerd') {
      if (this.state.flags.nerdFirstEncounter) {
        if (this.player.x <= 88 && this.atSideDoor()) this.returnToPreviousRoom();
        else this.prompt.setText('주변을 살펴볼 수 있다');
      }
    } else if (this.room === 'rescue' && this.player.x >= 872 && this.atSideDoor()) {
      this.changeRoom('welfare', { x: 130, y: 350 });
    } else if (this.room === 'rescue') {
      this.prompt.setText('Z / Enter - 도미토리엘과 대화');
    }
  }

  private triggerNerdAmbush(): void {
    this.nerdAmbushPending = true;
    this.drawNpc('nerd', 560, 270, 0x60a5fa, '너드스타블룩');
    const actor = this.npcActors.get('nerd');
    actor?.setAlpha(0).setScale(0.35);
    if (actor) {
      this.tweens.add({
        targets: actor,
        alpha: 1,
        scale: 1,
        duration: 260,
        ease: 'Back.Out',
      });
    }
    this.prompt.setText('');
    this.time.delayedCall(650, () => this.startEncounter('nerd_first'));
  }

  private move(dx: number, dy: number): boolean {
    const previousX = this.player.x;
    const previousY = this.player.y;
    const nextX = Phaser.Math.Clamp(this.player.x + dx, 86, 874);
    const nextY = Phaser.Math.Clamp(this.player.y + dy, 150, 418);
    const horizontalExit = nextX < 100 || nextX > 860;
    const verticalExit = nextY < 166 || nextY > 402;
    const direction = nextX < 100 ? 'west' : nextX > 860 ? 'east'
      : nextY < 166 ? 'north' : nextY > 402 ? 'south' : undefined;
    const doorwayAligned = direction === 'west' || direction === 'east'
      ? nextY >= 224 && nextY <= 360
      : nextX >= 420 && nextX <= 540;
    const allowed = direction ? this.canUseExit(direction) && doorwayAligned : true;
    let candidateX = horizontalExit && !allowed ? Phaser.Math.Clamp(nextX, 100, 860) : nextX;
    let candidateY = verticalExit && !allowed ? Phaser.Math.Clamp(nextY, 166, 402) : nextY;
    if (this.intersectsSolid(candidateX, candidateY)) {
      if (!this.intersectsSolid(candidateX, previousY)) candidateY = previousY;
      else if (!this.intersectsSolid(previousX, candidateY)) candidateX = previousX;
      else {
        candidateX = previousX;
        candidateY = previousY;
      }
    }
    if (candidateX === previousX && candidateY === previousY) return false;
    this.player.x = candidateX;
    this.player.y = candidateY;
    if (dx !== 0) this.player.setData('facing', dx < 0 ? -1 : 1);
    gameAudio.play('step');
    this.walkedSinceEncounter += Phaser.Math.Distance.Between(
      previousX, previousY, this.player.x, this.player.y,
    );
    return true;
  }

  private animatePlayer(time: number, walking: boolean): void {
    if (!this.player?.active) return;
    const sprite = this.player.getData('sprite') as Phaser.GameObjects.Image | undefined;
    const shadow = this.player.getData('shadow') as Phaser.GameObjects.Ellipse | undefined;
    if (!sprite) return;
    const phase = time / (walking ? 68 : 420);
    const bounce = walking ? Math.abs(Math.sin(phase)) : Math.sin(phase);
    sprite.setPosition(this.player.x, this.player.y - (walking ? bounce * 3.2 : bounce));
    sprite.setFlipX(this.player.getData('facing') < 0);
    sprite.setAngle(walking ? Math.sin(phase) * 2.5 : Math.sin(phase) * 0.5);
    sprite.setDisplaySize(38 * (1 + bounce * 0.018), 56 * (1 - bounce * 0.025));
    shadow?.setPosition(this.player.x, this.player.y + 23)
      .setScale(1 - bounce * 0.12)
      .setAlpha(0.62 - bounce * 0.08);
  }

  private atSideDoor(): boolean {
    return this.player.y >= 224 && this.player.y <= 360;
  }

  private intersectsSolid(x: number, y: number): boolean {
    const bounds = new Phaser.Geom.Rectangle(x - 11, y - 11, 22, 22);
    return this.solidZones.some((zone) =>
      Phaser.Geom.Intersects.RectangleToRectangle(bounds, zone));
  }

  private canUseExit(direction: 'west' | 'east' | 'north' | 'south'): boolean {
    if (direction === 'west') {
      if (this.room === 'nerd') return this.state.flags.nerdFirstEncounter;
      return ['welfare', 'switch_hall', 'practice', 'rest', 'hallway'].includes(this.room);
    }
    if (direction === 'east') {
      if (this.room === 'switch_hall') return Boolean(this.state.flags.switchHallSolved);
      if (this.room === 'hallway') return Boolean(this.state.flags.rankedFirstEncounter);
      return ['rescue', 'welfare', 'practice', 'rest'].includes(this.room);
    }
    if (direction === 'north') {
      return this.room === 'bully_room'
        ? Boolean(this.state.flags.bullyTutorial)
        : this.room === 'gate' && Boolean(this.state.flags.bullyTutorial) ||
          this.room === 'rest';
    }
    return this.room === 'gate'
      ? Boolean(this.state.flags.bullyTutorial)
      : this.room === 'supply';
  }

  private checkRandomEncounter(): boolean {
    const encounterAllowed =
      this.state.flags.proggithubTutorial && this.room === 'switch_hall';
    if (!encounterAllowed || this.walkedSinceEncounter < this.encounterStepTarget) return false;
    this.walkedSinceEncounter = 0;
    this.encounterStepTarget = Phaser.Math.Between(14, 24) * 18;
    if (Math.random() < 0.42) {
      this.startEncounter('proggithub_random');
      return true;
    }
    return false;
  }

  private confirmPressed(): boolean {
    const pressed = Phaser.Input.Keyboard.JustDown(this.confirmKey) ||
      Phaser.Input.Keyboard.JustDown(this.enterKey);
    if (pressed) gameAudio.play('confirm');
    return pressed;
  }

  private nearbyNpc(): NpcId | undefined {
    for (const [id, actor] of this.npcActors) {
      if (Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        actor.x,
        actor.y,
      ) < 82) return id;
    }
    return undefined;
  }

  private npcName(id: NpcId): string {
    if (id === 'bully') return '불리';
    if (id === 'dormitoriel') return '도미토리엘';
    if (id === 'proggithub') return '프로깃허브';
    if (id === 'ranked') return '전교 2등';
    return '너드스타블룩';
  }

  private openDialogue(npc: NpcId): void {
    if (npc === 'nerd' && this.state.flags.nerdFirstEncounter) return;
    const dialogueId = npc === 'dormitoriel' && this.room === 'welfare'
      ? 'dormitorielGuide'
      : npc === 'dormitoriel' && this.room === 'hallway'
        ? this.state.flags.rankedIntroduced
          ? 'rankedIntroductionAgain'
          : 'rankedIntroduction'
        : npc;
    this.openDialogueBlock(dialogueId, openingDialogue[dialogueId]);
  }

  private openMessage(speaker: string, lines: string[]): void {
    this.openDialogueBlock('object', { speaker, lines });
  }

  private openDialogueBlock(dialogueId: string, block: DialogueBlock): void {
    this.activeDialogueId = dialogueId;
    this.activeBlock = block;
    this.lineIndex = 0;
    this.choiceMode = false;
    this.selectedChoice = 0;
    this.dialogueOpen = true;
    this.dialoguePanel = this.add.rectangle(480, 405, 780, 155, 0x0b1020, 0.98)
      .setStrokeStyle(4, 0xcbb88a);
    this.dialoguePortrait = this.add.image(145, 405, 'player').setDisplaySize(48, 72);
    this.dialogueSpeaker = this.add.text(198, 350, '', {
      color: '#fde68a',
      fontFamily: 'monospace',
      fontSize: '17px',
    });
    this.dialogueText = this.add.text(198, 382, '', {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '17px',
      wordWrap: { width: 638 },
      lineSpacing: 7,
    });
    this.dialogueContinue = this.add.text(850, 450, '▼ Z / Enter', {
      color: '#e5c777',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(1, 0);
    this.renderDialogue();
  }

  private updateDialogue(): void {
    if (!this.activeBlock) return;
    if (this.choiceMode) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.up!) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.left!)) {
        gameAudio.play('select');
        this.selectedChoice =
          (this.selectedChoice - 1 + this.activeBlock.choices!.length) %
          this.activeBlock.choices!.length;
        this.renderChoices();
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.down!) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.right!)) {
        gameAudio.play('select');
        this.selectedChoice =
          (this.selectedChoice + 1) % this.activeBlock.choices!.length;
        this.renderChoices();
      }
      if (this.confirmPressed()) this.handleChoice(
        this.activeBlock.choices![this.selectedChoice].next,
      );
      if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
        this.choiceMode = false;
        this.renderDialogue();
        this.dialogueContinue?.setText('▼ Z / Enter');
      }
      return;
    }

    if (this.confirmPressed()) {
      if (this.lineIndex + 1 < this.activeBlock.lines.length) {
        this.lineIndex += 1;
        this.renderDialogue();
      } else if (this.activeBlock.choices) {
        this.choiceMode = true;
        this.renderChoices();
      } else {
        const completedDialogueId = this.activeDialogueId;
        this.closeDialogue();
        if (completedDialogueId === 'dormitorielFollowup' && this.room === 'rescue') {
          this.state.flags.welfareGuideSeen = true;
          this.state.flags.dormitorielMet = true;
          saveGameState(this.state);
          this.changeRoom('welfare');
          return;
        }
        if (completedDialogueId === 'dormitorielGuide') {
          this.state.flags.welfareGuideSeen = true;
          saveGameState(this.state);
        }
        if (completedDialogueId === 'dormitoriel' && this.room === 'rescue') {
          const firstMeeting = !this.state.flags.welfareGuideSeen;
          this.state.flags.welfareGuideSeen = true;
          this.state.flags.dormitorielMet = true;
          saveGameState(this.state);
          if (firstMeeting) {
            this.changeRoom('welfare');
            return;
          }
        }
        if (completedDialogueId === 'rankedIntroduction') {
          this.state.flags.rankedIntroduced = true;
          saveGameState(this.state);
        }
        if (completedDialogueId === 'proggithub') {
          this.startEncounter('proggithub_tutorial');
          return;
        }
        if (completedDialogueId === 'ranked') {
          this.startEncounter('ranked_first');
          return;
        }
        if (this.room === 'flower') this.startEncounter('bully_tutorial');
        if (this.room === 'bully_room') this.startEncounter('bully_tutorial');
      }
    }
  }

  private handleChoice(nextId: string): void {
    const responses: Record<string, string> = {
      dormitoriel_accept: '도미토리엘은 안도한 듯 고개를 끄덕이고, 천천히 걸음을 옮긴다.',
      dormitoriel_ask_bully: '도미토리엘은 잠시 꽃밭을 돌아본다. “안전한 곳에 가서 차근차근 이야기하자꾸나.”',
    };
    const response = responses[nextId];
    if (!response) {
      console.error(`UNDERFAIL: 알 수 없는 대화 선택지입니다: ${nextId}`);
      return;
    }
    this.closeDialogue();
    this.openDialogueBlock('dormitorielFollowup', {
      speaker: '도미토리엘',
      lines: [response],
    });
  }

  private renderDialogue(): void {
    if (!this.activeBlock || !this.dialogueText || !this.dialogueSpeaker) return;
    this.dialogueSpeaker.setText(this.activeBlock.speaker);
    this.dialogueText.setText(this.activeBlock.lines[this.lineIndex]);
    const portraits: Record<string, string> = {
      '불리': 'bully',
      '도미토리엘': 'dormitoriel',
      '프로깃허브': 'proggithub',
      '전교 2등': 'ranked',
      '너드스타블룩': 'nerd',
    };
    const portrait = portraits[this.activeBlock.speaker] ?? 'player';
    this.dialoguePortrait?.setTexture(portrait).setDisplaySize(48, 72);
    this.prompt?.setText('');
    this.clearChoices();
  }

  private renderChoices(): void {
    if (!this.activeBlock?.choices) return;
    this.clearChoices();
    this.dialogueContinue?.setText('↑ ↓  Z / Enter');
    this.activeBlock.choices.forEach((choice, index) => {
      const marker = index === this.selectedChoice ? '▶ ' : '  ';
      this.choiceTexts.push(this.add.text(150, 416 + index * 27,
        `${marker}${choice.label}`, {
          color: index === this.selectedChoice ? '#fbbf24' : '#f8fafc',
          backgroundColor: '#101827',
          padding: { x: 8, y: 4 },
          fontFamily: 'monospace',
          fontSize: '16px',
        }));
    });
  }

  private clearChoices(): void {
    this.choiceTexts.forEach((text) => text.destroy());
    this.choiceTexts = [];
  }

  private closeDialogue(): void {
    this.dialoguePanel?.destroy();
    this.dialogueSpeaker?.destroy();
    this.dialogueText?.destroy();
    this.dialoguePortrait?.destroy();
    this.dialogueContinue?.destroy();
    this.clearChoices();
    this.dialoguePanel = undefined;
    this.dialogueSpeaker = undefined;
    this.dialogueText = undefined;
    this.dialoguePortrait = undefined;
    this.dialogueContinue = undefined;
    this.activeBlock = undefined;
    this.activeDialogueId = undefined;
    this.dialogueOpen = false;
  }

  private changeRoom(room: RoomId, spawn?: { x: number; y: number }): void {
    if (this.transitioning) return;
    const defaultSpawn: Partial<Record<RoomId, { x: number; y: number }>> = {
      welfare: { x: 130, y: 350 },
      switch_hall: { x: 130, y: 350 },
      practice: { x: 130, y: 350 },
      rest: { x: 130, y: 350 },
      supply: { x: 480, y: 380 },
      hallway: { x: 130, y: 350 },
      nerd: { x: 130, y: 350 },
    };
    if (this.player && this.room !== 'title' && this.room !== 'prologue' &&
      room !== 'title' && room !== 'prologue') {
      this.state.previousPosition = {
        sceneId: this.room,
        x: Phaser.Math.Clamp(this.player.x, 120, 840),
        y: Phaser.Math.Clamp(this.player.y, 180, 390),
      };
    }
    this.state.sceneId = room;
    const position = spawn ?? defaultSpawn[room];
    if (position) this.state.spawnPosition = { sceneId: room, ...position };
    saveGameState(this.state);
    this.walkedSinceEncounter = 0;
    this.encounterStepTarget = Phaser.Math.Between(10, 20) * 18;
    this.registry.set('completedEncounter', undefined);
    this.transitioning = true;
    gameAudio.play('interact');
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart();
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }

  private returnToPreviousRoom(): void {
    if (this.transitioning) return;
    const fallback: Partial<Record<RoomId, WorldPosition>> = {
      welfare: { sceneId: 'rescue', x: 820, y: 350 },
      switch_hall: { sceneId: 'welfare', x: 840, y: 350 },
      practice: { sceneId: 'switch_hall', x: 840, y: 350 },
      rest: { sceneId: 'practice', x: 840, y: 350 },
      supply: { sceneId: 'rest', x: 480, y: 180 },
      hallway: { sceneId: 'rest', x: 840, y: 350 },
      nerd: { sceneId: 'hallway', x: 840, y: 350 },
      gate: { sceneId: 'bully_room', x: 480, y: 180 },
    };
    const previous = this.state.previousPosition ?? fallback[this.room];
    if (!previous || !this.validRoom(previous.sceneId as RoomId)) return;
    this.state.previousPosition = {
      sceneId: this.room,
      x: this.player.x,
      y: this.player.y,
    };
    this.state.sceneId = previous.sceneId;
    this.state.spawnPosition = {
      sceneId: previous.sceneId,
      x: Phaser.Math.Clamp(previous.x, 120, 840),
      y: Phaser.Math.Clamp(previous.y, 180, 390),
    };
    saveGameState(this.state);
    this.walkedSinceEncounter = 0;
    this.transitioning = true;
    gameAudio.play('interact');
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart();
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }

  private startEncounter(id: EncounterId): void {
    if (this.transitioning) return;
    this.state.encounterReturn = {
      sceneId: this.room,
      x: this.player.x,
      y: this.player.y,
    };
    this.state.spawnPosition = this.state.encounterReturn;
    saveGameState(this.state);
    this.registry.set('encounterId', id);
    this.transitioning = true;
    gameAudio.play('interact');
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('BattleScene');
    });
    this.cameras.main.fadeOut(220, 0, 0, 0);
  }

  private openStatus(): void {
    this.statusOpen = true;
    const panel = this.add.rectangle(480, 300, 440, 220, 0x090d16, 0.98)
      .setStrokeStyle(3, 0xf8fafc);
    const title = this.add.text(480, 230, '상태', {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '24px',
    }).setOrigin(0.5);
    const progress = this.state.flags.nerdFirstEncounter
      ? '복도 조우 해결'
      : this.state.flags.rankedFirstEncounter
        ? '기초학력동 탐색'
        : this.state.flags.proggithubTutorial
          ? '휴게실 방향 탐색'
          : this.state.flags.bullyTutorial
            ? '교육복지반 탐색'
            : '오프닝 진행 중';
    const checkpoint = this.state.checkpoint ? '기록 있음' : '기록 없음';
    const content = this.add.text(260, 280,
      `이름  ${this.state.playerName || 'PLAYER'}\n진행  ${progress}\n소지품  ${this.state.flags.candy ? '사탕 1개' : '없음'}\n기록  ${checkpoint} · 위험 ${this.state.recordRisk}`, {
        color: '#cbd5e1',
        fontFamily: 'monospace',
        fontSize: '16px',
        lineSpacing: 8,
      });
    const resetButton = this.add.rectangle(480, 390, 180, 34, 0x7f1d1d)
      .setStrokeStyle(2, 0xfca5a5)
      .setInteractive({ useHandCursor: true });
    const resetLabel = this.add.text(480, 390, '처음부터 초기화', {
      color: '#fff1f2',
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    resetButton.on('pointerdown', () => this.resetGame());
    resetLabel.on('pointerdown', () => this.resetGame());
    this.statusPanel = this.add.container(0, 0, [
      panel,
      title,
      content,
      resetButton,
      resetLabel,
    ]);
  }

  private closeStatus(): void {
    this.statusPanel?.destroy();
    this.statusPanel = undefined;
    this.statusOpen = false;
  }

  private resetGame(): void {
    if (this.transitioning) return;
    this.state = createInitialState();
    saveGameState(this.state);
    this.registry.set('completedEncounter', undefined);
    this.registry.set('encounterId', undefined);
    this.transitioning = true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart();
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }
}
