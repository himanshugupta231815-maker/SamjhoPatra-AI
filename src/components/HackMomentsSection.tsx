import { useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { HACK_MAP_TILES } from '../data/hackathonData';
import {
  filterMoments,
  splitOdometerDigits,
  type HackMoment,
  type MomentCategory,
  type MomentMode,
} from '../utils/hackathonLogic';
import { DarkroomShareModal } from './DarkroomShareModal';
import { WinCard } from './WinCard';

interface HackMomentsSectionProps {
  moments: HackMoment[];
  totalMomentCount: number;
  onAddMoment: (moment: HackMoment) => void;
}

const CATEGORY_PILLS: { id: MomentCategory; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Building', label: '🛠️ Building' },
  { id: 'Selfie', label: '🤳 Selfie' },
  { id: 'Setup', label: '💻 Setup' },
  { id: 'Fun', label: '🎉 Fun' },
];

const MODES: MomentMode[] = ['Everyone', 'Solo', 'Teams'];

const TAPE_BG: Record<HackMoment['tapeTone'], string> = {
  butter: 'rgba(244, 230, 166, 0.82)',
  mist: 'rgba(214, 224, 200, 0.84)',
  clay: 'rgba(240, 213, 200, 0.85)',
  sage: 'rgba(169, 192, 160, 0.8)',
};

function OdometerCounter({ value }: { value: number }) {
  const digits = splitOdometerDigits(value, 4);
  return (
    <div
      className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--cream)] shadow-md"
      aria-label={`${value} hack moments shared`}
    >
      <div className="flex items-center gap-1" aria-hidden="true">
        {digits.map((digit, idx) => (
          <span
            key={idx}
            className="relative inline-block w-[22px] h-[30px] overflow-hidden rounded-[6px] bg-[#2A3B31] border border-[rgba(214,224,200,0.18)]"
          >
            <span
              className="odometer-strip flex flex-col items-center tabular-nums font-extrabold text-[19px] leading-[30px] text-[var(--sun)]"
              style={{ transform: `translateY(-${digit * 30}px)` }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className="h-[30px] leading-[30px]">
                  {n}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>
      <span className="font-mono-badge text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mist)]">
        MOMENTS SHARED
      </span>
    </div>
  );
}

export function HackMomentsSection({
  moments,
  totalMomentCount,
  onAddMoment,
}: HackMomentsSectionProps) {
  const [category, setCategory] = useState<MomentCategory>('All');
  const [mode, setMode] = useState<MomentMode>('Everyone');
  const [query, setQuery] = useState('');
  const [activeCountry, setActiveCountry] = useState<string | null>(null);
  const [darkroomOpen, setDarkroomOpen] = useState(false);
  const [cameraFlash, setCameraFlash] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const touchStartX = useRef<number | null>(null);

  const filteredMoments = useMemo(() => {
    const base = filterMoments(moments, { category, mode, query });
    if (!activeCountry) return base;
    return base.filter((m) => m.countryName === activeCountry);
  }, [moments, category, mode, query, activeCountry]);

  const motd = useMemo(
    () => moments.find((m) => m.featured) || moments[0],
    [moments],
  );

  const maxTileMoments = Math.max(...HACK_MAP_TILES.map((t) => t.moments), 1);

  const handleCameraMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 18, ry: nx * 22 });
  };

  const handleCameraClick = () => {
    setCameraFlash(true);
    window.setTimeout(() => {
      setCameraFlash(false);
      setDarkroomOpen(true);
    }, 260);
  };

  // Lightbox keyboard navigation
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filteredMoments.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + filteredMoments.length) % filteredMoments.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredMoments.length]);

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current === null || lightboxIdx === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    if (Math.abs(dx) > 45) {
      if (dx < 0) {
        setLightboxIdx((lightboxIdx + 1) % filteredMoments.length);
      } else {
        setLightboxIdx((lightboxIdx - 1 + filteredMoments.length) % filteredMoments.length);
      }
    }
    touchStartX.current = null;
  };

  const activeLightboxMoment =
    lightboxIdx !== null ? filteredMoments[lightboxIdx] ?? null : null;

  const modeIndex = MODES.indexOf(mode);

  return (
    <section id="moments" className="w-full max-w-[1080px] mx-auto px-6 py-20">
      {/* Split Header: Copy + Odometer left, 3D-tilting Camera CTA right */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10 items-center mb-12">
        <div>
          <p className="eyebrow">HACK MOMENTS</p>
          <h2 className="section-h2">Snapshots from desks around the world.</h2>
          <p className="mt-4 text-[18px] text-[var(--muted)] max-w-[560px]">
            Late-night tea, breadboard breakthroughs, first deploys, and whiteboard chaos. Click
            the camera to develop and pin your own Polaroid to the live wall.
          </p>
          <div className="mt-6">
            <OdometerCounter value={totalMomentCount} />
          </div>
        </div>

        {/* Interactive 3D-tilting Camera CTA */}
        <div className="camera-cta-stage flex justify-center lg:justify-end">
          <button
            type="button"
            onClick={handleCameraClick}
            onMouseMove={handleCameraMouseMove}
            onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
            aria-label="Open Darkroom camera to share a Hack Moment"
            className="camera-cta-btn relative group focus-visible:outline-2 cursor-pointer text-left"
          >
            {cameraFlash && (
              <span
                aria-hidden="true"
                className="flash-overlay pointer-events-none fixed inset-0 z-[75] bg-white"
              />
            )}

            <div
              className="camera-body relative w-[272px]"
              style={
                {
                  '--rx': `${tilt.rx}deg`,
                  '--ry': `${tilt.ry}deg`,
                } as React.CSSProperties
              }
            >
              {/* Camera Body */}
              <div className="relative z-10 rounded-[24px] bg-[#1B2420] border border-[rgba(214,224,200,0.22)] p-5 shadow-[0_22px_48px_rgba(27,36,32,0.28)]">
                {/* Top ridge */}
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(255,255,255,0.08)] font-mono-badge text-[10px] font-bold tracking-[0.18em] text-[#F3F0E8]">
                    <span className="w-2 h-2 rounded-full bg-[#ef4444] rec-dot" aria-hidden="true" />
                    REC
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="w-8 h-4 rounded-[5px] bg-[#F4E6A6] border border-[#1B2420]/30 shadow-inner"
                    />
                    <span
                      aria-hidden="true"
                      className="w-5 h-5 rounded-full bg-[#EDD46A] border-2 border-[#FBFAF6]"
                    />
                  </div>
                </div>

                {/* Lens & 6-blade rotating aperture iris */}
                <div className="flex items-center gap-4">
                  <div className="relative w-[96px] h-[96px] rounded-full bg-[#2A3B31] border-[4px] border-[#3F5A48] grid place-items-center shrink-0 shadow-inner">
                    <svg
                      viewBox="0 0 100 100"
                      className="camera-aperture w-[74px] h-[74px]"
                      aria-hidden="true"
                    >
                      <circle cx="50" cy="50" r="46" fill="#141b18" />
                      {[0, 60, 120, 180, 240, 300].map((deg) => (
                        <path
                          key={deg}
                          d="M50 10 L76 32 L54 44 Z"
                          fill="#2A3B31"
                          stroke="#A9C0A0"
                          strokeWidth="1.2"
                          transform={`rotate(${deg} 50 50)`}
                        />
                      ))}
                      <circle cx="50" cy="50" r="16" fill="#1B2420" stroke="#EDD46A" strokeWidth="2" />
                      <circle cx="44" cy="44" r="4" fill="rgba(243,240,232,0.55)" />
                    </svg>
                  </div>

                  <div>
                    <span className="block font-mono-badge text-[10px] uppercase tracking-[0.18em] text-[#A9C0A0]">
                      INSTANT FILM
                    </span>
                    <span className="block mt-1 text-[19px] font-extrabold leading-tight text-[#F3F0E8]">
                      Snap a moment
                    </span>
                    <span className="inline-block mt-2 text-[12px] font-bold text-[#EDD46A]">
                      Click shutter →
                    </span>
                  </div>
                </div>

                {/* Ejection Slot */}
                <div
                  aria-hidden="true"
                  className="mt-4 h-2 rounded-full bg-[#0e1411] border-b border-[rgba(214,224,200,0.16)]"
                />
              </div>

              {/* Peeking Polaroid underneath */}
              <div
                aria-hidden="true"
                className="camera-polaroid-peek relative z-0 mx-auto w-[196px] -mt-2 rounded-b-[8px] bg-[#FBFAF6] border border-[var(--line)] p-2 pb-4 shadow-lg"
              >
                <div className="h-[44px] rounded-[3px] bg-gradient-to-br from-[#2A3B31] via-[#3F5A48] to-[#A9C0A0]" />
                <div className="mt-2 h-2 w-24 rounded bg-[#1B2420]/15 mx-auto" />
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Hack Map + Moment of the Day (1fr 300px) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-stretch mb-10">
        <WinCard
          barLabel="LIVE HACK MAP · HEAT BY COUNTRY"
          barTone="mist"
          hoverLift={false}
          bodyClassName="p-5 sm:p-6 flex flex-col justify-between h-[calc(100%-30px)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-[15px] font-bold text-[var(--ink)]">
              Click any country tile to filter the Polaroid wall
            </p>
            {activeCountry && (
              <button
                type="button"
                onClick={() => setActiveCountry(null)}
                className="text-[13px] font-bold text-[var(--moss)] underline cursor-pointer"
              >
                Clear filter ({activeCountry})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {HACK_MAP_TILES.map((tile) => {
              const pct = Math.round((tile.moments / maxTileMoments) * 78) + 12;
              const isSelected = activeCountry === tile.name;
              const isHigh = pct > 52;
              return (
                <button
                  key={tile.code}
                  type="button"
                  onClick={() =>
                    setActiveCountry((curr) => (curr === tile.name ? null : tile.name))
                  }
                  style={{
                    backgroundColor: `color-mix(in srgb, var(--moss) ${pct}%, var(--mist))`,
                  }}
                  className={`relative rounded-[12px] p-3 text-left transition-transform hover:-translate-y-0.5 cursor-pointer border ${
                    isSelected
                      ? 'border-[var(--sun)] ring-2 ring-[var(--sun)]'
                      : 'border-[rgba(27,36,32,0.12)]'
                  } ${isHigh ? 'text-[var(--cream)]' : 'text-[var(--ink)]'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-badge text-[11px] font-extrabold tracking-[0.14em]">
                      {tile.code}
                    </span>
                    {tile.activeNow && (
                      <span className="relative inline-flex w-2.5 h-2.5" aria-hidden="true">
                        <span className="radar-ping absolute inset-0 rounded-full bg-[var(--sun)]" />
                        <span className="relative inline-block w-2.5 h-2.5 rounded-full bg-[var(--sun)]" />
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-[13px] font-bold truncate">{tile.name}</div>
                  <div
                    className={`tabular-nums font-mono-badge text-[11px] mt-0.5 ${
                      isHigh ? 'text-[var(--mist)]' : 'text-[var(--muted)]'
                    }`}
                  >
                    {tile.moments} snaps
                  </div>
                </button>
              );
            })}
          </div>
        </WinCard>

        {/* Swaying Moment of the Day Polaroid */}
        {motd && (
          <div className="flex flex-col items-center justify-center pt-2">
            <div className="motd-sway w-full max-w-[300px] polaroid-card relative">
              <div
                aria-hidden="true"
                className="absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 rounded-[2px] shadow-sm"
                style={{ backgroundColor: TAPE_BG.butter }}
              />
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono-badge text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--moss)]">
                  ☀️ MOMENT OF THE DAY
                </span>
                <span className="font-mono-badge text-[10px] text-[var(--muted)]">
                  {motd.countryCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const idx = filteredMoments.findIndex((m) => m.id === motd.id);
                  if (idx >= 0) setLightboxIdx(idx);
                }}
                className="block w-full text-left cursor-pointer"
              >
                <div className="aspect-[4/3] w-full rounded-[4px] overflow-hidden bg-[var(--deep)]">
                  <img
                    src={motd.image}
                    alt={motd.caption}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="mt-3 text-[14px] font-bold leading-snug text-[var(--ink)]">
                  {motd.caption}
                </p>
                <p className="mt-1.5 text-[12px] text-[var(--muted)]">
                  {motd.author} · {motd.countryName}
                </p>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Bar: Category Pills + Sliding-Pill Segmented Control + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Moment categories">
          {CATEGORY_PILLS.map((pill) => {
            const active = category === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCategory(pill.id)}
                aria-pressed={active}
                className={`px-3.5 py-1.5 rounded-full text-[14px] font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--cream)] border-[var(--ink)]'
                    : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--mist)]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Sliding-pill segmented control */}
          <div
            className="relative inline-grid grid-cols-3 p-1 rounded-full bg-[var(--card)] border border-[var(--line)] w-[252px]"
            role="group"
            aria-label="Filter by team mode"
          >
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 w-[calc(33.333%-3px)] rounded-full bg-[var(--ink)] transition-transform duration-200 ease-out"
              style={{ transform: `translateX(${modeIndex * 100}%)` }}
            />
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`relative z-10 py-1 text-[13px] font-bold text-center whitespace-nowrap cursor-pointer transition-colors ${
                  mode === m ? 'text-[var(--cream)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {/* Search box */}
          <label className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[var(--muted)] absolute left-3.5 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search moments..."
              aria-label="Search hack moments"
              className="pl-9 pr-4 py-1.5 w-[200px] rounded-full bg-[var(--card)] border border-[var(--line)] text-[14px] text-[var(--ink)] placeholder:text-[var(--muted)]"
            />
          </label>
        </div>
      </div>

      {/* 4-column CSS-columns Masonry Polaroid Wall */}
      {filteredMoments.length === 0 ? (
        <div className="rounded-[18px] bg-[var(--card)] border border-[var(--line)] p-10 text-center">
          <p className="text-[18px] font-bold text-[var(--ink)]">
            No moments match those filters yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setMode('Everyone');
              setQuery('');
              setActiveCountry(null);
            }}
            className="mt-4 btn-ink px-5 py-2 text-[14px] cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="polaroid-masonry" data-testid="polaroid-wall">
          {filteredMoments.map((moment, idx) => (
            <div key={moment.id} className="mb-6 pt-3 break-inside-avoid">
              <button
                type="button"
                onClick={() => setLightboxIdx(idx)}
                style={{ transform: `rotate(${moment.tiltDeg}deg)` }}
                className="polaroid-card relative w-full text-left cursor-pointer"
              >
                {/* Pastel masking tape strip */}
                <span
                  aria-hidden="true"
                  className="absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-5 rounded-[2px] shadow-xs"
                  style={{
                    backgroundColor: TAPE_BG[moment.tapeTone],
                    transform: `translateX(-50%) rotate(${moment.tiltDeg * -1.4}deg)`,
                  }}
                />
                <div className="aspect-[4/3] w-full rounded-[4px] overflow-hidden bg-[var(--deep)]">
                  <img
                    src={moment.image}
                    alt={moment.caption}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${
                      moment.imageCropTop ? 'scale-[1.18] object-top' : ''
                    }`}
                  />
                </div>
                <p className="mt-3 text-[14px] font-bold leading-snug text-[var(--ink)]">
                  {moment.caption}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
                  <span className="font-semibold truncate">{moment.author}</span>
                  <span className="font-mono-badge text-[10px] uppercase shrink-0">
                    {moment.countryCode} · {moment.timestamp}
                  </span>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Darkroom Share Modal */}
      <DarkroomShareModal
        open={darkroomOpen}
        onClose={() => setDarkroomOpen(false)}
        onPublish={onAddMoment}
      />

      {/* Lightbox Dialog */}
      {activeLightboxMoment &&
        lightboxIdx !== null &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Moment by ${activeLightboxMoment.author}`}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[rgba(14,20,17,0.88)]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIdx(null);
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
          <div className="relative w-full max-w-[680px] rounded-[14px] bg-[#FBFAF6] p-4 sm:p-5 shadow-2xl text-[#1B2420]">
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close lightbox"
              className="absolute -top-4 -right-4 w-10 h-10 rounded-full bg-[#1B2420] text-[#F3F0E8] grid place-items-center shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="aspect-[4/3] w-full rounded-[6px] overflow-hidden bg-[#1B2420]">
              <img
                src={activeLightboxMoment.image}
                alt={activeLightboxMoment.caption}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover ${
                  activeLightboxMoment.imageCropTop ? 'scale-[1.18] object-top' : ''
                }`}
              />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-[19px] font-extrabold leading-snug">
                  {activeLightboxMoment.caption}
                </p>
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  {activeLightboxMoment.author} ({activeLightboxMoment.handle}) ·{' '}
                  {activeLightboxMoment.countryName} · {activeLightboxMoment.category} ·{' '}
                  {activeLightboxMoment.mode}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Previous moment"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + filteredMoments.length) % filteredMoments.length,
                    )
                  }
                  className="w-10 h-10 rounded-full border border-[var(--line)] grid place-items-center hover:bg-[var(--mist)] cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="font-mono-badge tabular-nums text-[12px] text-[var(--muted)] px-1">
                  {lightboxIdx + 1}/{filteredMoments.length}
                </span>
                <button
                  type="button"
                  aria-label="Next moment"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredMoments.length)}
                  className="w-10 h-10 rounded-full border border-[var(--line)] grid place-items-center hover:bg-[var(--mist)] cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
