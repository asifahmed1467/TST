// Click-to-load YouTube facade: no third-party request until the user asks for the video.
import { useRef, useState } from 'react';
import { AuraButton } from './AuraButton';

/** Returns the 11-char video id for youtube.com / youtu.be URLs, else null. */
export function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') ?? (/^\/(embed|shorts|live)\//.test(u.pathname) ? u.pathname.split('/')[2] : null);
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function YouTubeFacade({ url, title }: { url: string; title: string }) {
  const id = parseYouTubeId(url);
  const [loaded, setLoaded] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  if (!id) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
        {title}
        <span className="sr-only"> (opens in new tab)</span>
      </a>
    );
  }
  return (
    <div ref={wrap} className="relative aspect-video w-full overflow-hidden rounded-[20px]" style={{ boxShadow: 'var(--glow-soft)' }}>
      {loaded ? (
        <iframe
          title={title}
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <AuraButton
          idle
          onClick={() => setLoaded(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 grid w-full place-items-center overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse at 50% 60%, color-mix(in srgb, var(--aura-1) 40%, transparent), transparent 70%), linear-gradient(160deg, var(--void-2), var(--void))',
          }}
        >
          <span aria-hidden className="grid h-16 w-16 place-items-center rounded-full border border-white/20 bg-black/40 backdrop-blur-md md:h-20 md:w-20" style={{ boxShadow: 'var(--glow-charged)' }}>
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7 fill-[var(--text-hi)]">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-8 text-left font-mono text-xs uppercase tracking-[0.16em] text-text-hi">
            {title}
          </span>
        </AuraButton>
      )}
    </div>
  );
}

export default YouTubeFacade;
