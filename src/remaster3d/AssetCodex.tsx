import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useGameStore } from '../storage/store';
import { ASSETS, getAsset } from './assets';
import ModelStage from './ModelStage';
import './AssetCodex.css';

const CATEGORIES = [
  { id: 'characters', label: '동료' },
  { id: 'buildings', label: '건물·시설' },
  { id: 'objects', label: '소품' },
  { id: 'backgrounds', label: '지역' },
  { id: 'ui', label: '장식' },
] as const;

type Category = (typeof CATEGORIES)[number]['id'];

const ASSET_DESCRIPTIONS: Record<string, string> = {
  'characters/01_lumi': '답을 찾을 수 있도록 한 단계씩 안내하는 요정이에요.',
  'characters/02_terti': '음계에서 하나씩 건너뛰어 1·3·5를 쌓는 연구 로봇이에요.',
  'characters/03_cento': '두 3도의 반음 수를 세며 화음의 품질을 함께 살펴봐요.',
  'characters/04_roma': '도수와 화음의 품질을 로마 숫자로 기록해요.',
  'characters/05_domina': '화음의 긴장과 해결을 이해하도록 도와주는 수호자예요.',
  'characters/06_apprentice': '음계 조각을 모으고 화음 탑을 복원하는 나의 모습이에요.',
  'characters/07_harmony_friend': '작은 발견과 새로운 도전을 응원하는 화음 친구예요.',
  'buildings/01_harmony_tower': '장조와 상대단조의 공통점과 차이를 살펴보는 화성 탑이에요.',
  'buildings/02_key_signature_gate': '조표를 확인하고 일곱 음을 준비하는 왕국의 문이에요.',
  'buildings/03_thirds_laboratory': '루트에서 하나씩 건너뛰어 세 음을 쌓아 보세요.',
  'buildings/04_roman_library': '대문자와 소문자, 작은 원에 담긴 화음의 뜻을 찾아보세요.',
  'buildings/05_dominant_sanctuary': '네 화음을 이어 연주하며 긴장이 해결되는 흐름을 들어요.',
  'buildings/06_function_bridge': '토닉·프리도미넌트·도미넌트의 역할을 이어 주는 다리예요.',
  'buildings/07_chord_quality_station': '두 3도의 반음 수로 장·단·감·증화음을 구별해요.',
  'objects/01_diatonic_core': '톤테라의 화음을 이어 주는 중심 코어예요.',
  'objects/02_scale_fragment': '일곱 음을 모아 음계를 완성해 보세요.',
  'objects/03_semitone_orb': '음 사이의 거리를 하나씩 세어 보는 반음 구슬이에요.',
  'objects/04_triad_block': '루트·3음·5음의 세 층으로 화음을 쌓아요.',
  'objects/05_reward_chest': '한 단계를 복원한 기쁨을 담은 보물상자예요.',
  'objects/06_wayfinding_sign': '화음의 역할을 따라 다음 길을 찾아보세요.',
  'objects/07_harmony_key': '새로운 화음을 발견하는 모험의 열쇠예요.',
  'objects/08_quality_seal': '반음 간격을 확인하고 화음의 품질을 기록해요.',
  'objects/09_music_scroll': '발견한 화음과 로마 숫자를 남기는 두루마리예요.',
  'objects/10_core_pedestal': '코어를 받치고 복원된 화음을 모으는 자리예요.',
  'backgrounds/moon_cavern_background': '상대단조의 중심음을 찾아 달 동굴을 탐험해요.',
  'backgrounds/sun_city_background': '장조의 일곱 음으로 태양 도시의 화음을 복원해요.',
  'backgrounds/tonterra_sanctuary_background': '왕국의 화음이 모이는 중앙 코어 성소예요.',
  'ui/button_primary': '모험을 시작하고 다음 단계로 나아가는 표식이에요.',
  'ui/button_secondary': '듣기와 도움을 찾을 때 사용하는 보조 표식이에요.',
  'ui/dialog_panel': '동료의 안내와 대화를 담는 왕국의 안내판이에요.',
  'ui/header_plaque': '현재 머무는 장소를 알려 주는 명패예요.',
  'ui/item_slot': '새로 발견한 음과 보물을 담는 자리예요.',
  'ui/medal_badge': '차근차근 발견한 것을 기념하는 별 배지예요.',
  'ui/progress_fill': '조금씩 복원되는 여정을 청록빛으로 보여 줘요.',
  'ui/progress_track': '모험이 얼마나 진행됐는지 보여 주는 길이에요.',
  'ui/quest_panel': '이번 임무의 목표를 살펴보는 안내판이에요.',
};

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export default function AssetCodex({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const descriptionId = useId();
  const tabsId = useId();
  const [category, setCategory] = useState<Category>('characters');
  const [selectedId, setSelectedId] = useState(() => ASSETS.find(asset => asset.category === 'characters')?.id || ASSETS[0].id);
  const reducedMotion = useGameStore(state => state.settings.reducedMotion);
  const dialog = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const thumbnails = useRef<HTMLDivElement>(null);
  const categoryButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const close = useRef(onClose);
  close.current = onClose;

  const items = ASSETS.filter(asset => asset.category === category);
  const selected = getAsset(selectedId);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();

    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog.current) return;
      const controls = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(control => control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) {
        event.preventDefault();
        dialog.current.focus();
        return;
      }
      const focusInside = dialog.current.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || !focusInside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !focusInside)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  const changeCategory = (next: Category) => {
    const first = ASSETS.find(asset => asset.category === next);
    if (!first) return;
    setCategory(next);
    setSelectedId(first.id);
    thumbnails.current?.scrollTo({ top: 0 });
  };

  const moveCategory = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % CATEGORIES.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + CATEGORIES.length) % CATEGORIES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = CATEGORIES.length - 1;
    else return;
    event.preventDefault();
    changeCategory(CATEGORIES[next].id);
    categoryButtons.current[next]?.focus();
  };

  return (
    <div className="asset-codex-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="asset-codex" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <header className="asset-codex-header">
          <div>
            <h2 id={titleId}>왕국 도감</h2>
            <p id={descriptionId}>동료와 보물을 골라 자세히 살펴보세요.</p>
          </div>
          <button ref={closeButton} className="asset-codex-close" type="button" aria-label="왕국 도감 닫기" onClick={onClose}>×</button>
        </header>

        <div className="asset-codex-tabs" role="tablist" aria-label="왕국 도감 종류">
          {CATEGORIES.map((item, index) => (
            <button
              key={item.id}
              ref={element => { categoryButtons.current[index] = element; }}
              type="button"
              role="tab"
              id={`${tabsId}-${item.id}`}
              aria-controls={`${tabsId}-content`}
              aria-selected={category === item.id}
              tabIndex={category === item.id ? 0 : -1}
              onClick={() => changeCategory(item.id)}
              onKeyDown={event => moveCategory(event, index)}
            >{item.label}</button>
          ))}
        </div>

        <div className="asset-codex-content" role="tabpanel" id={`${tabsId}-content`} aria-labelledby={`${tabsId}-${category}`}>
          <div className="asset-codex-preview">
            <ModelStage key={selected.id} assetId={selected.id} interactive reducedMotion={reducedMotion} className="asset-codex-model" />
            <div className="asset-codex-caption" aria-live="polite">
              <h3>{selected.name}</h3>
              <p>{ASSET_DESCRIPTIONS[selected.id]}</p>
            </div>
          </div>
          <div className="asset-codex-thumbnails" ref={thumbnails} aria-label={`${CATEGORIES.find(item => item.id === category)?.label} 목록`}>
            {items.map(asset => (
              <button
                type="button"
                key={asset.id}
                className={selectedId === asset.id ? 'is-selected' : undefined}
                aria-pressed={selectedId === asset.id}
                onClick={() => setSelectedId(asset.id)}
              >
                <img src={asset.png} alt="" loading="lazy" decoding="async" />
                <span>{asset.name}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
