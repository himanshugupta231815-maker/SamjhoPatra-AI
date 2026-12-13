import { useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, Pause, Play, RotateCcw, Square, Volume2, VolumeX } from 'lucide-react';
import { api, type NarrationLanguage } from '../lib/api';

type Props = {
  documentId: string;
  language: NarrationLanguage;
  simpleMode: boolean;
  messageId?: string;
};

type Phase = 'idle' | 'generating' | 'ready' | 'playing' | 'paused' | 'error';
const STOP_EVENT = 'samjhopatra:narration-stop';
function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function NarrationPlayer({ documentId, language, simpleMode, messageId }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const tokenRef = useRef(Symbol('narration-player'));
  const mountedRef = useRef(true);
  const [phase, setPhase] = useState<Phase>('idle');
  const [muted, setMuted] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [chunkCount, setChunkCount] = useState(0);
  const [cached, setCached] = useState(false);
  const [message, setMessage] = useState('');

  const releaseAudio = () => {
    requestRef.current?.abort();
    requestRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
  };

  const stopForAnotherPlayer = (event: Event) => {
    const otherToken = (event as CustomEvent<symbol>).detail;
    if (otherToken === tokenRef.current) return;
    releaseAudio();
    if (mountedRef.current) {
      setObjectUrl(null);
      setDuration(0);
      setCurrentTime(0);
      setPhase('idle');
      setMessage('');
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    window.addEventListener(STOP_EVENT, stopForAnotherPlayer);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(STOP_EVENT, stopForAnotherPlayer);
      releaseAudio();
    };
  }, []);

  const requestNarration = async () => {
    window.dispatchEvent(new CustomEvent(STOP_EVENT, { detail: tokenRef.current }));
    setMessage('');
    if (objectUrlRef.current) {
      releaseAudio();
      setObjectUrl(null);
      setDuration(0);
      setCurrentTime(0);
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setPhase('generating');
    try {
      const result = await api.narrate(documentId, {
        language, voice: 'Charon', simple_mode: simpleMode, message_id: messageId, signal: controller.signal,
      });
      if (controller.signal.aborted || !mountedRef.current) return;
      const nextUrl = URL.createObjectURL(result.audio);
      objectUrlRef.current = nextUrl;
      setObjectUrl(nextUrl);
      setChunkCount(result.chunkCount);
      setCached(result.cached);
      requestRef.current = null;
      const audio = audioRef.current;
      if (!audio) {
        setPhase('ready');
        return;
      }
      audio.src = nextUrl;
      audio.muted = muted;
      audio.load();
      try {
        await audio.play();
        setPhase('playing');
      } catch {
        setPhase('ready');
        setMessage('Your narration is ready. Press Play to start playback.');
      }
    } catch (error) {
      if (controller.signal.aborted || !mountedRef.current) return;
      requestRef.current = null;
      setPhase('error');
      setMessage(error instanceof Error ? error.message : 'Narration could not be generated. Please try again.');
    }
  };

  const playLoaded = async () => {
    const audio = audioRef.current;
    if (!audio || !objectUrlRef.current) return;
    window.dispatchEvent(new CustomEvent(STOP_EVENT, { detail: tokenRef.current }));
    try {
      if (audio.ended || audio.currentTime >= audio.duration) audio.currentTime = 0;
      await audio.play();
      setPhase('playing');
      setMessage('');
    } catch {
      setPhase('error');
      setMessage('Audio playback failed. Try generating it again.');
    }
  };

  const play = () => {
    if (objectUrlRef.current) void playLoaded();
    else void requestNarration();
  };
  const pause = () => {
    audioRef.current?.pause();
    setPhase('paused');
  };
  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (audioRef.current) audioRef.current.muted = nextMuted;
  };
  const stop = () => {
    if (requestRef.current) {
      releaseAudio();
      setObjectUrl(null);
      setCurrentTime(0);
      setDuration(0);
      setPhase('idle');
      setMessage('Narration stopped.');
      return;
    }
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setCurrentTime(0);
    setPhase(objectUrlRef.current ? 'ready' : 'idle');
    setMessage('Playback stopped.');
  };
  const replay = () => {
    if (audioRef.current) audioRef.current.currentTime = 0;
    void playLoaded();
  };
  const download = () => {
    if (!objectUrlRef.current) return;
    const anchor = window.document.createElement('a');
    anchor.href = objectUrlRef.current;
    anchor.download = `samjhopatra-documentary-${language}-charon.wav`;
    anchor.click();
  };

  return <div className="mt-4 rounded-[14px] border border-[var(--line)] bg-white/60 p-4" aria-label="Narration controls">
    <audio
      ref={audioRef}
      preload="metadata"
      onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
      onEnded={() => setPhase('ready')}
      onError={() => {
        if (objectUrlRef.current && mountedRef.current) {
          setPhase('error');
          setMessage('The generated WAV could not be decoded by this browser. Retry narration.');
        }
      }}
      className="hidden"
    />
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" disabled={phase === 'generating' || phase === 'playing'} onClick={play} className="btn-ink inline-flex items-center gap-2 px-4 py-2 text-[12px] disabled:opacity-50" aria-label="Play narration">{phase === 'generating' ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />}{phase === 'generating' ? 'Generating…' : 'Play'}</button>
      <button type="button" disabled={phase !== 'playing'} onClick={pause} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold hover:bg-[var(--mist)] disabled:opacity-45"><Pause size={13} /> Pause</button>
      <button type="button" disabled={!objectUrl} onClick={toggleMute} aria-label={muted ? 'Unmute narration' : 'Mute narration'} aria-pressed={muted} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold hover:bg-[var(--mist)] disabled:opacity-45">{muted ? <VolumeX size={13} /> : <Volume2 size={13} />}{muted ? 'Unmute' : 'Mute'}</button>
      <button type="button" disabled={phase === 'idle' || phase === 'error'} onClick={stop} aria-label="Stop narration" className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold hover:bg-[var(--mist)] disabled:opacity-45"><Square size={13} /> Stop</button>
      <button type="button" disabled={!objectUrl} onClick={replay} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold hover:bg-[var(--mist)] disabled:opacity-45"><RotateCcw size={13} /> Replay</button>
      <button type="button" disabled={!objectUrl} onClick={download} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-2 text-[12px] font-bold hover:bg-[var(--mist)] disabled:opacity-45"><Download size={13} /> Download</button>
    </div>
    <div className="mt-3 flex items-center gap-2" aria-label="Narration playback progress"><span className="font-mono-badge text-[10px] tabular-nums text-[var(--muted)]">{formatTime(currentTime)}</span><input type="range" min={0} max={duration || 0} step="0.1" value={Math.min(currentTime, duration || currentTime)} disabled={!duration} aria-label="Seek narration" onChange={(event) => { const time = Number(event.target.value); if (audioRef.current) audioRef.current.currentTime = time; setCurrentTime(time); }} className="h-1.5 min-w-20 flex-1 cursor-pointer accent-[#6D5908] disabled:cursor-default" /><span className="font-mono-badge text-[10px] tabular-nums text-[var(--muted)]">{formatTime(duration)}</span></div>
    {(phase === 'ready' || phase === 'playing' || phase === 'paused') && <p className="mt-2 font-mono-badge text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--moss)]">{cached ? 'Cached audio' : 'Narration ready'} · {chunkCount} {chunkCount === 1 ? 'chunk' : 'chunks'}</p>}
    {message && <p role="status" className={`mt-2 text-[12px] leading-relaxed ${phase === 'error' ? 'text-[var(--clay-ink,#854A32)]' : 'text-[var(--muted)]'}`}>{message}</p>}
  </div>;
}
