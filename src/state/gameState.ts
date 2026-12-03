export type RouteHint = 'peace' | 'mixed' | 'violent';
export type RouteState =
  | 'basic'
  | 'pacifist_candidate'
  | 'massacre_progress'
  | 'massacre_broken';
export type CampaignChapter = 'opening' | 'classrooms' | 'old_building';

export type WorldPosition = {
  sceneId: string;
  x: number;
  y: number;
};

export type GameState = {
  schemaVersion: 2;
  chapterId: CampaignChapter;
  sceneId: string;
  playerName: string;
  prologueIndex: number;
  recordRisk: number;
  routeHint: RouteHint;
  routeState: RouteState;
  hp: number;
  inventory: string[];
  storyEvents: string[];
  relationships: Record<string, string[]>;
  checkpoint?: WorldPosition;
  spawnPosition?: WorldPosition;
  encounterReturn?: WorldPosition;
  previousPosition?: WorldPosition;
  puzzleProgress?: number;
  flags: {
    [key: string]: boolean;
  };
};

const STORAGE_KEY = 'underfail-save-v1';
const MAX_HP = 20;

const routeStates = new Set<RouteState>([
  'basic',
  'pacifist_candidate',
  'massacre_progress',
  'massacre_broken',
]);
const chapters = new Set<CampaignChapter>(['opening', 'classrooms', 'old_building']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPosition(value: unknown): WorldPosition | undefined {
  if (!isRecord(value) || typeof value.sceneId !== 'string' ||
    typeof value.x !== 'number' || !Number.isFinite(value.x) ||
    typeof value.y !== 'number' || !Number.isFinite(value.y)) return undefined;
  return { sceneId: value.sceneId, x: value.x, y: value.y };
}

export function createInitialState(): GameState {
  return {
    schemaVersion: 2,
    chapterId: 'opening',
    sceneId: 'title',
    playerName: '',
    prologueIndex: 0,
    recordRisk: 0,
    routeHint: 'peace',
    routeState: 'basic',
    hp: MAX_HP,
    inventory: [],
    storyEvents: [],
    relationships: {},
    flags: {},
  };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((entry): entry is string =>
    typeof entry === 'string' && entry.length <= 100))];
}

function readRelationships(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) return {};
  const relationships: Record<string, string[]> = {};
  for (const [characterId, events] of Object.entries(value)) {
    if (/^[a-z][a-z0-9_]{0,79}$/.test(characterId)) {
      relationships[characterId] = stringList(events);
    }
  }
  return relationships;
}

export function loadGameState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || (parsed.schemaVersion !== 1 && parsed.schemaVersion !== 2)) {
      console.warn('UNDERFAIL: 저장 데이터 형식이 맞지 않아 새 진행을 시작합니다.');
      return createInitialState();
    }
    const initial = createInitialState();
    const flags: Record<string, boolean> = {};
    if (isRecord(parsed.flags)) {
      for (const [key, value] of Object.entries(parsed.flags)) {
        if (typeof value === 'boolean') flags[key] = value;
      }
    }
    const routeHint = parsed.routeHint === 'peace' ||
      parsed.routeHint === 'mixed' || parsed.routeHint === 'violent'
      ? parsed.routeHint
      : initial.routeHint;
    return {
      ...initial,
      chapterId: typeof parsed.chapterId === 'string' && chapters.has(parsed.chapterId as CampaignChapter)
        ? parsed.chapterId as CampaignChapter
        : initial.chapterId,
      sceneId: typeof parsed.sceneId === 'string' ? parsed.sceneId : initial.sceneId,
      playerName: typeof parsed.playerName === 'string' ? parsed.playerName.slice(0, 6) : '',
      prologueIndex: typeof parsed.prologueIndex === 'number' && Number.isFinite(parsed.prologueIndex)
        ? Math.max(0, Math.min(4, Math.floor(parsed.prologueIndex)))
        : initial.prologueIndex,
      recordRisk: typeof parsed.recordRisk === 'number' && Number.isFinite(parsed.recordRisk)
        ? Math.max(0, parsed.recordRisk)
        : initial.recordRisk,
      routeHint,
      routeState: parsed.schemaVersion === 2 &&
        typeof parsed.routeState === 'string' && routeStates.has(parsed.routeState as RouteState)
        ? parsed.routeState as RouteState
        : 'basic',
      hp: typeof parsed.hp === 'number' && Number.isFinite(parsed.hp)
        ? Math.max(1, Math.min(MAX_HP, Math.floor(parsed.hp)))
        : MAX_HP,
      inventory: stringList(parsed.inventory),
      storyEvents: stringList(parsed.storyEvents),
      relationships: readRelationships(parsed.relationships),
      checkpoint: readPosition(parsed.checkpoint),
      spawnPosition: readPosition(parsed.spawnPosition),
      encounterReturn: readPosition(parsed.encounterReturn),
      previousPosition: readPosition(parsed.previousPosition),
      puzzleProgress: typeof parsed.puzzleProgress === 'number' &&
        Number.isFinite(parsed.puzzleProgress)
        ? Math.max(0, Math.min(2, Math.floor(parsed.puzzleProgress)))
        : undefined,
      flags,
    };
  } catch (error) {
    console.error('UNDERFAIL: 저장 데이터를 불러오지 못했습니다.', error);
    return createInitialState();
  }
}

export function saveGameState(state: GameState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('UNDERFAIL: 저장 데이터를 기록하지 못했습니다.', error);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('underfail-save-error'));
    }
    return false;
  }
}
