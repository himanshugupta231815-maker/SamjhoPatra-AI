import { useState } from 'react';
import {
  AGE_DIVISION_CHIPS,
  ANNOUNCEMENTS,
  JUDGES_AND_ORGANIZERS,
  MENTORS,
  PRIZE_PLACEMENTS,
  SCHEDULE_DATES,
  TRACKS,
  TRACK_PRIZE_CHIPS,
  type TrackItem,
} from '../data/hackathonData';
import { WinCard } from './WinCard';

interface EditorialSectionsProps {
  onOpenMentorApply: () => void;
  onOpenAmbassadorApply: () => void;
}

function TrackGraphic({ kind }: { kind: TrackItem['iconKind'] }) {
  if (kind === 'tools') {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24" aria-hidden="true">
        <rect x="16" y="20" width="88" height="62" rx="12" fill="none" stroke="#F3F0E8" strokeWidth="3.5" />
        <line x1="16" y1="36" x2="104" y2="36" stroke="#EDD46A" strokeWidth="3" />
        <circle cx="28" cy="28" r="2.8" fill="#EDD46A" />
        <circle cx="38" cy="28" r="2.8" fill="#A9C0A0" />
        <path d="M36 54 L48 64 L36 74" fill="none" stroke="#EDD46A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="56" y1="72" x2="80" y2="72" stroke="#F3F0E8" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M44 96 H76" stroke="#EDD46A" strokeWidth="4" strokeLinecap="round" />
        <line x1="60" y1="82" x2="60" y2="96" stroke="#F3F0E8" strokeWidth="3.5" />
      </svg>
    );
  }
  if (kind === 'community') {
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24" aria-hidden="true">
        <circle cx="60" cy="60" r="38" fill="none" stroke="#F3F0E8" strokeWidth="3.5" />
        <ellipse cx="60" cy="60" rx="18" ry="38" fill="none" stroke="#EDD46A" strokeWidth="3" />
        <line x1="22" y1="60" x2="98" y2="60" stroke="#EDD46A" strokeWidth="3" />
        <path d="M30 42 Q60 50 90 42" fill="none" stroke="#A9C0A0" strokeWidth="2.5" />
        <path d="M30 78 Q60 70 90 78" fill="none" stroke="#A9C0A0" strokeWidth="2.5" />
        <circle cx="60" cy="60" r="6" fill="#EDD46A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24" aria-hidden="true">
      <path
        d="M60 16 L70 46 L102 46 L76 64 L86 96 L60 76 L34 96 L44 64 L18 46 L50 46 Z"
        fill="none"
        stroke="#EDD46A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="58" r="12" fill="none" stroke="#F3F0E8" strokeWidth="3" />
      <circle cx="94" cy="24" r="4" fill="#F3F0E8" />
      <circle cx="24" cy="86" r="3.5" fill="#A9C0A0" />
    </svg>
  );
}

function PrizeTrophySvg({ medal }: { medal: 'gold' | 'silver' | 'bronze' }) {
  const fill = medal === 'gold' ? '#EDD46A' : medal === 'silver' ? '#D6E0C8' : '#F0D5C8';
  return (
    <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
      <path
        d="M22 16 H58 C57 40 49 48 40 49 C31 48 23 40 22 16 Z"
        fill={fill}
        stroke="#1B2420"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M22 22 C11 22 11 38 24 38" fill="none" stroke="#1B2420" strokeWidth="3" />
      <path d="M58 22 C69 22 69 38 56 38" fill="none" stroke="#1B2420" strokeWidth="3" />
      <rect x="35" y="49" width="10" height="12" fill="#3F5A48" stroke="#1B2420" strokeWidth="2.5" />
      <rect x="24" y="61" width="32" height="9" rx="4" fill="#1B2420" />
    </svg>
  );
}

export function EditorialSections({
  onOpenMentorApply,
  onOpenAmbassadorApply,
}: EditorialSectionsProps) {
  const [expandedMentorId, setExpandedMentorId] = useState<string | null>(null);

  const aboutPills = [
    { label: 'DATES', value: 'May 1 – 8, 2026' },
    { label: 'FORMAT', value: 'Online · Async-friendly' },
    { label: 'WHO', value: 'Students ages 13–24' },
    { label: 'TEAMS', value: 'Solo or up to 4' },
  ];

  return (
    <>
      {/* 4. Announcements */}
      <section id="announcements" className="w-full max-w-[1080px] mx-auto px-6 py-16">
        <div className="mb-8">
          <p className="eyebrow">ANNOUNCEMENTS</p>
          <h2 className="section-h2">Fresh from mission control.</h2>
        </div>

        <div className="space-y-4">
          {ANNOUNCEMENTS.map((item) => (
            <WinCard
              key={item.id}
              barLabel={item.barLabel}
              barTone={item.barTone}
              active={Boolean(item.pinned)}
              bodyClassName="p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-mono-badge text-[var(--muted)] mb-2">
                <span>{item.date}</span>
                <span className="font-bold uppercase tracking-[0.14em] text-[var(--moss)]">
                  {item.tag}
                </span>
              </div>
              <h3 className="text-[22px] sm:text-[25px] font-extrabold text-[var(--ink)] leading-tight">
                {item.title}
              </h3>
              <p className="mt-2.5 text-[16px] text-[var(--muted)] leading-relaxed">{item.body}</p>
            </WinCard>
          ))}
        </div>
      </section>

      {/* 5. About & Schedule */}
      <section id="schedule" className="w-full max-w-[1080px] mx-auto px-6 py-20">
        <p className="eyebrow">ABOUT &amp; SCHEDULE</p>
        <h2 className="section-h2 max-w-[820px]">
          Eight days to turn an idea into something real.
        </h2>
        <p className="mt-5 max-w-[660px] text-[18px] text-[var(--muted)] leading-relaxed">
          No sleepless 24-hour burnout sprints. Ryze Hacks gives student builders a full week to
          sketch, iterate with mentors, polish the tiny details, and ship software or hardware they
          are genuinely proud to put their name on.
        </p>

        {/* 4 dark --ink metadata pills */}
        <div className="mt-8 flex flex-wrap gap-3">
          {aboutPills.map((p) => (
            <div
              key={p.label}
              className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[var(--ink)] text-[var(--cream)]"
            >
              <span className="font-mono-badge text-[11px] font-extrabold tracking-[0.16em] text-[var(--sun)]">
                {p.label}
              </span>
              <span className="text-[14px] font-bold">{p.value}</span>
            </div>
          ))}
        </div>

        {/* 4-column .win date grid */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {SCHEDULE_DATES.map((item) => (
            <WinCard
              key={item.date}
              barLabel={item.barLabel}
              barTone={item.barTone}
              className="h-full"
              bodyClassName="p-5 flex flex-col"
            >
              <span className="tabular-nums text-[28px] font-extrabold tracking-[-0.04em] text-[var(--moss)]">
                {item.date}
              </span>
              <h3 className="mt-2 text-[20px] font-extrabold text-[var(--ink)] leading-snug">
                {item.title}
              </h3>
              <p className="mt-2.5 text-[15px] text-[var(--muted)] leading-relaxed">
                {item.detail}
              </p>
            </WinCard>
          ))}
        </div>
      </section>

      {/* 6. Tracks */}
      <section id="tracks" className="w-full max-w-[1080px] mx-auto px-6 py-20">
        <div className="mb-10">
          <p className="eyebrow">BUILD TRACKS</p>
          <h2 className="section-h2">Pick a lane. Or bend one.</h2>
        </div>

        <div className="space-y-6">
          {TRACKS.map((track, idx) => {
            const visualRight = idx % 2 === 1;
            return (
              <WinCard
                key={track.index}
                barLabel={track.barLabel}
                barTone={track.barTone}
                bodyClassName="p-0"
              >
                <div
                  className={`grid grid-cols-1 md:grid-cols-11 items-stretch ${
                    visualRight ? '' : ''
                  }`}
                >
                  {/* Visual Panel (5fr) */}
                  <div
                    className={`scanline-panel md:col-span-5 p-8 flex flex-col justify-between min-h-[260px] text-[#F3F0E8] ${
                      visualRight ? 'md:order-2' : 'md:order-1'
                    }`}
                  >
                    <div className="flex items-center justify-between relative z-10">
                      <span className="font-mono-badge tabular-nums text-[44px] font-extrabold leading-none text-[#EDD46A]">
                        {track.index}
                      </span>
                      <span className="font-mono-badge text-[11px] uppercase tracking-[0.2em] text-[#A9C0A0]">
                        RYZE 2026
                      </span>
                    </div>
                    <div className="my-6 flex items-center justify-center relative z-10">
                      <TrackGraphic kind={track.iconKind} />
                    </div>
                    <div className="relative z-10 text-[13px] font-mono-badge uppercase tracking-[0.16em] text-[#D6E0C8]">
                      OPEN SOURCE · WEB · HARDWARE
                    </div>
                  </div>

                  {/* Copy Panel (6fr) */}
                  <div
                    className={`md:col-span-6 p-7 sm:p-9 flex flex-col justify-center ${
                      visualRight ? 'md:order-1' : 'md:order-2'
                    }`}
                  >
                    <h3 className="text-[28px] sm:text-[32px] font-extrabold leading-tight text-[var(--ink)]">
                      {track.title}
                    </h3>
                    <p className="mt-2 text-[17px] font-bold text-[var(--moss)]">
                      {track.subtitle}
                    </p>
                    <p className="mt-3 text-[16px] text-[var(--muted)] leading-relaxed">
                      {track.description}
                    </p>
                    <ul className="mt-5 pt-4 border-t border-[var(--line)] space-y-2 text-[15px] text-[var(--ink)]">
                      {track.prompts.map((prompt) => (
                        <li key={prompt} className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-[var(--sun)] border border-[var(--ink)] shrink-0"
                          />
                          <span>{prompt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </WinCard>
            );
          })}
        </div>
      </section>

      {/* 7. Prizes */}
      <section id="prizes" className="w-full max-w-[1080px] mx-auto px-6 py-20">
        <div className="mb-10">
          <p className="eyebrow">PRIZES &amp; GRANTS</p>
          <h2 className="section-h2">$18,000+ to keep building after May.</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PRIZE_PLACEMENTS.map((p, idx) => (
            <WinCard
              key={p.rank}
              barLabel={p.barLabel}
              barTone={p.barTone}
              active={idx === 0}
              className="h-full"
              bodyClassName="p-6 flex flex-col items-start justify-between h-[calc(100%-30px)]"
            >
              <div>
                <PrizeTrophySvg medal={p.medal} />
                <p className="mt-4 text-[14px] font-extrabold uppercase tracking-[0.18em] text-[var(--moss)]">
                  {p.rank}
                </p>
                <p className="mt-1 tabular-nums text-[44px] font-extrabold leading-none tracking-[-0.05em] text-[var(--ink)]">
                  {p.amount}
                </p>
              </div>
              <p className="mt-4 pt-4 border-t border-[var(--line)] text-[15px] text-[var(--muted)] leading-relaxed">
                {p.perks}
              </p>
            </WinCard>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-[14px] font-extrabold uppercase tracking-[0.2em] text-[var(--moss)] mb-3.5">
              Track &amp; Craft Prizes
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {TRACK_PRIZE_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="px-4 py-2 rounded-full bg-[var(--card)] border border-[var(--line)] text-[14px] font-bold text-[var(--ink)]"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-[14px] font-extrabold uppercase tracking-[0.2em] text-[var(--moss)] mb-3.5">
              Age Divisions
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {AGE_DIVISION_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="px-4 py-2 rounded-full bg-[var(--card)] border border-[var(--line)] text-[14px] font-bold text-[var(--ink)]"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Judges & Organizers */}
      <section id="people" className="w-full max-w-[1080px] mx-auto px-6 py-20">
        <div className="mb-10">
          <p className="eyebrow">JUDGES &amp; ORGANIZERS</p>
          <h2 className="section-h2">Builders reviewing your work.</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {JUDGES_AND_ORGANIZERS.map((person) => (
            <WinCard
              key={person.name}
              barLabel={person.group.toUpperCase()}
              barTone={person.barTone}
              bodyClassName="p-5 flex items-center gap-4"
            >
              <div
                aria-hidden="true"
                className="w-[56px] h-[56px] rounded-full shrink-0 grid place-items-center text-[18px] font-extrabold text-[var(--sun)] border-2 border-[var(--line)]"
                style={{ backgroundColor: person.accent }}
              >
                {person.initials}
              </div>
              <div className="min-w-0">
                <h3 className="text-[19px] font-extrabold text-[var(--ink)] truncate">
                  {person.name}
                </h3>
                <p className="text-[14px] font-semibold text-[var(--muted)] truncate">
                  {person.role}
                </p>
                <p className="text-[13px] font-bold text-[var(--moss)] truncate">
                  {person.company}
                </p>
              </div>
            </WinCard>
          ))}
        </div>
      </section>

      {/* 9. Mentors (tilt -0.4deg on hover + smooth grid-template-rows bio expand) */}
      <section id="mentors" className="w-full max-w-[1080px] mx-auto px-6 py-20">
        <div className="mb-10">
          <p className="eyebrow">MENTORS</p>
          <h2 className="section-h2">Hover or tap for office hours.</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
          {MENTORS.map((mentor) => {
            const expanded = expandedMentorId === mentor.id;
            return (
              <div
                key={mentor.id}
                data-expanded={expanded ? 'true' : 'false'}
                className="win mentor-card"
              >
                <div className={`bar bar-${mentor.barTone}`}>
                  <div className="bar-dots" aria-hidden="true">
                    <span className="bar-dot" />
                    <span className="bar-dot" />
                    <span className="bar-dot" />
                  </div>
                  <span className="bar-label">{mentor.specialty}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedMentorId(expanded ? null : mentor.id)}
                  aria-expanded={expanded}
                  className="w-full p-5 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      aria-hidden="true"
                      className="w-12 h-12 rounded-full bg-[var(--deep)] text-[var(--cream)] font-extrabold text-[15px] grid place-items-center shrink-0"
                    >
                      {mentor.initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[19px] font-extrabold text-[var(--ink)] truncate">
                        {mentor.name}
                      </h3>
                      <p className="text-[14px] text-[var(--muted)] truncate">{mentor.role}</p>
                    </div>
                  </div>

                  <div className="mentor-bio-wrap">
                    <div className="mentor-bio-inner">
                      <div className="pt-4 mt-4 border-t border-[var(--line)]">
                        <p className="text-[15px] text-[var(--ink)] leading-relaxed">
                          {mentor.bio}
                        </p>
                        <p className="mt-2.5 font-mono-badge text-[11px] uppercase tracking-[0.14em] text-[var(--moss)]">
                          {mentor.timezone}
                        </p>
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Dark Banner CTAs (Mentors "Guide" & Student Ambassadors "Lead") */}
      <section className="w-full max-w-[1080px] mx-auto px-6 py-10 space-y-6">
        {/* Mentors Banner */}
        <div className="scanline-panel rounded-[26px] p-8 sm:p-11 text-[var(--cream)] border border-[rgba(214,224,200,0.16)] shadow-xl">
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 md:gap-10 items-center">
            <div className="text-[clamp(62px,8vw,96px)] font-extrabold leading-none tracking-[-0.06em] text-[var(--sun)]">
              Guide
            </div>
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                {['MENTORS', '2–4 HRS / WEEK', 'REMOTE'].map((pill) => (
                  <span
                    key={pill}
                    className="px-3 py-1 rounded-full bg-[rgba(243,240,232,0.1)] border border-[rgba(243,240,232,0.18)] font-mono-badge text-[11px] font-bold tracking-[0.16em] text-[var(--mist)]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
              <h3 className="text-[26px] sm:text-[32px] font-extrabold leading-tight">
                Help student builders get unstuck and ship bravely.
              </h3>
              <p className="mt-2.5 text-[16px] text-[var(--mist)] max-w-[540px]">
                Engineers, designers, and founders drop in for 20-minute office hours across every
                time zone.
              </p>
              <button
                type="button"
                onClick={onOpenMentorApply}
                className="mt-6 btn-sun px-6 py-3 text-[15px] cursor-pointer"
              >
                Apply to mentor
              </button>
            </div>
          </div>
        </div>

        {/* Student Ambassadors Banner */}
        <div className="scanline-panel rounded-[26px] p-8 sm:p-11 text-[var(--cream)] border border-[rgba(214,224,200,0.16)] shadow-xl">
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 md:gap-10 items-center">
            <div className="text-[clamp(62px,8vw,96px)] font-extrabold leading-none tracking-[-0.06em] text-[var(--sun)]">
              Lead
            </div>
            <div>
              <div className="flex flex-wrap gap-2 mb-4">
                {['STUDENT AMBASSADORS', 'CAMPUS & CLUBS', 'SWAG KIT'].map((pill) => (
                  <span
                    key={pill}
                    className="px-3 py-1 rounded-full bg-[rgba(243,240,232,0.1)] border border-[rgba(243,240,232,0.18)] font-mono-badge text-[11px] font-bold tracking-[0.16em] text-[var(--mist)]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
              <h3 className="text-[26px] sm:text-[32px] font-extrabold leading-tight">
                Bring Ryze Hacks to your school, coding club, or city.
              </h3>
              <p className="mt-2.5 text-[16px] text-[var(--mist)] max-w-[540px]">
                Host a weekend watch party, share stickers with classmates, and unlock exclusive
                ambassador grants.
              </p>
              <button
                type="button"
                onClick={onOpenAmbassadorApply}
                className="mt-6 btn-sun px-6 py-3 text-[15px] cursor-pointer"
              >
                Become an ambassador
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
