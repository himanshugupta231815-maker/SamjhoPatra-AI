import { useState } from 'react';
import { FAQ_ITEMS } from '../data/hackathonData';
import { WinCard } from './WinCard';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="w-full max-w-[1080px] mx-auto px-6 py-20">
      <div className="max-w-[760px] mx-auto">
        <div className="text-center mb-10">
          <p className="eyebrow">FAQ</p>
          <h2 className="section-h2">Common questions, straight answers.</h2>
        </div>

        <WinCard barLabel="QUESTIONS · RYZE 2026" barTone="mist" hoverLift={false} bodyClassName="p-0">
          <div className="divide-y divide-[var(--line)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[var(--cream)]/60 transition-colors cursor-pointer"
                  >
                    <span className="text-[18px] sm:text-[19px] font-extrabold text-[var(--ink)] leading-snug">
                      {item.q}
                    </span>

                    {/* Animated + to − rotating cross icon */}
                    <span
                      aria-hidden="true"
                      className="relative w-7 h-7 rounded-full border border-[var(--line)] bg-[var(--cream)] shrink-0 grid place-items-center"
                    >
                      <span className="block w-3.5 h-[2px] bg-[var(--ink)] rounded-full transition-transform duration-200" />
                      <span
                        className={`block absolute w-3.5 h-[2px] bg-[var(--ink)] rounded-full transition-transform duration-250 ease-out ${
                          isOpen ? 'rotate-0 opacity-0' : 'rotate-90 opacity-100'
                        }`}
                      />
                    </span>
                  </button>

                  <div className="faq-body-wrap" data-open={isOpen ? 'true' : 'false'}>
                    <div className="faq-body-inner">
                      <p className="px-6 pb-6 text-[16px] text-[var(--muted)] leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </WinCard>
      </div>
    </section>
  );
}
