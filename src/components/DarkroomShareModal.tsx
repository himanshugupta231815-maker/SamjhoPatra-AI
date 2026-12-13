import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Upload, X } from 'lucide-react';
import { GENERATED_PHOTOS } from '../data/hackathonData';
import {
  validateMomentInput,
  type HackMoment,
  type MomentCategory,
  type MomentMode,
} from '../utils/hackathonLogic';

interface DarkroomShareModalProps {
  open: boolean;
  onClose: () => void;
  onPublish: (moment: HackMoment) => void;
}

const CATEGORIES: { id: Exclude<MomentCategory, 'All'>; label: string; tilt: string }[] = [
  { id: 'Building', label: '🛠️ Building', tilt: '-rotate-2' },
  { id: 'Selfie', label: '🤳 Selfie', tilt: 'rotate-2' },
  { id: 'Setup', label: '💻 Setup', tilt: '-rotate-1' },
  { id: 'Fun', label: '🎉 Fun', tilt: 'rotate-2' },
];

const SAMPLE_SHOTS = [
  { label: 'Desk setup', src: GENERATED_PHOTOS.hardwareDesk },
  { label: 'Late-night code', src: GENERATED_PHOTOS.lateNight },
  { label: 'Sketchbook', src: GENERATED_PHOTOS.coffeeSketch },
];

const MAX_CAPTION = 140;

export function DarkroomShareModal({ open, onClose, onPublish }: DarkroomShareModalProps) {
  const [image, setImage] = useState<string>('');
  const [developKey, setDevelopKey] = useState(0);
  const [isDeveloping, setIsDeveloping] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [caption, setCaption] = useState('');
  const [author, setAuthor] = useState('');
  const [countryName, setCountryName] = useState('United States');
  const [category, setCategory] = useState<Exclude<MomentCategory, 'All'>>('Building');
  const [mode, setMode] = useState<Exclude<MomentMode, 'Everyone'>>('Solo');
  const [okToShare, setOkToShare] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flyingAway, setFlyingAway] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const devTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (devTimerRef.current) clearTimeout(devTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const triggerDevelop = (src: string) => {
    setImage(src);
    setError(null);
    setDevelopKey((k) => k + 1);
    setShowFlash(true);
    setIsDeveloping(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    if (devTimerRef.current) clearTimeout(devTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setShowFlash(false), 480);
    devTimerRef.current = window.setTimeout(() => setIsDeveloping(false), 2200);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        triggerDevelop(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateMomentInput({ image, caption, author, okToShare });
    if (err) {
      setError(err);
      return;
    }

    setError(null);
    setFlyingAway(true);

    const tones: HackMoment['tapeTone'][] = ['butter', 'mist', 'clay', 'sage'];
    const newMoment: HackMoment = {
      id: `m-${Date.now()}`,
      image,
      caption: caption.trim(),
      author: author.trim(),
      handle: `@${author.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') || 'builder'}`,
      countryCode: countryName.slice(0, 2).toUpperCase(),
      countryName,
      category,
      mode,
      tiltDeg: ((Date.now() % 5) - 2) * 1.1,
      tapeTone: tones[Date.now() % tones.length],
      timestamp: 'Just now',
    };

    window.setTimeout(() => {
      onPublish(newMoment);
      setFlyingAway(false);
      setImage('');
      setCaption('');
      setAuthor('');
      setOkToShare(false);
      onClose();
    }, 520);
  };

  // SVG circular character counter ring math
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.min(1, caption.length / MAX_CAPTION);
  const dashOffset = circumference * (1 - ratio);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="darkroom-title"
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-[rgba(14,20,17,0.82)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full max-w-[780px] max-h-[92vh] overflow-y-auto rounded-[22px] bg-[#1B2420] text-[#F3F0E8] border border-[rgba(214,224,200,0.2)] shadow-2xl ${
          flyingAway ? 'polaroid-fly' : ''
        }`}
      >
        {showFlash && (
          <div
            aria-hidden="true"
            className="flash-overlay pointer-events-none absolute inset-0 z-30 bg-[#FBFAF6] rounded-[22px]"
          />
        )}

        {/* Darkroom Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(214,224,200,0.14)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[rgba(237,212,106,0.14)] text-[#EDD46A] font-mono-badge text-[11px] font-bold tracking-[0.16em]">
              <span className="w-2 h-2 rounded-full bg-[#ef4444] rec-dot" aria-hidden="true" />
              {isDeveloping ? 'DEVELOPING' : image ? 'READY TO PRINT' : 'DARKROOM'}
            </span>
            <h3 id="darkroom-title" className="text-[20px] font-extrabold tracking-[-0.03em]">
              Drop a Hack Moment
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close darkroom modal"
            className="w-9 h-9 rounded-full grid place-items-center bg-[rgba(243,240,232,0.1)] hover:bg-[rgba(243,240,232,0.18)] text-[#F3F0E8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 md:grid-cols-[290px_1fr] gap-6">
          {/* Left: Polaroid Tray + Drop Zone */}
          <div className="flex flex-col gap-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`rounded-[10px] bg-[#FBFAF6] p-3 pb-5 text-[#1B2420] shadow-xl transition-colors ${
                dragOver ? 'ring-2 ring-[#EDD46A]' : ''
              }`}
            >
              <div className="relative aspect-[4/3] w-full rounded-[4px] overflow-hidden bg-[#141b18] flex items-center justify-center">
                {image ? (
                  <>
                    <img
                      key={developKey}
                      src={image}
                      alt="Developing hackathon snapshot preview"
                      referrerPolicy="no-referrer"
                      className="developing-photo w-full h-full object-cover"
                    />
                    {isDeveloping && (
                      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[rgba(27,36,32,0.85)] text-[#EDD46A] font-mono-badge text-[10px] tracking-[0.16em]">
                        DEVELOPING · 2.2s
                      </div>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center text-[#D6E0C8] hover:text-[#EDD46A] cursor-pointer"
                  >
                    <Upload className="w-6 h-6" />
                    <span className="text-[14px] font-bold">Drop photo or click to upload</span>
                    <span className="font-mono-badge text-[11px] text-[#A9C0A0]">JPG, PNG, WEBP</span>
                  </button>
                )}
              </div>

              <div className="mt-3 flex items-end justify-between gap-2 min-h-[42px] overflow-hidden pr-1">
                <p className="text-[13px] font-bold text-[#1B2420] leading-snug line-clamp-2 min-w-0">
                  {caption || 'Your caption develops here...'}
                </p>
                {okToShare && (
                  <span
                    className="stamp-active shrink-0 border-2 border-[#3F5A48] text-[#3F5A48] px-1.5 py-0.5 rounded font-mono-badge text-[9px] font-extrabold tracking-[0.08em] uppercase bg-[#FBFAF6]"
                  >
                    OK TO SHARE
                  </span>
                )}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileInput}
              className="sr-only"
              aria-label="Upload moment photo"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-badge text-[10px] uppercase tracking-[0.14em] text-[#A9C0A0] mr-1">
                Quick film roll:
              </span>
              {SAMPLE_SHOTS.map((shot) => (
                <button
                  key={shot.label}
                  type="button"
                  onClick={() => triggerDevelop(shot.src)}
                  className="px-2.5 py-1 rounded-full text-[12px] font-bold bg-[rgba(214,224,200,0.12)] hover:bg-[rgba(237,212,106,0.22)] text-[#F3F0E8] cursor-pointer"
                >
                  {shot.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#D6E0C8]">
                Builder / Team name
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g. Maya & Leo"
                  className="px-3.5 py-2.5 rounded-[12px] bg-[#2A3B31] border border-[rgba(214,224,200,0.22)] text-[#F3F0E8] text-[15px] font-medium placeholder:text-[#A9C0A0]/60"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[#D6E0C8]">
                Country
                <select
                  value={countryName}
                  onChange={(e) => setCountryName(e.target.value)}
                  className="px-3.5 py-2.5 rounded-[12px] bg-[#2A3B31] border border-[rgba(214,224,200,0.22)] text-[#F3F0E8] text-[15px] font-medium"
                >
                  <option>United States</option>
                  <option>India</option>
                  <option>Canada</option>
                  <option>United Kingdom</option>
                  <option>Germany</option>
                  <option>Japan</option>
                  <option>Brazil</option>
                  <option>Singapore</option>
                  <option>Nigeria</option>
                  <option>Sweden</option>
                </select>
              </label>
            </div>

            {/* Caption + SVG circular char-counter ring */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="moment-caption"
                  className="text-[13px] font-bold text-[#D6E0C8]"
                >
                  Caption
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono-badge tabular-nums text-[11px] text-[#A9C0A0]">
                    {caption.length}/{MAX_CAPTION}
                  </span>
                  <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
                    <circle
                      cx="18"
                      cy="18"
                      r={radius}
                      fill="none"
                      stroke="rgba(214,224,200,0.18)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r={radius}
                      fill="none"
                      stroke={caption.length > 125 ? '#F0D5C8' : '#EDD46A'}
                      strokeWidth="3"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                      transform="rotate(-90 18 18)"
                    />
                  </svg>
                </div>
              </div>
              <textarea
                id="moment-caption"
                rows={3}
                maxLength={MAX_CAPTION}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What just clicked on your desk right now?"
                className="px-3.5 py-2.5 rounded-[12px] bg-[#2A3B31] border border-[rgba(214,224,200,0.22)] text-[#F3F0E8] text-[15px] font-medium placeholder:text-[#A9C0A0]/60 resize-none"
              />
            </div>

            {/* Tilted Sticker Category Buttons */}
            <div>
              <span className="block text-[13px] font-bold text-[#D6E0C8] mb-2">
                Stick a category
              </span>
              <div className="flex flex-wrap gap-2.5">
                {CATEGORIES.map((cat) => {
                  const selected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`${cat.tilt} px-3.5 py-1.5 rounded-[10px] text-[14px] font-extrabold border-2 transition-transform cursor-pointer ${
                        selected
                          ? 'bg-[#EDD46A] text-[#1B2420] border-[#FBFAF6] scale-105 shadow-md'
                          : 'bg-[#2A3B31] text-[#F3F0E8] border-[rgba(251,250,246,0.3)] hover:scale-105'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode + Rubber Stamp */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="inline-flex rounded-full bg-[#2A3B31] p-1 border border-[rgba(214,224,200,0.18)]">
                {(['Solo', 'Teams'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`px-3.5 py-1 rounded-full text-[13px] font-bold cursor-pointer transition-colors ${
                      mode === m
                        ? 'bg-[#F3F0E8] text-[#1B2420]'
                        : 'text-[#D6E0C8] hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setOkToShare((v) => !v)}
                aria-pressed={okToShare}
                className={`px-4 py-2 rounded-[10px] font-mono-badge text-[12px] font-extrabold tracking-[0.14em] uppercase border-2 border-dashed cursor-pointer transition-all ${
                  okToShare
                    ? 'bg-[#EDD46A] text-[#1B2420] border-[#1B2420] -rotate-2 shadow-md'
                    : 'bg-transparent text-[#EDD46A] border-[#EDD46A]/60 hover:border-[#EDD46A]'
                }`}
              >
                {okToShare ? '✓ OK TO SHARE STAMPED' : 'STAMP "OK TO SHARE"'}
              </button>
            </div>

            {error && (
              <p role="alert" className="text-[14px] font-bold text-[#F0D5C8]">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-[14px] font-bold text-[#D6E0C8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-sun px-6 py-2.5 text-[15px] cursor-pointer"
              >
                Pin to Wall
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
