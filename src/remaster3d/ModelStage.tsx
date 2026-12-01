import { useEffect, useRef, useState } from 'react';
import { getAsset } from './assets';
import type { ModelView } from './modelRenderer';
import './model.css';

export default function ModelStage({ assetId, interactive = false, className = '', reducedMotion = false }: {
  assetId: string; interactive?: boolean; className?: string; reducedMotion?: boolean;
}) {
  const asset = getAsset(assetId);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<ModelView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    let started = false;
    let failed = false;
    let current: ModelView | null = null;
    setState('loading');
    const fail = () => {
      failed = true;
      current?.dispose();
      if (view.current === current) view.current = null;
      if (!cancelled) setState('fallback');
    };
    const start = async () => {
      if (started || cancelled) return;
      started = true;
      try {
        const { createModelView } = await import('./modelRenderer');
        if (cancelled) return;
        current = createModelView(element, asset.model, interactive, fail);
        if (failed || cancelled) { current.dispose(); return; }
        view.current = current;
        await current.ready;
        if (!cancelled && !failed) setState('ready');
      } catch { fail(); }
    };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void start(); }
    }, { rootMargin: '80px' });
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
      current?.dispose();
      if (view.current === current) view.current = null;
    };
  }, [asset.model, interactive]);
  return <div className={`model-stage ${interactive ? 'is-interactive' : ''} ${className}`} data-model-state={state} data-asset={assetId} data-motion={reducedMotion ? 'reduce' : 'full'}>
    <img className="model-poster" src={asset.png} alt={asset.name} draggable={false} />
    <div className="model-viewport" ref={host} />
    {interactive && <div className="model-toolbar">
      {state === 'ready' ? <>
        <span>드래그해서 둘러보기</span>
        <div><button aria-label="왼쪽으로 회전" onClick={() => view.current?.turn(-1)}>↶</button><button aria-label="오른쪽으로 회전" onClick={() => view.current?.turn(1)}>↷</button><button aria-label="모델 축소" onClick={() => view.current?.zoom(-1)}>−</button><button aria-label="모델 확대" onClick={() => view.current?.zoom(1)}>+</button><button aria-label="처음 시점으로" onClick={() => view.current?.reset()}>⌂</button></div>
      </> : <span role="status">{state === 'loading' ? '입체 모형을 불러오고 있어요' : '그림으로 감상하기'}</span>}
    </div>}
  </div>;
}
