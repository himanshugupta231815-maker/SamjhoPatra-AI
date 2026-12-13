import { useEffect, useState } from 'react';
import { NAV_SECTIONS } from '../data/hackathonData';

interface FooterAndNavProps {
  onRegisterClick: () => void;
  onContactClick: () => void;
}

export function FooterAndNav({ onRegisterClick, onContactClick }: FooterAndNavProps) {
  const [activeId, setActiveId] = useState<string>(NAV_SECTIONS[0].id);

  useEffect(() => {
    const elements = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0, 0.25, 0.5],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* Footer */}
      <footer className="relative z-[2] bg-[var(--ink)] text-[var(--cream)] pt-20 pb-[130px] mt-16 overflow-hidden">
        <div className="w-full max-w-[1080px] mx-auto px-6">
          {/* Top CTA + Contact links */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-10 items-end pb-14 border-b border-[rgba(243,240,232,0.14)]">
            <div>
              <p className="font-mono-badge text-[12px] font-bold uppercase tracking-[0.22em] text-[var(--sage)] mb-3">
                RYZE HACKS 2026
              </p>
              <h2 className="text-[clamp(32px,4.5vw,52px)] font-extrabold leading-[1.04] tracking-[-0.05em] text-[var(--cream)] max-w-[560px]">
                Ready to make something that outlives the weekend?
              </h2>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="btn-sun px-7 py-3.5 text-[16px] cursor-pointer"
                >
                  Register free
                </button>
                <button
                  type="button"
                  onClick={onContactClick}
                  className="px-6 py-3.5 rounded-full border border-[rgba(243,240,232,0.26)] text-[15px] font-bold text-[var(--cream)] hover:bg-[rgba(243,240,232,0.08)] cursor-pointer"
                >
                  Contact organizers
                </button>
              </div>
            </div>

            <div className="flex flex-wrap md:flex-col gap-3 text-[15px] font-bold text-[var(--mist)]">
              <a href="#schedule" className="hover:text-[var(--sun)] transition-colors">
                Schedule &amp; Rules
              </a>
              <a href="#tracks" className="hover:text-[var(--sun)] transition-colors">
                Build Tracks
              </a>
              <a href="#prizes" className="hover:text-[var(--sun)] transition-colors">
                Prizes &amp; Grants
              </a>
              <a href="#faq" className="hover:text-[var(--sun)] transition-colors">
                FAQ &amp; Eligibility
              </a>
              <a
                href="mailto:hello@ryzeapp.org"
                className="hover:text-[var(--sun)] transition-colors"
              >
                hello@ryzeapp.org
              </a>
            </div>
          </div>

          {/* Massive Full-Width Striped RYZE HACKS Display Wordmark */}
          <div className="py-10 sm:py-14 flex justify-center overflow-hidden">
            <div className="footer-wordmark-striped text-center w-full" aria-hidden="true">
              RYZE HACKS
            </div>
          </div>

          {/* Legal Bar */}
          <div className="pt-6 border-t border-[rgba(243,240,232,0.12)] flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[var(--sage)]">
            <p>© 2026 Ryze Foundation. Built for student makers everywhere.</p>
            <div className="flex items-center gap-6">
              <a href="#faq" className="hover:text-[var(--cream)]">
                Code of Conduct
              </a>
              <a href="#faq" className="hover:text-[var(--cream)]">
                Privacy
              </a>
              <a href="#hero" className="hover:text-[var(--cream)]">
                Back to top ↑
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Bottom Nav Pill */}
      <nav
        aria-label="Page section navigation"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-24px)]"
      >
        <div className="bottom-nav-pill rounded-full px-2 py-1.5 flex items-center gap-1 sm:gap-1.5">
          <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar max-w-[66vw] sm:max-w-none">
            {NAV_SECTIONS.map((item) => {
              const active = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={active ? 'location' : undefined}
                  className={`px-3 sm:px-3.5 py-2 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--cream)] text-[var(--ink)]'
                      : 'text-[var(--mist)] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onRegisterClick}
            className="btn-sun px-4 sm:px-5 py-2 text-[13px] leading-none whitespace-nowrap shrink-0 cursor-pointer ml-1"
          >
            Register
          </button>
        </div>
      </nav>
    </>
  );
}
