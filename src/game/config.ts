import type { ChainId, Species, TagId, TileType } from './types'

export interface SpeciesConfig {
  label: string
  emoji: string
  /** 주간 감량 목표(목표 체중 대비 비율) — 관문 단계 폭 계산에 쓴다. */
  weeklyPct: number
  widthStep: number
  widthMin: number
  widthMax: number
  weightStep: number
  /** 7일 동안 이 비율보다 많이 줄면 안전 경고를 띄운다. */
  rapidPct: number
  moveLabel: string
  pathName: string
  genres: string
  homeName: string
  homeEmoji: string
  upgradeName: string
  parkName: string
  generatorName: string
  generatorEmoji: string
  moveQuest: string
  moveQuestHint: string
  chains: Record<ChainId, string[]>
  safety: string
  onboardingHint: string
}

export const SPECIES: Record<Species, SpeciesConfig> = {
  dog: {
    label: '강아지',
    emoji: '🐶',
    weeklyPct: 0.02,
    widthStep: 0.1,
    widthMin: 0.1,
    widthMax: 0.5,
    weightStep: 0.1,
    rapidPct: 0.02,
    moveLabel: '산책길',
    pathName: '산책길',
    genres: '산책',
    homeName: '개집',
    homeEmoji: '🏠',
    upgradeName: '개집 업그레이드',
    parkName: '공원',
    generatorName: '산책 가방',
    generatorEmoji: '🎒',
    moveQuest: '산책하기',
    moveQuestHint: '20분 이상 천천히, 냄새 맡을 시간을 주세요',
    chains: {
      food: ['사료알', '사료 한 줌', '사료 한 그릇', '건강한 한 끼'],
      veg: ['채소 씨앗', '새싹', '브로콜리', '채소 바구니'],
      move: ['발자국', '리드줄', '산책 지도', '공원 초대장'],
      water: ['물방울', '물그릇', '물통', '분수 재료'],
    },
    safety: '7일 동안 체중이 2% 넘게 줄면 재측정과 수의사 상담을 먼저 안내해요.',
    onboardingHint: '예: 달마시안 27.0kg → 24.0kg',
  },
  cat: {
    label: '고양이',
    emoji: '🐱',
    weeklyPct: 0.0075,
    widthStep: 0.05,
    widthMin: 0.05,
    widthMax: 0.2,
    weightStep: 0.05,
    rapidPct: 0.015,
    moveLabel: '놀이길',
    pathName: '놀이길',
    genres: '사냥놀이',
    homeName: '하우스',
    homeEmoji: '🏠',
    upgradeName: '캣타워 업그레이드',
    parkName: '햇살 마당',
    generatorName: '사냥놀이 가방',
    generatorEmoji: '🪶',
    moveQuest: '사냥놀이 10분',
    moveQuestHint: '낚싯대·공놀이로 짧게 여러 번',
    chains: {
      food: ['사료알', '사료 한 줌', '사료 한 그릇', '건강한 한 끼'],
      veg: ['새싹', '캣그라스', '브로콜리', '채소 바구니'],
      move: ['발바닥', '깃털 낚싯대', '사냥 지도', '캣타워 초대장'],
      water: ['물방울', '물그릇', '흐르는 물컵', '분수 재료'],
    },
    safety: '고양이는 급격한 절식 시 지방간(간지질증) 위험이 커요. 주 1% 넘게 줄이지 않도록 천천히 가요.',
    onboardingHint: '예: 5.2kg → 4.6kg',
  },
}

export const CHAIN_IDS: ChainId[] = ['food', 'veg', 'move', 'water']
/** 주문은 생산기가 있는 체인에서만 나온다. 물 재료는 다른 생산기에서 가끔 나오는 보너스 재료. */
export const ORDER_CHAINS: ChainId[] = ['food', 'veg', 'move']

export const CHAIN_META: Record<ChainId, { label: string; emoji: string }> = {
  food: { label: '사료', emoji: '🥣' },
  veg: { label: '채소', emoji: '🥦' },
  move: { label: '산책·놀이', emoji: '🐾' },
  water: { label: '물', emoji: '💧' },
}

export const TILE_ORDER: TileType[] = [
  'flower',
  'path',
  'tree',
  'bench',
  'lamp',
  'homeUpgrade',
  'fountain',
  'pond',
  'landmark',
]

export const TILE_BASE: Record<TileType, { emoji: string; price: number; label: string }> = {
  flower: { emoji: '🌸', price: 15, label: '꽃' },
  path: { emoji: '🛤️', price: 20, label: '산책길' },
  tree: { emoji: '🌳', price: 30, label: '나무' },
  bench: { emoji: '🪑', price: 50, label: '벤치' },
  lamp: { emoji: '🏮', price: 60, label: '가로등' },
  homeUpgrade: { emoji: '🏡', price: 150, label: '개집 업그레이드' },
  fountain: { emoji: '⛲', price: 180, label: '분수' },
  pond: { emoji: '🪷', price: 250, label: '연못' },
  landmark: { emoji: '🏛️', price: 400, label: '공원 아치' },
}

export function tileLabel(type: TileType, species: Species): string {
  const cfg = SPECIES[species]
  if (type === 'path') return cfg.pathName
  if (type === 'homeUpgrade') return cfg.upgradeName
  if (type === 'landmark') return species === 'cat' ? '햇살 아치' : '공원 아치'
  return TILE_BASE[type].label
}

export function tileEmoji(type: TileType): string {
  return TILE_BASE[type].emoji
}

export function tilePrice(type: TileType): number {
  return TILE_BASE[type].price
}

export const QUEST_ORDER = ['weigh-food', 'snack-budget', 'walk', 'water', 'family-check'] as const
export type QuestId = (typeof QUEST_ORDER)[number]

export const QUESTS: Record<
  QuestId,
  { label: string; hint: string; box: ChainId | 'any'; emoji: string }
> = {
  'weigh-food': {
    label: '사료 저울로 재서 주기',
    hint: '눈대중 대신 저울로 한 번',
    box: 'food',
    emoji: '⚖️',
  },
  'snack-budget': {
    label: '간식 예산 안에서만 주기',
    hint: '구걸해도 잠깐 기다렸다가 칭찬해요',
    box: 'veg',
    emoji: '🥕',
  },
  walk: {
    label: '산책하기',
    hint: '20분 이상 천천히',
    box: 'move',
    emoji: '🐾',
  },
  water: {
    label: '물그릇 새로 갈아주기',
    hint: '수분은 다이어트의 절반',
    box: 'water',
    emoji: '💧',
  },
  'family-check': {
    label: '가족 중 누가 밥 줬는지 체크하기',
    hint: '중복 급여를 막는 하루 한 번',
    box: 'any',
    emoji: '👨‍👩‍👧',
  },
}

export const TAGS: Record<TagId, { label: string; emoji: string; notice: string; snackTip: string }> = {
  renal: {
    label: '신장·요산 결석 주의',
    emoji: '💧',
    notice:
      '퓨린·나트륨이 많은 간식은 피하고 물을 자주 권해 주세요. 처방식 여부는 수의사 처방을 먼저 따릅니다.',
    snackTip: '간식은 저퓨린·저나트륨 위주로, 닭가슴살도 양을 꼭 재서 주세요.',
  },
  joint: {
    label: '관절 주의',
    emoji: '🦴',
    notice: '감량 자체가 관절 부담을 줄여요. 계단·점프를 줄이고 산책은 짧게 여러 번 나눠 주세요.',
    snackTip: '간식은 체중 부담이 적은 저열량 채소 위주가 좋아요.',
  },
  endocrine: {
    label: '당뇨·내분비 주의',
    emoji: '🩺',
    notice: '식사 시간과 양을 일정하게 유지해 주세요. 인슐린 치료 중이면 감량 계획은 반드시 수의사와 정해요.',
    snackTip: '당분이 많은 간식은 피하고, 급여 시간을 규칙적으로 지켜 주세요.',
  },
  heart: {
    label: '심장·호흡 주의',
    emoji: '❤️',
    notice: '나트륨을 줄이고, 더운 날이나 언덕 산책은 쉬어 가며 짧게 해요.',
    snackTip: '짠 간식·육포는 피하고 담백한 간식으로 바꿔 주세요.',
  },
  senior: {
    label: '노령·기타 질환',
    emoji: '🌿',
    notice: '노령이거나 질환 치료 중이면 근육 손실을 조심해 주세요. 감량 속도는 수의사와 상의해요.',
    snackTip: '간식 양을 줄이되 단백질은 충분히, 급격한 절식은 피해 주세요.',
  },
}

export const TAG_ORDER: TagId[] = ['renal', 'joint', 'endocrine', 'heart', 'senior']

export const RESIDENTS: Record<Species, { name: string; emoji: string }[]> = {
  dog: [
    { name: '콩이', emoji: '🐕' },
    { name: '보리', emoji: '🐩' },
    { name: '호두', emoji: '🐕‍🦺' },
    { name: '단추', emoji: '🐶' },
    { name: '두부', emoji: '🦮' },
  ],
  cat: [
    { name: '말랑', emoji: '🐈' },
    { name: '모카', emoji: '🐈‍⬛' },
    { name: '치즈', emoji: '🐱' },
    { name: '솜이', emoji: '😺' },
  ],
}

/** 주문 사연은 요구 아이템(체인)과 맞춰 쓴다. */
export const ORDER_LINES: Record<ChainId, Record<Species, string[]>> = {
  food: {
    dog: ['공원 소풍 가려고 건강한 한 끼를 준비하고 있어요.', '오늘은 내 밥그릇이 딱 맞았으면 좋겠어요.'],
    cat: ['저녁 시간이 제일 기다려져요.', '밥그릇이 조금만 더 채워지면 좋겠어요.'],
  },
  veg: {
    dog: ['장 보러 갈 때 채소 바구니를 들고 갈래요.', '브로콜리가 들어간 간식이 궁금해요.'],
    cat: ['캣그라스 화분을 놓을 자리를 찾고 있어요.', '초록 잎사귀 냄새가 좋아요.'],
  },
  move: {
    dog: ['비 온 뒤 산책길 지도를 잃어버렸어요.', '새 산책 코스를 같이 만들어 볼래요?'],
    cat: ['사냥 놀이 코스를 그리고 있어요.', '깃털 낚싯대로 놀 시간이 기다려져요.'],
  },
  water: {
    dog: ['물그릇을 새로 놓을 자리를 찾고 있어요.', '산책하고 나면 물이 제일 좋아요.'],
    cat: ['흐르는 물을 한 번 마셔 보고 싶어요.', '물그릇이 자꾸 밀려서요.'],
  },
}

export const ECON = {
  startBowls: 50,
  startEnergy: 100,
  maxEnergy: 100,
  energyPerMin: 1 / 3,
  generatorCost: 5,
  generatorLevel2Chance: 0.08,
  waterSplashChance: 0.2,
  goldChance: 0.06,
  questBowls: 6,
  questEnergy: 10,
  questAllBonus: 10,
  streak3: 15,
  streak7: 40,
  orderLevel3: 15,
  orderLevel4: 30,
  orderComposite: 40,
  orderSameDayBonus: 5,
  practiceBowls: 5,
  rewardOrdersPerDay: 3,
  lengthBonus: 30,
  gateAchieve: 100,
  gateMaintain: 50,
  gateIncrease: 30,
  gateIntervalDays: 7,
  maintenanceIntervalDays: 30,
  startCells: 40,
  boardCols: 6,
  boardRows: 8,
  startRows: 6,
  rowsPerGate: 2,
  maxRows: 14,
}

export const STORAGE_KEY = 'daengnyang-diet:v1'
