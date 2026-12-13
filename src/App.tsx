import { useEffect, useMemo, useState } from 'react';
import { IntroCurtain } from './components/IntroCurtain';
import { ThreeScene } from './components/ThreeScene';
import { SamjhoApp } from './components/SamjhoApp';

export default function App() {
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const skipIntro = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return reducedMotion || new URLSearchParams(window.location.search).get('autostart') === '1';
  }, [reducedMotion]);
  const [sceneOpacity, setSceneOpacity] = useState(skipIntro ? 1 : 0);
  const [introDone, setIntroDone] = useState(skipIntro);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return <div className="relative min-h-screen bg-[var(--cream)] text-[var(--ink)]" data-intro-done={introDone ? 'true' : 'false'}>
    <div aria-hidden="true" className="hero-bg relative z-0 h-[100svh] w-full" />
    <ThreeScene opacity={sceneOpacity} reducedMotion={reducedMotion} />
    <IntroCurtain skip={skipIntro} onRevealChange={setSceneOpacity} onComplete={() => setIntroDone(true)} />
    <main className="relative z-[2] -mt-[100svh]"><SamjhoApp reducedMotion={reducedMotion} /></main>
  </div>;
}
