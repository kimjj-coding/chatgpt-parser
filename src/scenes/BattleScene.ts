import Phaser from 'phaser';
import { gameAudio } from '../audio/gameAudio';
import { applyFirstRankMercy } from '../state/campaignProgress';
import { loadGameState, saveGameState } from '../state/gameState';

type EncounterId =
  | 'bully_tutorial'
  | 'proggithub_tutorial'
  | 'proggithub_random'
  | 'ranked_first'
  | 'nerd_first'
  | 'dormitoriel_boss'
  | 'paprika_boss'
  | 'ranked_first_boss'
  | 'waterway_student'
  | 'chamber_boss';
type BattlePhase = 'bully_intro' | 'menu' | 'act' | 'item' | 'fight' | 'pattern' | 'result';

export class BattleScene extends Phaser.Scene {
  private encounter: EncounterId = 'bully_tutorial';
  private phase: BattlePhase = 'bully_intro';
  private selectedMenu = 0;
  private selectedAct = 0;
  private resolve = 0;
  private positiveActs = 0;
  private aggression = 0;
  private hp = 20;
  private enemyHp = 100;
  private attacksUsed = 0;
  private mercyReady = false;
  private fightTarget!: Phaser.GameObjects.Rectangle;
  private fightMarker!: Phaser.GameObjects.Rectangle;
  private fightDirection = 1;
  private heart!: Phaser.GameObjects.Text;
  private enemy!: Phaser.GameObjects.Rectangle;
  private enemySprite?: Phaser.GameObjects.Image;
  private statusText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private menuPanel?: Phaser.GameObjects.Rectangle;
  private actTexts: Phaser.GameObjects.Text[] = [];
  private bullets: Phaser.GameObjects.Image[] = [];
  private itemIcon?: Phaser.GameObjects.Image;
  private patternHelp?: Phaser.GameObjects.Text;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private confirmKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private cancelKey!: Phaser.Input.Keyboard.Key;
  private invulnerableUntil = 0;
  private patternTimer?: Phaser.Time.TimerEvent;
  private encounterTitle!: Phaser.GameObjects.Text;
  private selectedItem = 0;
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private actResult = '';
  private rankedBossPhase = 0;
  private fanclubActions = 0;

  constructor() {
    super('BattleScene');
  }

  private finishProggithub(forced = false): void {
    this.phase = 'result';
    this.clearMenu();
    this.clearBullets();
    this.messageText.setText(forced
      ? '프로깃허브는 더 버티지 못하고 비켜선다. 연습은 여기서 끝났다.'
      : '프로깃허브는 고개를 끄덕이고 연습실 문을 열어준다.');
    const state = loadGameState();
    state.flags.proggithubTutorial = true;
    state.sceneId = 'practice';
    if (forced) state.routeHint = 'violent';
    if (state.encounterReturn) state.spawnPosition = state.encounterReturn;
    saveGameState(state);
    this.registry.set('completedEncounter', 'proggithub_tutorial');
    this.time.delayedCall(1500, () => this.scene.start('SchoolScene'));
  }

  preload(): void {
    this.load.svg('battle-bully', '/assets/bully.svg');
    this.load.svg('battle-ranked', '/assets/ranked.svg');
    this.load.svg('battle-nerd', '/assets/nerd.svg');
    this.load.svg('battle-proggithub', '/assets/proggithub.svg');
    this.load.image('battle-dormitoriel', '/assets/dormitoriel.png');
    this.load.svg('battle-paprika', '/assets/paprika.svg');
    this.load.svg('battle-ranked-first', '/assets/ranked-first.svg');
    this.load.svg('battle-waterway-student', '/assets/waterway-student.svg');
    this.load.svg('battle-chamber', '/assets/chamber-teacher.svg');
    this.load.svg('projectile-cigarette', '/assets/projectile-cigarette.svg');
    this.load.svg('projectile-bottle', '/assets/projectile-bottle.svg');
    this.load.svg('projectile-paper', '/assets/projectile-paper.svg');
    this.load.svg('projectile-comic', '/assets/projectile-comic.svg');
    this.load.svg('projectile-utensil', '/assets/projectile-utensil.svg');
    this.load.svg('projectile-sigil', '/assets/projectile-sigil.svg');
    this.load.svg('projectile-stationery', '/assets/projectile-stationery.svg');
    this.load.svg('candy-item', '/assets/candy.svg');
  }

  create(): void {
    this.cameras.main.fadeIn(180, 0, 0, 0);
    gameAudio.setTrack('battle');
    this.encounter = (this.registry.get('encounterId') as EncounterId) || 'bully_tutorial';
    this.phase = this.encounter === 'bully_tutorial' ? 'bully_intro' : 'menu';
    this.selectedMenu = 0;
    this.selectedAct = 0;
    this.resolve = 0;
    this.positiveActs = 0;
    this.aggression = 0;
    this.mercyReady = false;
    this.hp = loadGameState().hp;
    this.enemyHp = 100;
    this.attacksUsed = 0;
    this.menuTexts = [];
    this.actTexts = [];
    this.itemTexts = [];
    this.bullets = [];
    this.rankedBossPhase = 0;
    this.fanclubActions = 0;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.cancelKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.X);

    this.cameras.main.setBackgroundColor('#090b12');
    this.add.rectangle(480, 270, 960, 540, 0x090b12);
    this.add.rectangle(480, 82, 960, 2, 0x303b4d);
    this.encounterTitle = this.add.text(120, 30, this.encounterName(), {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '18px',
    });
    this.add.text(320, 30, loadGameState().playerName || 'PLAYER', {
      color: '#fbbf24',
      fontFamily: 'monospace',
      fontSize: '18px',
    });
    const battleSprites: Record<EncounterId, string> = {
      bully_tutorial: 'battle-bully',
      proggithub_tutorial: 'battle-proggithub',
      proggithub_random: 'battle-proggithub',
      ranked_first: 'battle-ranked',
      nerd_first: 'battle-nerd',
      dormitoriel_boss: 'battle-dormitoriel',
      paprika_boss: 'battle-paprika',
      ranked_first_boss: 'battle-ranked-first',
      waterway_student: 'battle-waterway-student',
      chamber_boss: 'battle-chamber',
    };
    const battleSprite = battleSprites[this.encounter];
    this.enemy = this.add.rectangle(480, 136, 78, 78, 0x090b12, 0);
    this.enemySprite = this.add.image(480, 148, battleSprite).setDisplaySize(100, 134);
    this.tweens.add({
      targets: this.enemySprite,
      y: { from: 145, to: 151 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    this.add.text(480, 230, this.encounterEnemyName(), {
      color: '#f8fafc',
      backgroundColor: '#111827',
      padding: { x: 8, y: 4 },
      fontFamily: 'monospace',
      fontSize: '15px',
    }).setOrigin(0.5);
    if (this.isCampaignEncounter()) {
      this.add.text(920, 30, '제안 시안', {
        color: '#151923',
        backgroundColor: '#f1c97b',
        padding: { x: 8, y: 5 },
        fontFamily: 'monospace',
        fontSize: '13px',
      }).setOrigin(1, 0);
    }

    this.add.rectangle(480, 370, 760, 216, 0x111827)
      .setStrokeStyle(3, 0xf8fafc);
    this.heart = this.add.text(480, 370, '♥', {
      color: '#f87171',
      fontFamily: 'monospace',
      fontSize: '26px',
    }).setOrigin(0.5);
    this.statusText = this.add.text(120, 270, '', {
      color: '#cbd5e1',
      fontFamily: 'monospace',
      fontSize: '14px',
    });
    this.messageText = this.add.text(120, 302, '', {
      color: '#f8fafc',
      fontFamily: 'monospace',
      fontSize: '16px',
      wordWrap: { width: 720 },
    });
    this.updateStatus();
    if (this.encounter === 'bully_tutorial') {
      this.messageText.setText('불리는 웃으며 손을 내민다. 손끝에서 연기가 피어오른다.');
      this.time.delayedCall(1800, () => this.beginBullyIntroPattern());
    } else if (this.encounter === 'ranked_first') {
      this.messageText.setText('전교 2등이 책을 꼭 끌어안고 뒤로 물러선다.');
      this.renderMenu();
    } else if (this.encounter === 'proggithub_tutorial') {
      this.messageText.setText('차례가 바뀌면 상자 안을 움직여 피한다. 순서대로 해 보자.');
      this.renderMenu();
    } else if (this.encounter === 'proggithub_random') {
      this.messageText.setText('프로깃허브가 복도에서 급히 지나가려 한다.');
      this.renderMenu();
    } else if (this.encounter === 'dormitoriel_boss') {
      this.messageText.setText('도미토리엘은 출구 앞을 지킨다. 공격 없이 자신의 길을 가겠다는 뜻을 전할 수 있다.');
      this.renderMenu();
    } else if (this.encounter === 'paprika_boss') {
      this.messageText.setText('파프리카는 준비가 끝났는지 확인하려 한다. 실습의 목적을 이야기해 보자.');
      this.renderMenu();
    } else if (this.encounter === 'ranked_first_boss') {
      this.messageText.setText('전교 1등은 쌍둥이와 나눈 상호작용을 공부 방해로 오해한다.');
      this.renderMenu();
    } else if (this.encounter === 'waterway_student') {
      this.messageText.setText('수로에서 만난 학생이 물길을 살피다 주인공을 보고 멈춘다.');
      this.renderMenu();
    } else if (this.encounter === 'chamber_boss') {
      this.messageText.setText('체임버쌤이 통로를 막는다. 정식 대치가 시작됐다.');
      this.renderMenu();
    } else {
      this.messageText.setText('너드스타블룩이 복도를 막는다.');
      this.renderMenu();
    }
  }

  private encounterName(): string {
    if (this.encounter === 'dormitoriel_boss') return '교육복지실 출구';
    if (this.encounter === 'paprika_boss') return '가정실 실습';
    if (this.encounter === 'ranked_first_boss') return '폐자재 보관 구역';
    if (this.encounter === 'waterway_student') return '물이 흐르는 구관';
    if (this.encounter === 'chamber_boss') return '구관 대면';
    if (this.encounter === 'bully_tutorial') return '첫 만남';
    if (this.encounter === 'ranked_first') return '기초학력동';
    if (this.encounter === 'nerd_first') return '복도에서 만난 학생';
    return '교육복지반 모의 전투';
  }

  private encounterEnemyName(): string {
    if (this.encounter === 'dormitoriel_boss') return '도미토리엘';
    if (this.encounter === 'paprika_boss') return '파프리카';
    if (this.encounter === 'ranked_first_boss') return '전교 1등';
    if (this.encounter === 'waterway_student') return '수로 학생';
    if (this.encounter === 'chamber_boss') return '체임버쌤';
    if (this.encounter === 'bully_tutorial') return '불리';
    if (this.encounter === 'ranked_first') return '전교 2등';
    if (this.encounter === 'nerd_first') return '너드스타블룩';
    return '프로깃허브';
  }

  private isCampaignEncounter(): boolean {
    return this.encounter === 'dormitoriel_boss' ||
      this.encounter === 'paprika_boss' ||
      this.encounter === 'ranked_first_boss' ||
      this.encounter === 'waterway_student' ||
      this.encounter === 'chamber_boss';
  }

  update(time: number, delta: number): void {
    if (this.phase === 'bully_intro') return;
    if (this.phase === 'menu') this.updateMenu();
    if (this.phase === 'act') this.updateAct();
    if (this.phase === 'item') this.updateItems();
    if (this.phase === 'fight') {
      this.updateFight(delta);
      return;
    }
    if (this.phase !== 'pattern') return;

    this.heart.setScale(1 + Math.sin(time * 0.008) * 0.07);
    const frameScale = delta / 16.667;
    if (this.cursors.left.isDown) this.heart.x -= 3.1 * frameScale;
    if (this.cursors.right.isDown) this.heart.x += 3.1 * frameScale;
    if (this.cursors.up.isDown) this.heart.y -= 3.1 * frameScale;
    if (this.cursors.down.isDown) this.heart.y += 3.1 * frameScale;
    this.heart.x = Phaser.Math.Clamp(this.heart.x, 118, 842);
    this.heart.y = Phaser.Math.Clamp(this.heart.y, 282, 478);

    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      const frameScale = delta / 16.667;
      bullet.x += (bullet.getData('vx') as number) * frameScale;
      bullet.y += (bullet.getData('vy') as number) * frameScale;
      bullet.angle += (bullet.getData('spin') as number) * frameScale;

      if (bullet.x < 94 || bullet.x > 866 || bullet.y < 260 || bullet.y > 500) {
        bullet.destroy();
      } else if (time > this.invulnerableUntil &&
        Phaser.Math.Distance.Between(this.heart.x, this.heart.y, bullet.x, bullet.y) < 23) {
        this.hp = Math.max(0, this.hp - 5);
        const state = loadGameState();
        state.hp = this.hp;
        saveGameState(state);
        this.invulnerableUntil = time + 650;
        this.updateStatus();
        gameAudio.play('damage');
        this.cameras.main.shake(120, 0.006);
        this.tweens.add({
          targets: this.heart,
          alpha: { from: 0.25, to: 1 },
          duration: 65,
          repeat: 3,
          yoyo: true,
          onComplete: () => this.heart.setAlpha(1),
        });
        this.tweens.add({
          targets: this.enemySprite,
          x: { from: 480, to: 488 },
          duration: 55,
          repeat: 3,
          yoyo: true,
          ease: 'Linear',
        });
        if (this.hp === 0) this.handleDefeat();
      }
    }
  }

  private updateStatus(): void {
    if (this.encounter === 'nerd_first') {
      this.statusText.setText(
        `HP ${this.hp}/20     호응 ${Math.min(this.positiveActs, 2)}/2     긴장 ${this.aggression}/3`,
      );
    } else if (this.encounter === 'ranked_first_boss') {
      this.statusText.setText(
        `HP ${this.hp}/20     대립 단계 ${this.rankedBossPhase + 1}/6`,
      );
    } else {
      this.statusText.setText(`HP ${this.hp}/20`);
    }
  }

  private confirmPressed(): boolean {
    const pressed = Phaser.Input.Keyboard.JustDown(this.confirmKey) ||
      Phaser.Input.Keyboard.JustDown(this.enterKey);
    if (pressed) gameAudio.play('confirm');
    return pressed;
  }

  private renderMenu(): void {
    this.phase = 'menu';
    this.clearMenu();
    this.menuPanel = this.add.rectangle(480, 432, 770, 54, 0x18202d)
      .setStrokeStyle(2, 0x9b8a6c);
    const labels = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];
    labels.forEach((label, index) => {
      const marker = index === this.selectedMenu ? '▶ ' : '  ';
      this.menuTexts.push(this.add.text(
        112 + index * 186,
        432,
        `${marker}${label}`,
        {
          color: index === this.selectedMenu ? '#fbbf24' : '#f8fafc',
          backgroundColor: '#101827',
          padding: { x: 8, y: 6 },
          fontFamily: 'monospace',
          fontSize: '16px',
        },
      ));
    });
    this.menuTexts.push(this.add.text(480, 468, '← → 선택     Z / Enter 결정     X 돌아가기', {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5));
  }

  private clearMenu(): void {
    this.menuTexts.forEach((text) => text.destroy());
    this.menuTexts = [];
    this.menuPanel?.destroy();
    this.menuPanel = undefined;
  }

  private beginFight(): void {
    this.phase = 'fight';
    gameAudio.play('attack');
    this.clearMenu();
    this.messageText.setText('조준 마커의 위치를 선택해 공격한다.');
    this.fightTarget = this.add.rectangle(480, 370, 500, 24, 0x1f2937)
      .setStrokeStyle(3, 0xf8fafc);
    this.fightMarker = this.add.rectangle(230, 370, 12, 38, 0xef4444)
      .setStrokeStyle(2, 0xfecaca);
    this.fightDirection = 1;
  }

  private updateFight(delta: number): void {
    this.fightMarker.x += this.fightDirection * 5 * (delta / 16.667);
    if (this.fightMarker.x >= 730) {
      this.fightMarker.x = 730;
      this.fightDirection = -1;
    } else if (this.fightMarker.x <= 230) {
      this.fightMarker.x = 230;
      this.fightDirection = 1;
    }
    this.confirmFight();
  }

  private advanceCampaignAttack(): void {
      if (this.encounter === 'ranked_first_boss') {
        if (this.rankedBossPhase === 0) {
          this.rankedBossPhase = 1;
          this.messageText.setText('공격은 통하지 않았다. 전교 1등은 팬클럽을 불러 주인공을 몰아붙인다.');
        } else if (this.rankedBossPhase === 1) {
          this.messageText.setText('유도된 공격이 되돌아가며 팬클럽의 대열이 흐트러진다. 직접 해산을 설득할 수 있다.');
        } else if (this.rankedBossPhase === 2) {
          this.messageText.setText('팬클럽이 흩어졌다. 전교 1등은 책상 위 필기구를 들어 올린다.');
        } else if (this.rankedBossPhase === 3) {
          this.rankedBossPhase = 4;
          this.messageText.setText('필기구가 바닥에 떨어졌다. 전교 1등은 더는 물러서지 않겠다고 말한다.');
        } else if (this.rankedBossPhase === 4) {
          this.rankedBossPhase = 5;
          this.messageText.setText('너드스타블룩이 나타나 평소처럼 만화 이야기를 꺼낸다.');
        } else {
          this.messageText.setText('대치가 끝났지만, 전교 1등은 아직 대답을 기다린다.');
        }
        this.updateStatus();
        if (this.rankedBossPhase === 3) {
          this.startPattern();
        } else {
          this.startPattern();
        }
        return;
      }

      if (this.encounter === 'chamber_boss') {
        this.messageText.setText('공격이 통로의 빛을 스치고 지나갔다. 체임버쌤의 표식이 다음 움직임을 예고한다.');
      } else if (this.encounter === 'dormitoriel_boss') {
        this.messageText.setText('도미토리엘은 다치지 않게 거리를 둔다. 공격으로 출구를 열 수는 없을 것 같다.');
      } else if (this.encounter === 'waterway_student') {
        this.messageText.setText('수로 학생은 공격을 피하고 물가 쪽으로 거리를 둔다.');
      } else {
        this.messageText.setText('파프리카는 준비대 쪽으로 물러나며 실습에 관해 다시 묻는다.');
      }
      this.aggression = Math.min(3, this.aggression + 1);
      this.startPattern();
    }

    private chooseCampaignAct(label: string): void {
      const state = loadGameState();
      if (this.encounter === 'dormitoriel_boss') {
        if (label === '내 길을 가고 싶다고 말한다') {
          this.positiveActs += 1;
          this.resolve = Math.min(100, this.resolve + 34);
          state.storyEvents.push(`v6_1_12_will_${this.positiveActs}`);
          const events = state.relationships.dormitoriel ?? [];
          state.relationships.dormitoriel = [...new Set([...events, 'asserted_own_path'])];
          this.messageText.setText(this.positiveActs >= 3
            ? '도미토리엘은 주인공이 스스로 길을 고를 수 있다는 사실을 인정하기 시작한다.'
            : `주인공은 자신의 길을 다시 말했다. (${this.positiveActs}/3)`);
          this.mercyReady = this.positiveActs >= 3;
        } else {
          const events = state.relationships.dormitoriel ?? [];
          state.relationships.dormitoriel = [...new Set([
            ...events,
            label === '걱정의 이유를 묻는다' ? 'asked_about_concern' : 'acknowledged_concern',
          ])];
          this.resolve = Math.min(100, this.resolve + 12);
          this.messageText.setText(label === '걱정의 이유를 묻는다'
            ? '도미토리엘은 바깥 구역의 위험을 설명하지만, 왜 출구를 막는지 망설인다.'
            : '도미토리엘의 걱정을 인정했다. 그렇다고 자신의 선택을 포기한 것은 아니다.');
        }
        state.hp = this.hp;
        saveGameState(state);
        this.updateStatus();
        this.startPattern();
        return;
      }

      if (this.encounter === 'paprika_boss') {
        this.positiveActs += 1;
        this.resolve = Math.min(100, this.resolve + (label === '준비를 돕겠다고 한다' ? 42 : 25));
        this.mercyReady = this.positiveActs >= 2;
        state.hp = this.hp;
        saveGameState(state);
        this.messageText.setText(label === '실습 절차를 묻는다'
          ? '파프리카는 순서를 설명한다. 설명이 길어지다 자신도 잠시 말을 멈춘다.'
          : label === '준비를 돕겠다고 한다'
            ? '주인공이 준비대를 돕자 파프리카의 표정이 누그러진다.'
            : '파프리카는 다른 진로도 선택할 수 있다는 말을 곱씹는다.');
        this.updateStatus();
        this.startPattern();
        return;
      }

      if (this.encounter === 'waterway_student') {
        this.positiveActs += 1;
        this.mercyReady = true;
        state.hp = this.hp;
        state.relationships.waterway_student = [...new Set([
          ...(state.relationships.waterway_student ?? []),
          label === '물살을 함께 살핀다' ? 'observed_water_together' : 'spoke_calmly',
        ])];
        saveGameState(state);
        this.messageText.setText(label === '물살을 함께 살핀다'
          ? '둘이 흐름을 살피자 학생은 길을 막으려던 것이 아니라고 말한다.'
          : label === '먼저 지나가도 되는지 묻는다'
            ? '학생은 한쪽으로 비켜서며 고개를 끄덕인다.'
            : '학생은 수로의 흐름을 설명하고 한숨을 돌린다.');
        this.startPattern();
        return;
      }

      if (this.encounter === 'ranked_first_boss') {
        if (this.rankedBossPhase === 0) {
          this.rankedBossPhase = 1;
          this.messageText.setText('전교 1등은 설명을 듣지 않고 팬클럽을 불러낸다.');
        } else if (this.rankedBossPhase === 1) {
          this.fanclubActions += 1;
          if (this.fanclubActions >= 2) {
            this.rankedBossPhase = 2;
            this.messageText.setText('팬클럽은 서로 눈치를 보다가 흩어진다. 전교 1등은 필기구를 집어 든다.');
          } else {
            this.messageText.setText('팬클럽에게 멈춰 달라고 전했다. 아직 한 번 더 상황을 설명해야 한다.');
          }
        } else if (this.rankedBossPhase === 2) {
          this.rankedBossPhase = 3;
          this.messageText.setText('전교 1등은 필기구를 한꺼번에 날려 보낸다.');
        } else if (this.rankedBossPhase === 3) {
          this.rankedBossPhase = 4;
          this.messageText.setText('필기구가 바닥에 흩어졌다. 전교 1등은 교착 상태라고 선언한다.');
        } else if (this.rankedBossPhase === 4) {
          this.rankedBossPhase = 5;
          this.messageText.setText('너드스타블룩이 다가와 평소처럼 만화 이야기를 시작한다.');
        } else {
          this.finishCampaignEncounter();
          return;
        }
        this.updateStatus();
        state.hp = this.hp;
        saveGameState(state);
        this.startPattern();
        return;
      }

      this.messageText.setText(label === '표식을 살핀다'
        ? '바닥의 표식이 움직일 위치를 먼저 보여 준다.'
        : label === '통로를 비켜 달라고 한다'
          ? '체임버쌤은 주인공을 살피지만 통로를 비키지 않는다.'
          : '주인공은 다음 움직임을 예측하며 앞으로 나아간다.');
      this.startPattern();
    }

    private finishCampaignEncounter(): void {
      this.phase = 'result';
      this.clearMenu();
      this.clearBullets();
      const state = loadGameState();
      state.hp = this.hp;
      if (this.encounter === 'dormitoriel_boss') {
        state.flags.dormitorielBossResolved = true;
        state.sceneId = 'classroom_entry';
        state.chapterId = 'classrooms';
        state.spawnPosition = { sceneId: 'classroom_entry', x: 74, y: 350 };
        state.storyEvents.push('v6_1_12_peace_resolved');
        state.routeState = state.routeState === 'basic' && state.routeHint === 'peace'
          ? 'pacifist_candidate'
          : state.routeState;
        state.relationships.dormitoriel = [...new Set([
          ...(state.relationships.dormitoriel ?? []),
          'accepted_player_choice',
        ])];
        this.messageText.setText('도미토리엘은 출구에서 물러난다. 주인공은 자신의 선택으로 다음 구역에 들어선다.');
      } else if (this.encounter === 'paprika_boss') {
        state.flags.paprikaBossResolved = true;
        state.sceneId = 'old_entry';
        state.chapterId = 'old_building';
        state.spawnPosition = { sceneId: 'old_entry', x: 74, y: 350 };
        state.storyEvents.push('v6_2_15_paprika_peace_resolved');
        state.relationships.paprika = [...new Set([
          ...(state.relationships.paprika ?? []),
          'resolved_by_listening',
        ])];
        this.messageText.setText('파프리카는 실습실 쪽으로 물러나고, 구관으로 이어지는 문을 열어 준다.');
      } else if (this.encounter === 'ranked_first_boss') {
        const interruptedMassacre = applyFirstRankMercy(state);
        if (interruptedMassacre) {
          this.messageText.setText('너드스타블룩의 대화가 이어졌다. 전교 1등을 공격 없이 보내 몰살 진행이 중단됐다.');
        } else {
          this.messageText.setText('너드스타블룩의 일상적인 대화로 대치가 풀렸다. 조용한 물가로 이어진다.');
        }
      } else if (this.encounter === 'waterway_student') {
        state.flags.waterStudentEncounterSeen = true;
        state.sceneId = 'water_path';
        state.chapterId = 'old_building';
        state.spawnPosition = state.encounterReturn ?? {
          sceneId: 'water_path',
          x: 480,
          y: 350,
        };
        state.storyEvents = [...new Set([
          ...state.storyEvents,
          'v6_3_14_waterway_encounter_resolved',
        ])];
        this.messageText.setText('수로 학생은 물길을 살피러 돌아간다. 주인공은 다시 통로를 따라간다.');
      } else {
        return;
      }
      if (!saveGameState(state)) {
        this.messageText.setText('진행 저장에 실패했다. 브라우저 저장 공간을 확인해 주세요.');
        return;
      }
      this.time.delayedCall(1550, () => {
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('CampaignScene');
        });
        this.cameras.main.fadeOut(220, 0, 0, 0);
      });
    }
  private confirmFight(): void {
    if (!this.confirmPressed()) return;
    gameAudio.play('attack');

    if (this.isCampaignEncounter()) {
      this.fightMarker.destroy();
      this.fightTarget.destroy();
      this.advanceCampaignAttack();
      return;
    }

    if (this.encounter === 'ranked_first') {
      this.fightMarker.destroy();
      this.fightTarget.destroy();
      this.finishRanked('책을 향해 손을 뻗었다');
      return;
    }

    const distanceFromCenter = Math.abs(this.fightMarker.x - 480);
    const damage = Math.max(8, 24 - Math.round(distanceFromCenter / 12));
    this.enemyHp = Math.max(0, this.enemyHp - damage);
    this.attacksUsed += 1;
    this.fightMarker.destroy();
    this.fightTarget.destroy();
    this.messageText.setText(`${damage}의 피해를 주었다.`);
    this.resolve = Math.max(0, this.resolve - 10);

    this.time.delayedCall(800, () => {
      if (this.encounter === 'ranked_first') {
        this.finishRanked('책을 향해 손을 뻗었다');
      } else if (this.enemyHp === 0) {
        if (this.encounter === 'proggithub_tutorial') this.finishProggithub(true);
        else if (this.encounter === 'proggithub_random') this.finishRandomProggithub(true);
        else this.finishNerd(true);
      } else {
        this.startPattern();
      }
    });
  }

  private updateMenu(): void {
    if (Phaser.Input.Keyboard.JustDown(this.cursors.left!) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.up!)) {
      gameAudio.play('select');
      this.selectedMenu = (this.selectedMenu + 3) % 4;
      this.renderMenu();
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.right!) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.down!)) {
      gameAudio.play('select');
      this.selectedMenu = (this.selectedMenu + 1) % 4;
      this.renderMenu();
    }
    if (this.confirmPressed()) this.chooseMenu();
  }

  private chooseMenu(): void {
    if (this.selectedMenu === 0) {
      this.beginFight();
      return;
    }
    if (this.selectedMenu === 1) {
      this.selectedAct = 0;
      this.phase = 'act';
      this.renderActs();
      return;
    }
    if (this.selectedMenu === 2) {
      this.renderItems();
      return;
    }
    this.tryMercy();
  }

  private useItem(): void {
    const state = loadGameState();
    if (!state.flags.candy) {
      this.messageText.setText('가방 안에 먹을 것이 없다.');
      this.renderMenu();
      return;
    }
    if (this.hp >= 20) {
      this.messageText.setText('아직 사탕을 먹을 필요는 없다.');
      this.renderMenu();
      return;
    }
    this.hp = Math.min(20, this.hp + 8);
    state.hp = this.hp;
    state.flags.candy = false;
    saveGameState(state);
    gameAudio.play('heal');
    this.updateStatus();
    this.messageText.setText('사탕을 먹었다. 조금 기운이 난다.');
    if (this.encounter === 'ranked_first') this.finishRanked('사탕을 꺼냈다');
    else this.startPattern();
  }

  private renderItems(): void {
    this.phase = 'item';
    this.clearMenu();
    this.menuTexts.push(this.add.text(480, 468, '↑ ↓ 선택     Z / Enter 사용     X 돌아가기', {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5));
    const state = loadGameState();
    const entries = state.flags.candy ? ['학교 사탕  ·  HP 회복', '돌아가기'] : ['돌아가기'];
    if (state.flags.candy) {
      this.itemIcon = this.add.image(128, 411, 'candy-item').setDisplaySize(28, 28);
    }
    this.itemTexts = entries.map((entry, index) => this.add.text(
      150, 405 + index * 34,
      `${index === this.selectedItem ? '▶ ' : '  '}${entry}`,
      {
        color: index === this.selectedItem ? '#fbbf24' : '#f8fafc',
        backgroundColor: '#101827',
        padding: { x: 8, y: 5 },
        fontFamily: 'monospace',
        fontSize: '16px',
      },
    ));
  }

  private updateItems(): void {
    const state = loadGameState();
    const entries = state.flags.candy ? 2 : 1;
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up!) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.down!)) {
      gameAudio.play('select');
      this.selectedItem = (this.selectedItem + 1) % entries;
      this.itemTexts.forEach((text, index) => {
        text.setText(`${index === this.selectedItem ? '▶ ' : '  '}${state.flags.candy
          ? ['학교 사탕  ·  HP 회복', '돌아가기'][index]
          : '돌아가기'}`);
        text.setColor(index === this.selectedItem ? '#fbbf24' : '#f8fafc');
      });
    }
    if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
      this.selectedItem = 0;
      this.itemTexts.forEach((text) => text.destroy());
      this.itemTexts = [];
      this.itemIcon?.destroy();
      this.itemIcon = undefined;
      this.renderMenu();
      return;
    }
    if (!this.confirmPressed()) return;
    if (state.flags.candy && this.selectedItem === 0) {
      this.itemTexts.forEach((text) => text.destroy());
      this.itemTexts = [];
      this.itemIcon?.destroy();
      this.itemIcon = undefined;
      this.useItem();
    } else {
      this.selectedItem = 0;
      this.itemTexts.forEach((text) => text.destroy());
      this.itemTexts = [];
      this.itemIcon?.destroy();
      this.itemIcon = undefined;
      this.renderMenu();
    }
  }

  private actLabels(): string[] {
    if (this.encounter === 'dormitoriel_boss') {
      return ['내 길을 가고 싶다고 말한다', '걱정의 이유를 묻는다', '걱정을 이해한다고 말한다'];
    }
    if (this.encounter === 'paprika_boss') {
      return ['실습 절차를 묻는다', '준비를 돕겠다고 한다', '다른 진로도 존중해 달라고 한다'];
    }
    if (this.encounter === 'ranked_first_boss') {
      if (this.rankedBossPhase === 1) {
        return ['팬클럽에게 멈춰 달라고 한다', '전교 2등 이야기를 설명한다', '안전한 곳으로 물러난다'];
      }
      if (this.rankedBossPhase === 2) {
        return ['필기구를 내려놓으라고 한다', '공격을 관찰한다', '침묵한다'];
      }
      if (this.rankedBossPhase === 4) {
        return ['만화 이야기를 듣는다', '잠시 기다린다', '전교 1등에게 이유를 묻는다'];
      }
      return ['전교 2등과의 일을 설명한다', '상대의 이유를 묻는다', '상황을 관찰한다'];
    }
    if (this.encounter === 'waterway_student') {
      return ['무슨 일인지 묻는다', '물살을 함께 살핀다', '먼저 지나가도 되는지 묻는다'];
    }
    if (this.encounter === 'chamber_boss') {
      return ['표식을 살핀다', '통로를 비켜 달라고 한다', '계속 앞으로 나아간다'];
    }
    if (this.encounter === 'ranked_first') return ['인사한다', '책 이야기를 묻는다', '길을 비켜달라고 한다'];
    if (this.encounter === 'proggithub_tutorial' || this.encounter === 'proggithub_random') {
      return ['인사한다', '길을 비켜달라고 부탁한다', '규칙을 묻는다'];
    }
    if (this.encounter === 'nerd_first') return ['관심을 보인다', '더 추천해 달라고 한다', '조롱한다'];
    return ['관찰', '관심을 보인다', '조롱한다'];
  }

  private renderActs(): void {
    this.clearMenu();
    this.actTexts.forEach((text) => text.destroy());
    this.actTexts = [];
    this.menuTexts.push(this.add.text(480, 468, '↑ ↓ 선택     Z / Enter 결정     X 돌아가기', {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5));
    this.actLabels().forEach((label, index) => {
      const marker = index === this.selectedAct ? '▶ ' : '  ';
      this.actTexts.push(this.add.text(120, 394 + index * 31,
        `${marker}${label}`, {
          color: index === this.selectedAct ? '#fbbf24' : '#f8fafc',
          backgroundColor: '#101827',
          padding: { x: 8, y: 4 },
          fontFamily: 'monospace',
          fontSize: '17px',
        }));
    });
  }

  private updateAct(): void {
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up!)) {
      gameAudio.play('select');
      this.selectedAct =
        (this.selectedAct - 1 + this.actLabels().length) % this.actLabels().length;
      this.renderActs();
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down!)) {
      gameAudio.play('select');
      this.selectedAct =
        (this.selectedAct + 1) % this.actLabels().length;
      this.renderActs();
    }
    if (Phaser.Input.Keyboard.JustDown(this.cancelKey)) {
      this.phase = 'menu';
      this.actTexts.forEach((text) => text.destroy());
      this.actTexts = [];
      this.renderMenu();
    }
    if (this.confirmPressed()) this.chooseAct();
  }

  private chooseAct(): void {
    this.actTexts.forEach((text) => text.destroy());
    this.actTexts = [];
    const label = this.actLabels()[this.selectedAct];
    if (this.isCampaignEncounter()) {
      this.chooseCampaignAct(label);
      return;
    }
    if (this.encounter === 'waterway_student') {
      if (this.mercyReady) this.finishCampaignEncounter();
      else {
        this.messageText.setText('먼저 ACT로 말을 건네 보자.');
        this.renderMenu();
      }
      return;
    }
    if (this.encounter === 'ranked_first') {
      this.finishRanked(label);
      return;
    }
    if (this.encounter === 'proggithub_tutorial' || this.encounter === 'proggithub_random') {
      this.resolve = Math.min(100, this.resolve + 50);
      this.positiveActs += 1;
      this.mercyReady = true;
      this.messageText.setText(label === '규칙을 묻는다'
        ? '프로깃허브가 공격 방향을 손으로 가리킨다. 다음엔 상대 차례다.'
        : label === '길을 비켜달라고 부탁한다'
          ? '프로깃허브는 놀라서 옆으로 한 걸음 물러난다. 다음엔 상대 차례다.'
          : '프로깃허브가 고개를 끄덕이며 인사를 돌려준다. 다음엔 상대 차례다.');
      this.startPattern();
      return;
    }
    if (label === '조롱한다') {
      this.resolve = Math.max(0, this.resolve - 34);
      this.mercyReady = false;
      this.positiveActs = 0;
      this.aggression = Math.min(3, this.aggression + 1);
      this.messageText.setText('너드스타블룩은 책을 가슴에 끌어안는다. 다음 공격이 거세질 것 같다.');
    } else if (label === '관심을 보인다') {
      this.resolve = Math.min(100, this.resolve + 34);
      this.positiveActs += 1;
      this.aggression = Math.max(0, this.aggression - 1);
      this.messageText.setText(this.positiveActs === 1
        ? '네가 고개를 끄덕이자, 너드스타블룩은 다음 권 이야기도 꺼낸다.'
        : '이번에는 먼저 말을 잇는다. 긴장이 조금 풀린 듯하다.');
      this.mercyReady = this.positiveActs >= 2;
    } else if (label === '관찰') {
      this.resolve = Math.min(100, this.resolve + (this.encounter === 'nerd_first' ? 34 : 20));
      this.positiveActs += 1;
      this.messageText.setText('상대의 행동과 말 사이의 차이를 확인한다.');
      this.mercyReady = this.positiveActs >= 2;
    } else if (this.encounter === 'nerd_first') {
      this.resolve = Math.min(100, this.resolve + 34);
      this.positiveActs += 1;
      this.aggression = Math.max(0, this.aggression - 1);
      this.mercyReady = this.positiveActs >= 2;
      this.messageText.setText(label === '더 추천해 달라고 한다'
        ? '너드스타블룩은 들뜬 표정으로 다음 이야기를 꺼낸다.'
        : '너드스타블룩은 책 표지를 조심스럽게 보여준다.');
    } else {
      this.resolve = Math.min(100, this.resolve + 15);
      this.positiveActs += 1;
      this.messageText.setText('먼저 피할 수 있는 길을 찾는다.');
    }
    this.updateStatus();
    this.startPattern();
  }

  private tryMercy(): void {
    if (this.encounter === 'bully_tutorial') {
      this.messageText.setText('불리는 자비를 시험하지 않는다.');
      this.startPattern();
      return;
    }
    if (this.encounter === 'ranked_first') {
      this.finishRanked('인사하려 했다');
      return;
    }
    if (this.encounter === 'dormitoriel_boss') {
      if (this.positiveActs >= 3) this.finishCampaignEncounter();
      else {
        this.messageText.setText('도미토리엘은 아직 주인공의 결심을 확인하지 못했다. 자기 길을 가겠다는 뜻을 다시 전해 보자.');
        this.renderMenu();
      }
      return;
    }
    if (this.encounter === 'paprika_boss') {
      if (this.mercyReady) this.finishCampaignEncounter();
      else {
        this.messageText.setText('파프리카는 준비 과정에 대한 이야기를 더 듣고 싶어 한다.');
        this.renderMenu();
      }
      return;
    }
    if (this.encounter === 'ranked_first_boss') {
      if (this.rankedBossPhase === 4) {
        this.rankedBossPhase = 5;
        this.messageText.setText('너드스타블룩이 평소처럼 만화 이야기를 꺼낸다. 잠시 전투의 흐름이 끊겼다.');
        this.updateStatus();
        this.renderMenu();
      } else if (this.rankedBossPhase === 5) {
        this.finishCampaignEncounter();
      } else {
        this.messageText.setText('아직 대립이 끝나지 않았다. 상대가 무엇을 오해했는지 확인해 보자.');
        this.renderMenu();
      }
      return;
    }
    if (this.encounter === 'chamber_boss') {
      this.messageText.setText('체임버쌤은 통로를 계속 막고 있다. 이 대치는 이제 막 시작됐다.');
      this.renderMenu();
      return;
    }
    if (this.encounter === 'proggithub_tutorial' || this.encounter === 'proggithub_random') {
      if (this.mercyReady) {
        if (this.encounter === 'proggithub_tutorial') this.finishProggithub();
        else this.finishRandomProggithub();
      }
      else {
        this.messageText.setText('먼저 ACT로 인사를 건네보자.');
        this.renderMenu();
      }
      return;
    }
    if (this.mercyReady) this.finishNerd();
    else {
      this.messageText.setText('너드스타블룩은 아직 이야기를 마치지 못했다.');
      this.startPattern();
    }
  }

  private startPattern(): void {
    this.phase = 'pattern';
    this.clearMenu();
    this.showPatternHelp();
    this.actTexts.forEach((text) => text.destroy());
    this.actTexts = [];
    this.heart.setPosition(480, 370);
    this.clearBullets();
    this.spawnPattern();
    this.patternTimer?.remove();
    this.patternTimer = this.time.delayedCall(3600, () => this.finishPattern());
  }

  private beginBullyIntroPattern(): void {
    if (this.phase !== 'bully_intro') return;
    this.phase = 'pattern';
    this.clearMenu();
    this.showPatternHelp();
    this.heart.setPosition(480, 370);
    this.clearBullets();
    this.spawnPattern();
    this.messageText.setText('연기와 유리병이 날아든다. 비어 있는 틈으로 피하자.');
    this.patternTimer?.remove();
    this.patternTimer = this.time.delayedCall(3600, () => this.finishBully());
  }

  private spawnPattern(): void {
    const count = this.encounter === 'bully_tutorial'
      ? 6
      : this.encounter === 'proggithub_tutorial' || this.encounter === 'proggithub_random'
        ? 5
        : this.encounter === 'nerd_first'
          ? Math.max(3, 7 + this.aggression * 2 - (this.mercyReady ? 3 : 0))
          : this.encounter === 'dormitoriel_boss'
            ? 5
            : this.encounter === 'paprika_boss'
              ? 7
              : this.encounter === 'ranked_first_boss'
                ? this.rankedBossPhase === 1 ? 8 : this.rankedBossPhase === 3 ? 9 : 4
                : this.encounter === 'waterway_student'
                  ? 4
                : this.encounter === 'chamber_boss'
                  ? 8
                  : 0;
    for (let i = 0; i < count; i += 1) {
      let key = 'projectile-paper';
      let x = 850;
      let y = 300 + (i % 5) * 34;
      let vx = -3.2;
      let vy = 0;
      let spin = 0;
      if (this.encounter === 'bully_tutorial') {
        key = i % 2 === 0 ? 'projectile-bottle' : 'projectile-cigarette';
        x = i % 2 === 0 ? 850 : 110;
        y = 304 + Math.floor(i / 2) * 48;
        vx = i % 2 === 0 ? -3.1 : 3.1;
        vy = i % 2 === 0 ? 0.15 : -0.15;
        spin = i % 2 === 0 ? -1.2 : 1.2;
      } else if (this.encounter === 'proggithub_tutorial' || this.encounter === 'proggithub_random') {
        x = 850;
        y = 300 + i * 31;
        vx = -3.4;
        vy = i % 2 === 0 ? 0.32 : -0.32;
      } else if (this.encounter === 'dormitoriel_boss') {
        key = 'projectile-sigil';
        x = i % 2 === 0 ? 140 : 820;
        y = 290 + Math.floor(i / 2) * 44;
        vx = i % 2 === 0 ? 2.45 : -2.45;
        vy = Math.sin(i * 1.2) * 0.55;
      } else if (this.encounter === 'paprika_boss') {
        key = 'projectile-utensil';
        x = 850;
        y = 294 + (i % 4) * 43;
        vx = -2.8 - (i % 3) * 0.3;
        vy = (i % 2 === 0 ? 1 : -1) * 0.52;
        spin = i % 2 === 0 ? 1.5 : -1.5;
      } else if (this.encounter === 'ranked_first_boss' && this.rankedBossPhase === 3) {
        key = 'projectile-stationery';
        x = 175 + (i % 9) * 76;
        y = 270;
        vx = (this.heart.x - x) * 0.004;
        vy = 2.5 + (i % 3) * 0.38;
        spin = i % 2 === 0 ? 2 : -2;
      } else if (this.encounter === 'ranked_first_boss') {
        key = 'projectile-comic';
        x = i % 2 === 0 ? 850 : 110;
        y = 296 + (i % 4) * 40;
        vx = i % 2 === 0 ? -3.15 : 3.15;
        vy = (i % 2 === 0 ? 1 : -1) * 0.36;
      } else if (this.encounter === 'chamber_boss') {
        key = 'projectile-sigil';
        x = 850;
        y = 294 + (i % 4) * 42;
        vx = -3.1;
        vy = (this.heart.y - y) * 0.007;
      } else if (this.encounter === 'waterway_student') {
        key = i % 2 === 0 ? 'projectile-sigil' : 'projectile-paper';
        x = i % 2 === 0 ? 850 : 110;
        y = 302 + (i % 3) * 44;
        vx = i % 2 === 0 ? -2.6 : 2.6;
        vy = i % 2 === 0 ? 0.5 : -0.5;
      } else {
        key = 'projectile-comic';
        x = 180 + (i % 7) * 100;
        y = 278 - Math.floor(i / 7) * 36;
        vx = (this.heart.x - x) * (0.008 + this.aggression * 0.0015);
        vy = 2.3 + (i % 2) * 0.35 + this.aggression * 0.25;
        spin = i % 2 === 0 ? 1.2 : -1.2;
      }
      const bullet = this.add.image(x, y, key).setDisplaySize(28, 28);
      bullet.setData('vx', vx);
      bullet.setData('vy', vy);
      bullet.setData('spin', spin);
      this.bullets.push(bullet);
    }
  }

  private finishPattern(): void {
    if (this.phase !== 'pattern') return;
    this.clearBullets();
    this.clearPatternHelp();
    if (this.encounter === 'ranked_first_boss' && this.rankedBossPhase === 3) {
      this.rankedBossPhase = 4;
      this.messageText.setText('필기구 공격이 멈췄다. 전교 1등은 대치가 끝나지 않았다고 말한다.');
      this.updateStatus();
    }
    this.phase = 'menu';
    this.renderMenu();
  }

  private finishBully(): void {
    this.phase = 'result';
    this.clearBullets();
    this.clearPatternHelp();
    gameAudio.play('interact');
    this.tweens.add({
      targets: this.enemySprite,
      x: 650,
      angle: 18,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.In',
    });
    this.messageText.setText('도미토리엘이 개입해 불리를 물리친다.');
    const state = loadGameState();
    state.flags.bullyTutorial = true;
    state.sceneId = 'rescue';
    saveGameState(state);
    this.registry.set('completedEncounter', 'bully_tutorial');
    this.transitionToSchool(2200);
  }

  private finishRanked(action: string): void {
    this.phase = 'result';
    gameAudio.play('interact');
    this.clearMenu();
    this.actTexts.forEach((text) => text.destroy());
    this.actTexts = [];
    const outcome: Record<string, string> = {
      '책을 향해 손을 뻗었다': '도미토리엘이 조용히 사이를 막는다. 전교 2등은 책을 챙겨 달아난다.',
      '인사한다': '전교 2등은 짧게 인사를 돌려주고, 읽던 쪽을 접은 뒤 복도 끝으로 향한다.',
      '책 이야기를 묻는다': '전교 2등은 대답을 시작하려다 시간을 확인하고, 책을 챙겨 서둘러 간다.',
      '길을 비켜달라고 한다': '전교 2등은 길을 비켜 주지만, 책을 꼭 끌어안고 먼저 자리를 뜬다.',
      '인사하려 했다': '전교 2등은 눈을 마주치고 작게 고개를 숙인 뒤 책을 챙겨 간다.',
      '사탕을 꺼냈다': '전교 2등은 사탕을 보고 잠시 멈추지만, 읽던 곳을 표시하고 복도 끝으로 간다.',
    };
    this.messageText.setText(outcome[action] ??
      '전교 2등은 책을 챙겨 서둘러 복도를 빠져나간다.');
    this.tweens.add({
      targets: this.enemySprite,
      x: 700,
      alpha: 0,
      duration: 600,
      delay: 250,
      ease: 'Sine.In',
    });
    const state = loadGameState();
    state.flags.rankedFirstEncounter = true;
    state.sceneId = 'hallway';
    if (state.encounterReturn) state.spawnPosition = state.encounterReturn;
    saveGameState(state);
    this.registry.set('completedEncounter', 'ranked_first');
    this.transitionToSchool(1500);
  }

  private finishRandomProggithub(forced = false): void {
    this.phase = 'result';
    this.clearMenu();
    this.clearBullets();
    gameAudio.play('interact');
    this.messageText.setText(forced
      ? '프로깃허브는 더 버티지 못하고 길을 비킨다.'
      : '프로깃허브가 길을 비켜 준다.');
    const state = loadGameState();
    if (forced) state.routeHint = 'violent';
    if (state.encounterReturn) {
      state.sceneId = state.encounterReturn.sceneId;
      state.spawnPosition = state.encounterReturn;
    }
    saveGameState(state);
    this.transitionToSchool(1100);
  }

  private finishNerd(attacked = false): void {
    this.phase = 'result';
    this.clearBullets();
    gameAudio.play('interact');
    this.tweens.add({
      targets: this.enemySprite,
      x: attacked ? 420 : 540,
      angle: attacked ? -12 : 0,
      duration: 360,
      yoyo: true,
      ease: 'Sine.Out',
    });
    this.messageText.setText(attacked
      ? '너드스타블룩은 크게 휘청인다. 잠시 뒤, 네가 걱정할까 봐 아픈 척했다며 머쓱하게 길을 비킨다.'
      : '너드스타블룩은 책 이야기를 마치고 조심스럽게 길을 비킨다.');
    const state = loadGameState();
    state.flags.nerdFirstEncounter = true;
    state.routeHint = attacked ? 'violent' : this.positiveActs >= 2 ? 'peace' : 'mixed';
    state.chapterId = 'opening';
    state.sceneId = 'dorm_room';
    state.spawnPosition = { sceneId: 'dorm_room', x: 140, y: 350 };
    state.storyEvents = [...new Set([...state.storyEvents, 'v6_1_7_complete'])];
    saveGameState(state);
    this.transitionToCampaign(2200);
  }

  private handleDefeat(): void {
    if (this.phase === 'result') return;
    this.phase = 'result';
    gameAudio.play('damage');
    this.cameras.main.shake(400, 0.012);
    this.clearBullets();
    this.clearPatternHelp();
    this.messageText.setText('의식이 흐려진다. 잠시 뒤 기록된 장소에서 눈을 뜬다.');
    const state = loadGameState();
    state.recordRisk += 1;
    saveGameState(state);
    this.time.delayedCall(1800, () => {
      if (state.checkpoint) {
        state.sceneId = state.checkpoint.sceneId;
        state.spawnPosition = state.checkpoint;
      } else if (state.encounterReturn) {
        state.sceneId = state.encounterReturn.sceneId;
        state.spawnPosition = state.encounterReturn;
      } else {
        state.sceneId = 'flower';
      }
      saveGameState(state);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('SchoolScene');
      });
      this.cameras.main.fadeOut(220, 0, 0, 0);
    });
  }

  private transitionToSchool(delay: number): void {
    this.time.delayedCall(delay, () => {
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('SchoolScene');
      });
      this.cameras.main.fadeOut(220, 0, 0, 0);
    });
  }

  private transitionToCampaign(delay: number): void {
    this.time.delayedCall(delay, () => {
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('CampaignScene');
      });
      this.cameras.main.fadeOut(220, 0, 0, 0);
    });
  }

  private clearBullets(): void {
    this.bullets.forEach((bullet) => bullet.destroy());
    this.bullets = [];
  }

  private showPatternHelp(): void {
    this.clearPatternHelp();
    const guidance = this.encounter === 'dormitoriel_boss'
      ? '← ↑ ↓ → 이동 · 따뜻한 빛의 틈을 살펴라'
      : this.encounter === 'paprika_boss'
        ? '← ↑ ↓ → 이동 · 준비대 도구가 지나갈 자리를 피한다'
        : this.encounter === 'ranked_first_boss'
          ? this.rankedBossPhase === 3
            ? '← ↑ ↓ → 이동 · 필기구가 내려올 위치를 살펴라'
            : '← ↑ ↓ → 이동 · 유도된 공격 사이를 피한다'
          : this.encounter === 'chamber_boss'
            ? '← ↑ ↓ → 이동 · 표식이 사라지기 전에 벗어나라'
            : '← ↑ ↓ → 이동 · 탄환을 피해라';
    this.patternHelp = this.add.text(480, 468, guidance, {
      color: '#94a3b8',
      fontFamily: 'monospace',
      fontSize: '13px',
    }).setOrigin(0.5);
  }

  private clearPatternHelp(): void {
    this.patternHelp?.destroy();
    this.patternHelp = undefined;
  }
}
