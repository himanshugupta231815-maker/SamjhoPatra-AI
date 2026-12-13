import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X } from 'lucide-react';
import { BAR_CYCLE } from '../data/hackathonData';
import { validateHypeInput, type HypePost } from '../utils/hackathonLogic';
import { WinCard } from './WinCard';

interface HypeWallSectionProps {
  posts: HypePost[];
  reactedKeys: Record<string, boolean>;
  onToggleReaction: (postId: string, kind: 'fire' | 'heart') => void;
  onAddPost: (post: HypePost) => void;
}

export function HypeWallSection({
  posts,
  reactedKeys,
  onToggleReaction,
  onAddPost,
}: HypeWallSectionProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [poppingKey, setPoppingKey] = useState<string | null>(null);
  const [author, setAuthor] = useState('');
  const [country, setCountry] = useState('');
  const [team, setTeam] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!composerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setComposerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [composerOpen]);

  const handleReact = (postId: string, kind: 'fire' | 'heart') => {
    const key = `${postId}:${kind}`;
    setPoppingKey(key);
    onToggleReaction(postId, kind);
    window.setTimeout(() => {
      setPoppingKey((curr) => (curr === key ? null : curr));
    }, 300);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateHypeInput({ author, country, message });
    if (err) {
      setError(err);
      return;
    }
    const newPost: HypePost = {
      id: `h-${Date.now()}`,
      author: author.trim(),
      country: country.trim(),
      team: team.trim() || undefined,
      message: message.trim(),
      fire: 1,
      heart: 0,
      barTone: BAR_CYCLE[posts.length % BAR_CYCLE.length],
      createdAt: 'Just now',
    };
    onAddPost(newPost);
    setAuthor('');
    setCountry('');
    setTeam('');
    setMessage('');
    setError(null);
    setComposerOpen(false);
  };

  return (
    <section id="hype" className="w-full max-w-[1080px] mx-auto px-6 py-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
        <div>
          <p className="eyebrow">HYPE WALL</p>
          <h2 className="section-h2">Notes from the build floor.</h2>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="btn-sun px-6 py-3 text-[15px] inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add a shout-out
        </button>
      </div>

      {/* 3-column masonry of .win shout-out cards */}
      <div className="hype-masonry" data-testid="hype-wall">
        {posts.map((post) => {
          const fireKey = `${post.id}:fire`;
          const heartKey = `${post.id}:heart`;
          const fireActive = Boolean(reactedKeys[fireKey]);
          const heartActive = Boolean(reactedKeys[heartKey]);

          return (
            <div key={post.id} className="mb-5 break-inside-avoid">
              <WinCard
                barLabel={post.team ? `${post.team} · ${post.country}` : post.country}
                barTone={post.barTone}
                bodyClassName="p-5"
              >
                <p className="text-[16px] text-[var(--ink)] leading-relaxed font-medium">
                  “{post.message}”
                </p>

                <div className="mt-4 pt-3.5 border-t border-[var(--line)] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-extrabold text-[var(--ink)]">
                      {post.author}
                    </div>
                    <div className="font-mono-badge text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
                      {post.createdAt}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReact(post.id, 'fire')}
                      aria-pressed={fireActive}
                      aria-label={`React with fire to ${post.author}'s note, currently ${post.fire}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[13px] font-bold tabular-nums cursor-pointer transition-colors ${
                        poppingKey === fireKey ? 'reaction-pop' : ''
                      } ${
                        fireActive
                          ? 'bg-[var(--sun)] text-[var(--ink)] border-[var(--ink)]'
                          : 'bg-[var(--cream)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--butter)]'
                      }`}
                    >
                      <span aria-hidden="true">🔥</span>
                      <span>{post.fire}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReact(post.id, 'heart')}
                      aria-pressed={heartActive}
                      aria-label={`React with heart to ${post.author}'s note, currently ${post.heart}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[13px] font-bold tabular-nums cursor-pointer transition-colors ${
                        poppingKey === heartKey ? 'reaction-pop' : ''
                      } ${
                        heartActive
                          ? 'bg-[var(--clay)] text-[var(--ink)] border-[var(--ink)]'
                          : 'bg-[var(--cream)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--clay)]/70'
                      }`}
                    >
                      <span aria-hidden="true">❤️</span>
                      <span>{post.heart}</span>
                    </button>
                  </div>
                </div>
              </WinCard>
            </div>
          );
        })}
      </div>

      {/* Hype Wall Modal Composer */}
      {composerOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hype-composer-title"
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[rgba(14,20,17,0.8)]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setComposerOpen(false);
            }}
          >
          <div className="win w-full max-w-[520px] shadow-2xl">
            <div className="bar bar-butter">
              <div className="bar-dots" aria-hidden="true">
                <span className="bar-dot" />
                <span className="bar-dot" />
                <span className="bar-dot" />
              </div>
              <span className="bar-label">NEW SHOUT-OUT</span>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 id="hype-composer-title" className="text-[24px] font-extrabold text-[var(--ink)]">
                  Leave a note on the wall
                </h3>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Close shout-out composer"
                  className="w-9 h-9 rounded-full grid place-items-center hover:bg-[var(--mist)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                  Your name
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="e.g. Samira"
                    className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                  City / Country
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. Austin, US"
                    className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                Team name (optional)
                <input
                  type="text"
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  placeholder="e.g. Team Moss"
                  className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px]"
                />
              </label>

              <label className="flex flex-col gap-1 text-[13px] font-bold text-[var(--ink)]">
                Shout-out (max 220 chars)
                <textarea
                  rows={3}
                  maxLength={220}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share a win, thank a mentor, or hype your teammates..."
                  className="px-3.5 py-2.5 rounded-[12px] bg-[var(--cream)] border border-[var(--line)] text-[15px] resize-none"
                />
              </label>

              {error && (
                <p role="alert" className="text-[14px] font-bold text-[#9f2b2b]">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 text-[14px] font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-sun px-6 py-2.5 text-[15px] cursor-pointer">
                  Post shout-out
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
