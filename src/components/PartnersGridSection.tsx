import { useEffect, useRef, useState } from 'react';
import { PARTNERS, type PartnerItem } from '../data/hackathonData';

interface PartnersGridSectionProps {
  onPartnerInquiry: () => void;
}

interface ConnectorLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function PartnerMark({ mark }: { mark: PartnerItem['mark'] }) {
  switch (mark) {
    case 'prism':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
          <polygon points="20,6 35,33 5,33" fill="#1B2420" />
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
          <rect x="7" y="7" width="11" height="11" rx="3" fill="#1B2420" />
          <rect x="22" y="7" width="11" height="11" rx="5.5" fill="#3F5A48" />
          <rect x="7" y="22" width="11" height="11" rx="5.5" fill="#EDD46A" stroke="#1B2420" strokeWidth="2" />
          <rect x="22" y="22" width="11" height="11" rx="3" fill="#A9C0A0" />
        </svg>
      );
    case 'orbit':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
          <circle cx="20" cy="20" r="13" fill="none" stroke="#1B2420" strokeWidth="3.5" />
          <line x1="9" y1="27" x2="29" y2="11" stroke="#3F5A48" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'monolith':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
          <rect x="8" y="8" width="24" height="24" rx="5" fill="none" stroke="#1B2420" strokeWidth="3.5" />
          <circle cx="20" cy="20" r="5" fill="#EDD46A" stroke="#1B2420" strokeWidth="2.5" />
        </svg>
      );
    case 'spark':
      return (
        <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
          <path
            d="M20 5 L24 16 L35 20 L24 24 L20 35 L16 24 L5 20 L16 16 Z"
            fill="#1B2420"
          />
        </svg>
      );
  }
}

export function PartnersGridSection({ onPartnerInquiry }: PartnersGridSectionProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const computeConnections = () => {
      const container = containerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();
      setSvgSize({ w: cRect.width, h: cRect.height });

      const boxes = cardRefs.current
        .map((el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            left: r.left - cRect.left,
            right: r.right - cRect.left,
            top: r.top - cRect.top,
            bottom: r.bottom - cRect.top,
            cx: r.left - cRect.left + r.width / 2,
            cy: r.top - cRect.top + r.height / 2,
          };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null);

      const nextLines: ConnectorLine[] = [];
      // Connect adjacent columns in same row and adjacent rows in same column
      for (let i = 0; i < boxes.length; i++) {
        const a = boxes[i];
        // Right neighbor
        const rightNeighbor = boxes.find(
          (b, j) => j !== i && b.left > a.right - 2 && b.left - a.right < 90 && Math.abs(b.cy - a.cy) < 90,
        );
        if (rightNeighbor) {
          nextLines.push({
            x1: a.right,
            y1: a.cy,
            x2: rightNeighbor.left,
            y2: rightNeighbor.cy,
          });
        }
        // Bottom neighbor
        const bottomNeighbor = boxes.find(
          (b, j) => j !== i && b.top > a.bottom - 2 && b.top - a.bottom < 120 && Math.abs(b.cx - a.cx) < 80,
        );
        if (bottomNeighbor) {
          nextLines.push({
            x1: a.cx,
            y1: a.bottom,
            x2: bottomNeighbor.cx,
            y2: bottomNeighbor.top,
          });
        }
      }

      setLines(nextLines);
    };

    computeConnections();
    const ro = new ResizeObserver(computeConnections);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', computeConnections);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', computeConnections);
    };
  }, []);

  return (
    <section id="partners" className="w-full max-w-[1080px] mx-auto px-6 py-20">
      <div className="mb-10">
        <p className="eyebrow">PARTNERS</p>
        <h2 className="section-h2">Backed by teams who care about craft.</h2>
      </div>

      <div ref={containerRef} className="relative">
        {/* Dynamic SVG Connection Overlay */}
        {svgSize.w > 0 && (
          <svg
            aria-hidden="true"
            width={svgSize.w}
            height={svgSize.h}
            className="pointer-events-none absolute inset-0 z-0 overflow-visible"
          >
            {lines.map((line, idx) => (
              <g key={idx}>
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke="rgba(27, 36, 32, 0.28)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={line.x1}
                  cy={line.y1}
                  r="4"
                  fill="#F3F0E8"
                  stroke="#1B2420"
                  strokeWidth="1.5"
                />
                <circle
                  cx={line.x2}
                  cy={line.y2}
                  r="4"
                  fill="#F3F0E8"
                  stroke="#1B2420"
                  strokeWidth="1.5"
                />
              </g>
            ))}
          </svg>
        )}

        {/* 3-Column Staggered Grid */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          {PARTNERS.map((partner, idx) => {
            const staggerClass = idx % 3 === 1 ? 'md:mt-7' : idx % 3 === 2 ? 'md:mt-3' : '';
            return (
              <div
                key={partner.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                className={`win win-hover ${staggerClass}`}
              >
                <div className={`bar bar-${partner.barTone}`}>
                  <div className="bar-dots" aria-hidden="true">
                    <span className="bar-dot" />
                    <span className="bar-dot" />
                    <span className="bar-dot" />
                  </div>
                  <span className="bar-label">{partner.tier}</span>
                </div>
                <div className="p-6 flex flex-col gap-3">
                  <div className="flex items-center gap-3.5">
                    <PartnerMark mark={partner.mark} />
                    <span className="text-[24px] font-extrabold tracking-[-0.04em] text-[var(--ink)]">
                      {partner.name}
                    </span>
                  </div>
                  <p className="text-[15px] text-[var(--muted)]">{partner.tagline}</p>
                </div>
              </div>
            );
          })}

          {/* Dashed "Want to partner?" Card */}
          <div
            ref={(el) => {
              cardRefs.current[PARTNERS.length] = el;
            }}
            className="md:mt-3 rounded-[18px] border-2 border-dashed border-[rgba(27,36,32,0.28)] bg-[rgba(251,250,246,0.65)] p-6 flex flex-col justify-between min-h-[156px]"
          >
            <div>
              <span className="font-mono-badge text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--moss)]">
                OPEN SLOT · 2026
              </span>
              <h3 className="mt-2 text-[22px] font-extrabold text-[var(--ink)]">
                Want to partner?
              </h3>
              <p className="mt-1.5 text-[15px] text-[var(--muted)]">
                Fund a track grant, provide student credits, or judge demo day.
              </p>
            </div>
            <button
              type="button"
              onClick={onPartnerInquiry}
              className="mt-4 self-start btn-ink px-5 py-2 text-[14px] cursor-pointer"
            >
              Get in touch →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
