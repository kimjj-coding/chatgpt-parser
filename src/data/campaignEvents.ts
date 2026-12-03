export type CampaignRoomId =
  | 'dorm_room'
  | 'welfare_exit'
  | 'classroom_entry'
  | 'home_ec'
  | 'old_entry'
  | 'water_path'
  | 'junkyard'
  | 'quiet_water'
  | 'chamber_gate';

export type CampaignEncounterId =
  | 'dormitoriel_boss'
  | 'paprika_boss'
  | 'ranked_first_boss'
  | 'waterway_student'
  | 'chamber_boss';

export type CampaignPropId =
  | 'bed'
  | 'snack'
  | 'desk'
  | 'exit'
  | 'san_sample'
  | 'repair_box'
  | 'recipe_cards'
  | 'mixing_table'
  | 'pantry'
  | 'waterwheel'
  | 'echo_flower'
  | 'bridge_markers'
  | 'scope'
  | 'fallen_sign'
  | 'notebook_pile'
  | 'quiet_lantern'
  | 'chamber_trace';

export type CampaignProp = {
  id: CampaignPropId;
  name: string;
  x: number;
  y: number;
  description: string[];
  eventId: string;
};

export type CampaignCharacter = {
  id: 'dormitoriel' | 'sanz' | 'paprika' | 'potatied' | 'ranked_first' | 'chamber';
  name: string;
  x: number;
  y: number;
  description: string[];
  eventId: string;
};

export type CampaignRoom = {
  id: CampaignRoomId;
  chapterId: 'opening' | 'classrooms' | 'old_building';
  title: string;
  palette: {
    wall: number;
    floor: number;
    accent: number;
    light: number;
  };
  props: CampaignProp[];
  characters: CampaignCharacter[];
  exits: Partial<Record<'west' | 'east', CampaignRoomId>>;
};

export const campaignRooms: Record<CampaignRoomId, CampaignRoom> = {
  dorm_room: {
    id: 'dorm_room',
    chapterId: 'opening',
    title: '교육복지실 · 생활 공간',
    palette: { wall: 0x443d43, floor: 0x59645f, accent: 0xb78a58, light: 0xf1d6a4 },
    exits: { east: 'welfare_exit' },
    characters: [],
    props: [
      {
        id: 'bed', name: '정돈된 잠자리', x: 254, y: 310, eventId: 'v6_1_9_bed',
        description: [
          '학생이 잠시 쉴 수 있도록 이불과 베개가 가지런히 놓여 있다.',
          '이곳에서 쉬면 몸이 회복된다. 이 장면의 구체 연출은 제안 시안이다.',
        ],
      },
      {
        id: 'snack', name: '간식 바구니', x: 452, y: 365, eventId: 'v6_1_8_snack',
        description: [
          '작은 간식과 포장지가 담긴 바구니다. 필수 통로에서 조금 비켜나 있다.',
          '거미 모양 과자 판매대의 세부 운영과 가격은 제안 시안이다.',
        ],
      },
      {
        id: 'desk', name: '생활용 책상', x: 655, y: 295, eventId: 'v6_1_9_desk',
        description: [
          '정리된 교재 사이에 학생들이 남긴 짧은 쪽지가 끼워져 있다.',
          '개인적인 기록을 읽는 연출은 제안 시안이며, 가족관계에 관한 새 사실은 드러내지 않는다.',
        ],
      },
      {
        id: 'exit', name: '복도로 나가는 문', x: 860, y: 330, eventId: 'v6_1_9_exit',
        description: ['생활 공간을 나가 교육복지실 출구 쪽으로 향한다.'],
      },
    ],
  },
  welfare_exit: {
    id: 'welfare_exit',
    chapterId: 'opening',
    title: '교육복지실 · 출구',
    palette: { wall: 0x46514f, floor: 0x6a6d61, accent: 0xb78a58, light: 0xe9d8b0 },
    exits: { west: 'dorm_room', east: 'classroom_entry' },
    props: [
      {
        id: 'exit', name: '바깥 구역으로 향하는 문', x: 865, y: 320, eventId: 'v6_1_11_exit',
        description: [
          '문 너머에서 낯선 복도의 찬 공기가 스며든다.',
          '문을 열려면 도미토리엘과 마지막으로 이야기를 나눠야 한다.',
        ],
      },
    ],
    characters: [{
      id: 'dormitoriel', name: '도미토리엘', x: 660, y: 305, eventId: 'v6_1_11_dormitoriel',
      description: [
        '도미토리엘은 길을 막고 있다. 학생을 보호하려는 마음과 선택을 제한하는 행동이 함께 드러난다.',
        '비공격으로 자신의 길을 가고 싶다고 반복해서 말하면 출구를 열어준다는 방향은 사용자 확정이다.',
      ],
    }],
  },
  classroom_entry: {
    id: 'classroom_entry',
    chapterId: 'classrooms',
    title: '일반 교실 구역 · 긴 복도',
    palette: { wall: 0x35424f, floor: 0x526170, accent: 0x81aab1, light: 0xb8d4d7 },
    exits: { west: 'welfare_exit', east: 'home_ec' },
    props: [
      {
        id: 'san_sample', name: '투명 재료 표본', x: 352, y: 304, eventId: 'v6_2_2_san_sample',
        description: [
          '표본 옆에 SAN이라는 짧은 표기가 남아 있다.',
          'SANZ와 SAN 수지의 연결을 알아볼 수 있다. 자세한 발견 순서는 제안 시안이다.',
        ],
      },
      {
        id: 'repair_box', name: '수리 도구 상자', x: 588, y: 352, eventId: 'v6_2_1_repair_box',
        description: [
          '정돈된 부품 상자 옆에 손으로 그린 표식이 있다.',
          '기술 교사 SANZ의 느긋한 태도와 관찰을 소개하는 선택 조사 대상이다.',
        ],
      },
    ],
    characters: [{
      id: 'sanz', name: 'SANZ', x: 510, y: 290, eventId: 'v6_2_1_sanz',
      description: [
        '기술 교사 SANZ는 작업을 계속하며 필요한 만큼만 대답한다.',
        '이 장면의 농담과 재등장 대사는 제안 시안이다.',
      ],
    }],
  },
  home_ec: {
    id: 'home_ec',
    chapterId: 'classrooms',
    title: '가정실 · 준비대',
    palette: { wall: 0x5d4141, floor: 0x705952, accent: 0xd28359, light: 0xf4d99e },
    exits: { west: 'classroom_entry', east: 'old_entry' },
    props: [
      {
        id: 'recipe_cards', name: '순서 카드', x: 316, y: 300, eventId: 'v6_2_4_cards',
        description: [
          '그림으로 된 준비 순서 카드가 세 장 놓여 있다.',
          '가운데 카드를 먼저 고른 다음, 빈 그릇과 조리 도구를 확인해 순서를 맞춘다.',
        ],
      },
      {
        id: 'mixing_table', name: '준비대', x: 521, y: 345, eventId: 'v6_2_4_table',
        description: [
          '재료 모형과 도구가 섞여 있다. 실제 조리법을 재현하는 퍼즐은 아니다.',
          '순서를 모르면 이곳을 다시 조사해 보자.',
        ],
      },
      {
        id: 'pantry', name: '실습실 수납장', x: 736, y: 298, eventId: 'v6_2_4_pantry',
        description: [
          '분류 표시가 있는 수납장이다. 위쪽 표식이 첫 번째 단서를 가리킨다.',
          '퍼즐은 실패해도 초기화되어 다시 시도할 수 있다.',
        ],
      },
    ],
    characters: [{
      id: 'paprika', name: '파프리카', x: 662, y: 350, eventId: 'v6_2_3_paprika',
      description: [
        '가정 교사 파프리카는 준비를 확인하고 다음 통로로 가려는 학생을 멈춰 세운다.',
        '가정 교사이자 첫 주요 보스라는 사실은 사용자 확정이다. 구체적인 말투와 동기는 제안 시안이다.',
      ],
    }],
  },
  old_entry: {
    id: 'old_entry',
    chapterId: 'old_building',
    title: '구관 · 물소리가 들리는 입구',
    palette: { wall: 0x304c5b, floor: 0x395d68, accent: 0x63b5b7, light: 0x9fe0d4 },
    exits: { west: 'home_ec', east: 'water_path' },
    props: [
      {
        id: 'chamber_trace', name: '바닥의 기호', x: 338, y: 339, eventId: 'v6_3_1_trace',
        description: [
          '물에 번진 수학 기호와 일정한 간격의 발자국이 보인다.',
          '멀리서 구역을 점검하는 교사의 모습이 잠깐 지나간다. 아직 전투는 시작되지 않는다.',
        ],
      },
      {
        id: 'fallen_sign', name: '기울어진 표지판', x: 544, y: 302, eventId: 'v6_3_1_sign',
        description: [
          '화살표는 물이 흐르는 통로를 가리킨다.',
          '표지판은 길 안내를 돕지만, 진행 방향을 강제로 제한하지 않는다.',
        ],
      },
    ],
    characters: [{
      id: 'potatied', name: '포테이티드', x: 700, y: 315, eventId: 'v6_3_2_potatied',
      description: [
        '포테이티드는 체임버쌤을 동경하는 학생이다.',
        '동경의 구체적인 이유와 대화 분기는 제안 시안이다.',
      ],
    }, {
      id: 'chamber', name: '멀리 있는 교사', x: 825, y: 265, eventId: 'v6_3_1_sighting',
      description: [
        '수로를 점검하던 인물이 잠깐 고개를 돌리고는 다음 방으로 사라진다.',
        '체임버쌤의 첫 목격은 보스전이 아니다. 이후 추격은 제안 시안이다.',
      ],
    }],
  },
  water_path: {
    id: 'water_path',
    chapterId: 'old_building',
    title: '구관 · 굽이진 수로',
    palette: { wall: 0x263e52, floor: 0x315a68, accent: 0x5da7af, light: 0x86d0cb },
    exits: { west: 'old_entry', east: 'junkyard' },
    props: [
      {
        id: 'waterwheel', name: '느리게 도는 수차', x: 295, y: 303, eventId: 'v6_3_6_waterwheel',
        description: [
          '수차는 물길과 함께 천천히 움직인다. 일정한 간격으로 빛이 반사된다.',
          '주변 단서를 조사하면 발판 퍼즐의 작동 순서를 짐작할 수 있다.',
        ],
      },
      {
        id: 'echo_flower', name: '메아리 식물', x: 497, y: 344, eventId: 'v6_3_4_echo',
        description: [
          '물가의 작은 식물이 짧은 소리를 되풀이한다.',
          '식물이 인물의 의도를 이해하거나 비밀을 설명하지는 않는다.',
        ],
      },
      {
        id: 'bridge_markers', name: '발판 표식', x: 711, y: 298, eventId: 'v6_3_6_bridge',
        description: [
          '발판 조각 세 개가 물 위에 떠 있다. 표식의 방향을 맞추면 이어질 것 같다.',
          '아래쪽부터 표식의 방향을 맞춰 발판을 연결한다.',
        ],
      },
    ],
    characters: [{
      id: 'potatied', name: '포테이티드', x: 420, y: 294, eventId: 'v6_3_18_potatied',
      description: [
        '포테이티드는 수로 건너편을 바라본다. 직접 길을 대신 열지는 않는다.',
        '이 장면의 선택 반응은 제안 시안이다.',
      ],
    }],
  },
  junkyard: {
    id: 'junkyard',
    chapterId: 'old_building',
    title: '구관 · 폐자재 보관 구역',
    palette: { wall: 0x413b4a, floor: 0x61545b, accent: 0xb47c5e, light: 0xe0b886 },
    exits: { west: 'water_path', east: 'quiet_water' },
    props: [
      {
        id: 'notebook_pile', name: '쌓인 공책', x: 313, y: 310, eventId: 'v6_3_23_notebooks',
        description: [
          '사용 흔적이 많은 공책과 필기구가 한데 모여 있다.',
          '전교 2등과의 첫 상호작용이 전교 1등의 오해로 이어진다.',
        ],
      },
    ],
    characters: [{
      id: 'ranked_first', name: '전교 1등', x: 673, y: 310, eventId: 'v6_3_23_ranked_first',
      description: [
        '전교 1등은 쌍둥이인 전교 2등과의 상호작용을 공부 방해로 오해한다.',
        '전투의 특수 단계와 몰살 진행 중 비공격 해결 시 진행이 중단되는 예외는 사용자 확정이다.',
      ],
    }],
  },
  quiet_water: {
    id: 'quiet_water',
    chapterId: 'old_building',
    title: '구관 · 잔잔한 물가',
    palette: { wall: 0x25394d, floor: 0x284d60, accent: 0x5ba9b5, light: 0x98dad0 },
    exits: { west: 'junkyard', east: 'chamber_gate' },
    props: [{
      id: 'quiet_lantern', name: '물가의 등불', x: 510, y: 330, eventId: 'v6_3_32_lantern',
      description: [
        '등불은 물결에 흔들리는 빛을 비춘다. 조용한 공간에서 잠시 숨을 돌릴 수 있다.',
        '희귀 방문자의 세부 조건과 대사는 제안 시안이다.',
      ],
    }],
    characters: [{
      id: 'potatied', name: '포테이티드', x: 720, y: 294, eventId: 'v6_3_38_potatied',
      description: [
        '포테이티드는 앞서 본 교사를 따라갈지, 잠시 멈춰 판단할지 망설인다.',
        '그의 위험과 선택의 구체적인 결말은 제안 시안이다.',
      ],
    }],
  },
  chamber_gate: {
    id: 'chamber_gate',
    chapterId: 'old_building',
    title: '구관 · 마지막 통로',
    palette: { wall: 0x273b4d, floor: 0x355766, accent: 0xa2c7c3, light: 0xd8e6d3 },
    exits: { west: 'quiet_water' },
    props: [{
      id: 'scope', name: '바닥에 남은 이동 표식', x: 330, y: 325, eventId: 'v6_3_39_trace',
      description: [
        '빛나는 표식이 통로의 끝으로 이어져 있다.',
        '체임버쌤과의 첫 정식 보스전은 여기서 시작된다.',
      ],
    }],
    characters: [{
      id: 'chamber', name: '체임버쌤', x: 705, y: 287, eventId: 'v6_3_40_chamber',
      description: [
        '체임버쌤은 수학 교사이자 학년부장이다.',
        '이 대면은 본 색인의 종료점이다. 전투 뒤 사건과 결과는 구현하지 않는다.',
      ],
    }],
  },
};

export const campaignEventIds = [...new Set([
  ...Object.values(campaignRooms).flatMap((room) => [
    ...room.props.map((prop) => prop.eventId),
    ...room.characters.map((character) => character.eventId),
  ]),
  'v6_1_8_snack',
  'v6_1_9_bed',
  'v6_1_9_desk',
  'v6_1_10_rested',
  'v6_1_11_dormitoriel',
  'v6_1_11_exit',
  'v6_1_11_will',
  'v6_1_12_dorm_battle',
  'v6_1_12_will',
  'v6_1_12_peace_resolved',
  'v6_2_1_sanz',
  'v6_2_1_repair_box',
  'v6_2_2_san_sample',
  'v6_2_2_asked_sanz',
  'v6_2_3_paprika',
  'v6_2_4_cards',
  'v6_2_4_table',
  'v6_2_4_pantry',
  'v6_2_4_puzzle_solved',
  'v6_2_15_paprika_battle',
  'v6_2_15_paprika_peace_resolved',
  'v6_3_1_sighting',
  'v6_3_1_trace',
  'v6_3_1_sign',
  'v6_3_2_potatied',
  'v6_3_2_listened',
  'v6_3_4_echo',
  'v6_3_6_waterwheel',
  'v6_3_6_bridge',
  'v6_3_6_bridge_solved',
  'v6_3_18_potatied',
  'v6_3_23_notebooks',
  'v6_3_23_ranked_first',
  'v6_3_24_ranked_battle',
  'v6_3_29_nerd_intervention',
  'v6_3_30_massacre_exception',
  'v6_3_30_massacre_interrupted',
  'v6_3_32_lantern',
  'v6_3_38_potatied',
  'v6_3_14_waterway_encounter_resolved',
  'v6_3_39_trace',
  'v6_3_14_waterway_encounter',
  'v6_3_40_chamber',
  'v6_3_40_chamber_battle_started',
])];
