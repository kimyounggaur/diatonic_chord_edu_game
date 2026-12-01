export type AssetCategory = 'characters' | 'buildings' | 'objects' | 'backgrounds' | 'ui';
export interface Asset { id: string; name: string; category: AssetCategory; png: string; model: string }
const definitions: Omit<Asset, 'png' | 'model'>[] = [
  {
    "id": "characters/01_lumi",
    "name": "루미",
    "category": "characters"
  },
  {
    "id": "characters/02_terti",
    "name": "테르티",
    "category": "characters"
  },
  {
    "id": "characters/03_cento",
    "name": "센토",
    "category": "characters"
  },
  {
    "id": "characters/04_roma",
    "name": "로마",
    "category": "characters"
  },
  {
    "id": "characters/05_domina",
    "name": "도미나",
    "category": "characters"
  },
  {
    "id": "characters/06_apprentice",
    "name": "견습 코드 크래프터",
    "category": "characters"
  },
  {
    "id": "characters/07_harmony_friend",
    "name": "화음 친구",
    "category": "characters"
  },
  {
    "id": "buildings/01_harmony_tower",
    "name": "화성 탑",
    "category": "buildings"
  },
  {
    "id": "buildings/02_key_signature_gate",
    "name": "조표 문",
    "category": "buildings"
  },
  {
    "id": "buildings/03_thirds_laboratory",
    "name": "3도 연구소",
    "category": "buildings"
  },
  {
    "id": "buildings/04_roman_library",
    "name": "로마 숫자 도서관",
    "category": "buildings"
  },
  {
    "id": "buildings/05_dominant_sanctuary",
    "name": "도미넌트 성소",
    "category": "buildings"
  },
  {
    "id": "buildings/06_function_bridge",
    "name": "기능 다리",
    "category": "buildings"
  },
  {
    "id": "buildings/07_chord_quality_station",
    "name": "화음 품질 감정소",
    "category": "buildings"
  },
  {
    "id": "objects/01_diatonic_core",
    "name": "다이아토닉 코어",
    "category": "objects"
  },
  {
    "id": "objects/02_scale_fragment",
    "name": "음계 조각",
    "category": "objects"
  },
  {
    "id": "objects/03_semitone_orb",
    "name": "반음 구슬",
    "category": "objects"
  },
  {
    "id": "objects/04_triad_block",
    "name": "3화음 블록",
    "category": "objects"
  },
  {
    "id": "objects/05_reward_chest",
    "name": "보상 상자",
    "category": "objects"
  },
  {
    "id": "objects/06_wayfinding_sign",
    "name": "길안내 표지판",
    "category": "objects"
  },
  {
    "id": "objects/07_harmony_key",
    "name": "화음 열쇠",
    "category": "objects"
  },
  {
    "id": "objects/08_quality_seal",
    "name": "품질 인장",
    "category": "objects"
  },
  {
    "id": "objects/09_music_scroll",
    "name": "악보 두루마리",
    "category": "objects"
  },
  {
    "id": "objects/10_core_pedestal",
    "name": "코어 받침대",
    "category": "objects"
  },
  {
    "id": "backgrounds/moon_cavern_background",
    "name": "달 동굴",
    "category": "backgrounds"
  },
  {
    "id": "backgrounds/sun_city_background",
    "name": "태양 도시",
    "category": "backgrounds"
  },
  {
    "id": "backgrounds/tonterra_sanctuary_background",
    "name": "톤테라 중앙 성소",
    "category": "backgrounds"
  },
  {
    "id": "ui/button_primary",
    "name": "기본 버튼",
    "category": "ui"
  },
  {
    "id": "ui/button_secondary",
    "name": "보조 버튼",
    "category": "ui"
  },
  {
    "id": "ui/dialog_panel",
    "name": "대화 패널",
    "category": "ui"
  },
  {
    "id": "ui/header_plaque",
    "name": "헤더 장식",
    "category": "ui"
  },
  {
    "id": "ui/item_slot",
    "name": "아이템 슬롯",
    "category": "ui"
  },
  {
    "id": "ui/medal_badge",
    "name": "보상 배지",
    "category": "ui"
  },
  {
    "id": "ui/progress_fill",
    "name": "진행 바 채움",
    "category": "ui"
  },
  {
    "id": "ui/progress_track",
    "name": "진행 바 바탕",
    "category": "ui"
  },
  {
    "id": "ui/quest_panel",
    "name": "퀘스트 패널",
    "category": "ui"
  }
];
export const ASSETS: Asset[] = definitions.map(asset => ({ ...asset, png: `/assets/3d/${asset.id}.png`, model: `/assets/3d/${asset.id}.glb` }));
const BY_ID = new Map(ASSETS.map(asset => [asset.id, asset]));
export function getAsset(id: string): Asset {
  const asset = BY_ID.get(id);
  if (!asset) throw new Error(`Unknown Tonterra asset: ${id}`);
  return asset;
}
const NPCS: Record<string, string> = { '루미': '01_lumi', '테르티': '02_terti', '센토': '03_cento', '로마': '04_roma', '도미나': '05_domina', '화음 친구': '07_harmony_friend' };
export function getNpcAsset(name?: string): Asset {
  return getAsset(`characters/${NPCS[name || '루미'] || '01_lumi'}`);
}
const STAGES: Record<string, [string, string, string]> = {
  scale: ['02_key_signature_gate', '루미', '02_scale_fragment'],
  stack: ['03_thirds_laboratory', '테르티', '04_triad_block'],
  quality: ['07_chord_quality_station', '센토', '03_semitone_orb'],
  roman: ['04_roman_library', '로마', '09_music_scroll'],
  function: ['06_function_bridge', '루미', '06_wayfinding_sign'],
  progression: ['05_dominant_sanctuary', '도미나', '01_diatonic_core'],
  relative: ['01_harmony_tower', '루미', '10_core_pedestal'],
};
export function getStageArt(templateId: string) {
  const [building, npc, object] = STAGES[templateId] || STAGES.scale;
  return { building: getAsset(`buildings/${building}`), character: getNpcAsset(npc), object: getAsset(`objects/${object}`) };
}
