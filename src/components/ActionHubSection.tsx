import { useEffect, useRef, useState } from 'react';
import { TIMELINE_STEPS } from '../data/hackathonData';
import { WinCard } from './WinCard';

interface ActionHubSectionProps {
  stats: { participants: number; teams: number; countries: number };
  reducedMotion: boolean;
  onSubmitClick: () => void;
  onFindTeammateClick: () => void;
}

function useCountUp(target: number, start: boolean, reducedMotion: boolean) {
  const [value, setValue] = useState(reducedMotion ? target : 0);

  useEffect(() => {
    if (!start || reducedMotion) {
      setValue(target);
      return;
    }
    let raf = 0;
    const duration = 1100;
    const from = Math.max(0, Math.floor(target * 0.25));
    const startedAt = performance.now();

    const tick = (now: number) => {
      const p = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, start, reducedMotion]);

  return value;
}

export function ActionHubSection({
  stats,
  reducedMotion,
  onSubmitClick,
  onFindTeammateClick,
}: ActionHubSectionProps) {
  const hubRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = hubRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const participantsCount = useCountUp(stats.participants, inView, reducedMotion);
  const teamsCount = useCountUp(stats.teams, inView, reducedMotion);
  const countriesCount = useCountUp(stats.countries, inView, reducedMotion);

  const statPills = [
    { label: 'PARTICIPANTS', value: participantsCount.toLocaleString() },
    { label: 'TEAMS', value: teamsCount.toLocaleString() },
    { label: 'COUNTRIES', value: countriesCount.toLocaleString() },
  ];

  return (
    <>
      {/* 1. Live Action Hub */}
      <section
        id="action-hub"
        ref={hubRef}
        className="w-full max-w-[1080px] mx-auto px-6 pt-24 pb-16 text-center"
      >
        <p className="eyebrow">LIVE ACTION HUB</p>
        <h2 className="section-h2 max-w-[760px] mx-auto">Build it. Then submit it.</h2>
        <p className="mt-5 max-w-[600px] mx-auto text-[19px] text-[var(--muted)] leading-relaxed">
          Submissions are open right now. Draft your project page early, match with teammates across
          time zones, and keep polishing until the final minute.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onSubmitClick}
            className="btn-sun px-8 py-4 text-[17px] leading-none whitespace-nowrap cursor-pointer"
          >
            Submit your project
          </button>
          <button
            type="button"
            onClick={onFindTeammateClick}
            className="btn-ink px-7 py-4 text-[17px] leading-none whitespace-nowrap cursor-pointer"
          >
            Find a teammate
          </button>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
          {statPills.map((pill) => (
            <div
              key={pill.label}
              className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-[var(--ink)] text-[var(--cream)] shadow-sm"
            >
              <span className="tabular-nums font-extrabold text-[20px] tracking-[-0.03em] text-[var(--sun)]">
                {pill.value}
              </span>
              <span className="font-mono-badge text-[11px] font-bold tracking-[0.18em] text-[var(--mist)]">
                {pill.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. What Happens Now */}
      <section id="timeline" className="w-full max-w-[1080px] mx-auto px-6 py-16">
        <div className="mb-10">
          <p className="eyebrow">WHAT HAPPENS NOW</p>
          <h2 className="section-h2">Three steps from spark to stage.</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {TIMELINE_STEPS.map((step) => {
            const isPast = step.status === 'past';
            const isActive = step.status === 'active';
            return (
              <WinCard
                key={step.phase}
                barLabel={step.barLabel}
                barTone={step.barTone}
                active={isActive}
                className={`flex flex-col h-full ${isPast ? 'opacity-50' : ''}`}
                bodyClassName="p-6 flex flex-col flex-1"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[13px] font-extrabold uppercase tracking-[0.18em] text-[var(--moss)]">
                    {step.phase}
                  </span>
                  <span className="font-mono-badge text-[11px] font-bold text-[var(--muted)]">
                    {step.windowLabel}
                  </span>
                </div>
                <h3 className="text-[24px] font-extrabold leading-tight text-[var(--ink)]">
                  {step.title}
                </h3>
                <p className="mt-3 text-[16px] text-[var(--muted)] leading-relaxed">
                  {step.description}
                </p>
                <ul className="mt-5 pt-4 border-t border-[var(--line)] space-y-2 text-[15px] text-[var(--ink)]">
                  {step.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 w-1.5 h-1.5 rounded-full bg-[var(--moss)] shrink-0"
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </WinCard>
            );
          })}
        </div>
      </section>
    </>
  );
}
