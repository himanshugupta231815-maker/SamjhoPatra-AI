import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { TRACKS } from '../data/hackathonData';
import { validateRegistrationInput } from '../utils/hackathonLogic';

export type ModalKind =
  | null
  | 'register'
  | 'submit'
  | 'teammate'
  | 'mentor'
  | 'ambassador'
  | 'partner'
  | 'contact';

interface ActionModalsProps {
  activeModal: ModalKind;
  onClose: () => void;
  onRegistered: (entry: { name: string; email: string; country: string; track: string }) => void;
  onProjectSubmitted: (projectTitle: string) => void;
}

const TEAMMATE_SEEKERS = [
  {
    name: 'Mina Park',
    timezone: 'UTC+9 · Seoul',
    skills: 'Design & Motion',
    lookingFor: 'Frontend / WebGL engineer for a musical typography tool',
  },
  {
    name: 'Jonas Weber',
    timezone: 'UTC+1 · Zurich',
    skills: 'Hardware & Rust',
    lookingFor: 'UI designer for an open-source air quality badge',
  },
  {
    name: 'Tessa Osei',
    timezone: 'UTC-4 · Boston',
    skills: 'Full-Stack React',
    lookingFor: 'Storyteller or illustrator for a neighborhood transit zine',
  },
];

export function ActionModals({
  activeModal,
  onClose,
  onRegistered,
  onProjectSubmitted,
}: ActionModalsProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('United States');
  const [track, setTrack] = useState(TRACKS[0].title);
  const [projectTitle, setProjectTitle] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pingedIdx, setPingedIdx] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setError(null);
    setSuccessMsg(null);
  }, [activeModal]);

  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (activeModal === 'register') {
      const err = validateRegistrationInput({ name, email, country, track });
      if (err) {
        setError(err);
        return;
      }
      onRegistered({ name: name.trim(), email: email.trim(), country, track });
      setSuccessMsg(`You're in, ${name.trim()}! Welcome to Ryze Hacks 2026.`);
      setName('');
      setEmail('');
      return;
    }

    if (activeModal === 'submit') {
      if (projectTitle.trim().length < 2) {
        setError('Enter your project name.');
        return;
      }
      if (!/^https?:\/\/.+/.test(repoUrl.trim())) {
        setError('Enter a valid live or GitHub URL starting with https://.');
        return;
      }
      onProjectSubmitted(projectTitle.trim());
      setSuccessMsg(`Draft saved for "${projectTitle.trim()}". You can update it until May 8.`);
      setProjectTitle('');
      setRepoUrl('');
      return;
    }

    if (name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter your name and a valid email address.');
      return;
    }
    setError(null);
    setSuccessMsg(`Thanks, ${name.trim()}! Our team received your note and will reply within 24 hours.`);
    setName('');
    setEmail('');
    setNote('');
  };

  const modalTitle: Record<Exclude<ModalKind, null>, string> = {
    register: 'Register for Ryze Hacks 2026',
    submit: 'Submit your project draft',
    teammate: 'Find a teammate',
    mentor: 'Apply to mentor builders',
    ambassador: 'Become a Student Ambassador',
    partner: 'Partner with Ryze Hacks 2026',
    contact: 'Contact organizers',
  };

  const barLabel: Record<Exclude<ModalKind, null>, string> = {
    register: 'REGISTRATION · FREE',
    submit: 'SUBMISSION PORTAL · MAY 1–8',
    teammate: 'TEAM MATCHING BOARD',
    mentor: 'MENTOR APPLICATION',
    ambassador: 'AMBASSADOR PROGRAM',
    partner: 'PARTNER INQUIRY',
    contact: 'MISSION CONTROL',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-modal-title"
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-[rgba(14,20,17,0.75)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="win w-full max-w-[540px] max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="bar bar-butter">
          <div className="bar-dots" aria-hidden="true">
            <span className="bar-dot" />
            <span className="bar-dot" />
            <span className="bar-dot" />
          </div>
          <span className="bar-label">{barLabel[activeModal]}</span>
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <h3
              id="action-modal-title"
              className="text-[26px] font-extrabold leading-tight text-[var(--ink)]"
            >
              {modalTitle[activeModal]}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-9 h-9 rounded-full grid place-items-center hover:bg-[var(--mist)] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeModal === 'teammate' ? (
            <div className="space-y-3.5">
              <p className="text-[15px] text-[var(--muted)]">
                Builders currently looking for collaborators across tracks. Tap “Say hi” to send an
                intro ping.
              </p>
              {TEAMMATE_SEEKERS.map((seeker, idx) => {
                const pinged = Boolean(pingedIdx[idx]);
                return (
                  <div
                    key={seeker.name}
                    className="p-4 rounded-[14px] bg-[var(--cream)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-[16px] text-[var(--ink)]">
                          {seeker.name}
                        </span>
                        <span className="font-mono-badge text-[10px] uppercase text-[var(--moss)]">
                          {seeker.skills}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--muted)] mt-0.5">{seeker.lookingFor}</p>
                      <p className="font-mono-badge text-[11px] text-[var(--muted)] mt-1">
                        {seeker.timezone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPingedIdx((p) => ({ ...p, [idx]: !p[idx] }))}
                      className={`px-4 py-2 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        pinged ? 'bg-[var(--moss)] text-[var(--cream)]' : 'btn-sun'
                      }`}
                    >
                      {pinged ? 'Intro sent ✓' : 'Say hi'}
                    </button>
                  </div>
                );
              })}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-ink px-5 py-2.5 text-[14px] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : successMsg ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[var(--moss)] text-[var(--sun)] mx-auto grid place-items-center">
                <Check className="w-6 h-6" />
              </div>
              <p className="text-[18px] font-extrabold text-[var(--ink)]">{successMsg}</p>
              <button
                type="button"
                onClick={onClose}
                className="btn-sun px-6 py-2.5 text-[15px] cursor-pointer"
              >
                Back to Ryze Hacks
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {activeModal === 'submit' ? (
                <>
                  <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                    Project title
                    <input
                      type="text"
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      placeholder="e.g. SunDial FM"
                      className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                    Repository or live demo URL
                    <input
                      type="url"
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/team/project"
                      className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                    Track
                    <select
                      value={track}
                      onChange={(e) => setTrack(e.target.value)}
                      className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                    >
                      {TRACKS.map((t) => (
                        <option key={t.index} value={t.title}>
                          {t.index}. {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                    Full name
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Jordan Rivera"
                      className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                    Email address
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jordan@school.edu"
                      className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                    />
                  </label>

                  {activeModal === 'register' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                        Country
                        <select
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                        >
                          <option>United States</option>
                          <option>India</option>
                          <option>Canada</option>
                          <option>United Kingdom</option>
                          <option>Germany</option>
                          <option>Japan</option>
                          <option>Brazil</option>
                          <option>Nigeria</option>
                          <option>Sweden</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                        Favorite track
                        <select
                          value={track}
                          onChange={(e) => setTrack(e.target.value)}
                          className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                        >
                          {TRACKS.map((t) => (
                            <option key={t.index} value={t.title}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ) : (
                    <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                      Tell us a bit more
                      <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Your background, school/organization, or how you'd like to help..."
                        className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px] resize-none"
                      />
                    </label>
                  )}
                </>
              )}

              {error && (
                <p role="alert" className="text-[14px] font-bold text-[#9f2b2b]">
                  {error}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-[14px] font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-sun px-6 py-2.5 text-[15px] cursor-pointer">
                  {activeModal === 'register'
                    ? 'Complete registration'
                    : activeModal === 'submit'
                      ? 'Save draft submission'
                      : 'Send application'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
