import { useEffect, useState } from 'react';
import { computeCountdown, type CountdownParts } from '../utils/hackathonLogic';

interface HeroSectionProps {
  deadlineMs: number;
  onRegisterClick: () => void;
}

export function HeroSection({ deadlineMs, onRegisterClick }: HeroSectionProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(deadlineMs, Date.now()),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(deadlineMs, Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, [deadlineMs]);

  const tiles = [
    { label: 'Days', value: String(countdown.days).padStart(2, '0') },
    { label: 'Hours', value: String(countdown.hours).padStart(2, '0') },
    { label: 'Min', value: String(countdown.minutes).padStart(2, '0') },
    { label: 'Sec', value: String(countdown.seconds).padStart(2, '0') },
  ];

  return (
    <section
      id="hero"
      className="relative z-[2] min-h-[100svh] flex flex-col justify-between px-6 sm:px-10 pt-6 pb-24 sm:pb-24 cursor-grab active:cursor-grabbing select-none"
    >
      {/* Top Header Bar: Wordmark left, sun-yellow pill Register button right */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-6">
        <a
          href="#hero"
          className="inline-flex items-center gap-2.5 text-[#F3F0E8] font-extrabold text-[22px] tracking-[-0.04em] whitespace-nowrap shrink-0"
        >
          <span
            aria-hidden="true"
            className="inline-grid place-items-center w-8 h-8 rounded-[9px] bg-[#EDD46A] text-[#1B2420] text-[15px] font-extrabold"
          >
            R
          </span>
          <span>ryze hacks</span>
        </a>

        <button
          type="button"
          onClick={onRegisterClick}
          className="btn-sun px-6 py-2.5 text-[15px] leading-none whitespace-nowrap shrink-0 cursor-pointer"
        >
          Register
        </button>
      </header>

      {/* Semantic H1 for screen readers & SEO (visually rendered in 3D WebGL extruded layers) */}
      <h1 className="sr-only">Build something that is yours.</h1>

      {/* Bottom Center Overlay: Frosted pill label + 4 countdown tiles + event date strip */}
      <div className="w-full max-w-[640px] mx-auto flex flex-col items-center text-center mt-auto pt-44 sm:pt-56">
        <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-[rgba(23,37,34,0.78)] border border-[rgba(214,224,200,0.18)] text-[#D6E0C8] font-mono-badge text-[11px] font-bold tracking-[0.2em] uppercase mb-3.5">
          SUBMISSIONS CLOSE IN
        </div>

        <div
          className="grid grid-cols-4 gap-2.5 sm:gap-3.5 w-full max-w-[460px]"
          aria-label="Submissions countdown"
        >
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="countdown-tile rounded-[16px] py-3.5 sm:py-4 px-2 flex flex-col items-center justify-center"
            >
              <span className="tabular-nums text-[#F3F0E8] font-extrabold text-[30px] sm:text-[40px] leading-none tracking-[-0.04em]">
                {tile.value}
              </span>
              <span className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#A9C0A0]">
                {tile.label}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.24em] text-[#A9C0A0]">
          MAY 1 – MAY 8, 2026 &nbsp;·&nbsp; WORLDWIDE &amp; ONLINE &nbsp;·&nbsp; AGES 13–24
        </p>
      </div>
    </section>
  );
}
