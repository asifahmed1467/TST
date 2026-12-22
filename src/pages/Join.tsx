// /join — recruitment (§5.5). Requirements + tryout steps from club.config; contact buttons hide when empty.
import { useRef, type ReactNode } from 'react';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { club } from '@/config/club.config';
import { useBreathe, useIgnite, useOrbit } from '@/motion';

const CONTACTS: { key: keyof typeof club.socials; label: string; hint: string }[] = [
  { key: 'discord', label: 'Discord', hint: 'Fastest way in. Say hi with your gamertag.' },
  { key: 'whatsapp', label: 'WhatsApp', hint: 'Message the captains directly.' },
  { key: 'facebook', label: 'Facebook', hint: 'Follow and message the club page.' },
  { key: 'youtube', label: 'YouTube', hint: 'Watch match highlights first.' },
  { key: 'tiktok', label: 'TikTok', hint: 'Clips and goals.' },
];

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <Reveal as="li" delay={n * 0.08} className="glass relative flex flex-col gap-3 p-6">
      <span
        aria-hidden
        className="font-mono text-5xl font-bold leading-none"
        style={{ color: 'transparent', WebkitTextStroke: '1.5px color-mix(in srgb, var(--aura-2) 70%, transparent)' }}
      >
        {String(n).padStart(2, '0')}
      </span>
      <h3 className="font-display text-lg font-bold uppercase leading-tight text-text-hi">{title}</h3>
      <p className="text-text-mid">{text}</p>
    </Reveal>
  );
}

function Check({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border" style={{ borderColor: 'var(--aura-2)', boxShadow: '0 0 10px color-mix(in srgb, var(--aura-2) 60%, transparent)' }}>
        <svg viewBox="0 0 24 24" className="h-3 w-3 fill-none stroke-[var(--aura-2)]" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>
      </span>
      <span className="text-text-hi">{children}</span>
    </li>
  );
}

export default function Join() {
  const head = useRef<HTMLDivElement>(null);
  const ringA = useRef<HTMLDivElement>(null);
  const ringB = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  useIgnite(head, { y: 24 });
  useOrbit(ringA, { period: 28 });
  useOrbit(ringB, { period: 40, direction: -1 });
  useBreathe(halo);
  const contacts = CONTACTS.filter((c) => Boolean(club.socials[c.key]));

  return (
    <main id="main" className="page-shell" aria-labelledby="page-title">
      <PageMeta
        title={`Join the club — tryouts & requirements | ${club.name}`}
        description={`Want to play for ${club.name}? See the requirements, how tryouts work and how to reach us.`}
        path="/join"
      />
      <div aria-hidden className="page-glow" />
      <div className="relative mx-auto max-w-6xl">
        <div ref={head} className="grid items-center gap-10 md:grid-cols-[1.4fr_1fr]">
          <PageHeader eyebrow="Recruitment" title="Join the club" lead={`${club.name} is always looking for players who bring energy. Here is how to step into the aura.`} />
          <div aria-hidden className="relative mx-auto hidden h-56 w-56 place-items-center md:grid">
            <div ref={halo} className="absolute inset-6 rounded-full blur-3xl" style={{ background: 'var(--grad-nebula)', opacity: 0.45 }} />
            <div ref={ringA} className="portal-ring absolute inset-0" />
            <div ref={ringB} className="portal-ring portal-ring--b absolute inset-7" />
            <img src={club.crest} alt="" width={56} height={64} className="relative h-16 w-auto" />
          </div>
        </div>

        <Reveal as="section" aria-labelledby="req-title" className="mt-16 md:mt-24">
          <SectionHeading id="req-title" eyebrow="Before you apply" title="Requirements" />
          <ul className="glass mt-8 grid gap-4 p-6 md:grid-cols-2 md:p-8" aria-label="Requirements">
            {club.joinRequirements.map((r) => (
              <Check key={r}>{r}</Check>
            ))}
          </ul>
        </Reveal>

        <section aria-labelledby="steps-title" className="mt-16 md:mt-24">
          <Reveal>
            <SectionHeading id="steps-title" eyebrow="The tryout" title="How it works" />
          </Reveal>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Tryout steps">
            {club.tryoutSteps.slice(0, 4).map((s, i) => (
              <Step key={s.title} n={i + 1} title={s.title} text={s.text} />
            ))}
          </ol>
        </section>

        <Reveal as="section" aria-labelledby="contact-title" className="mt-16 md:mt-24">
          <SectionHeading id="contact-title" eyebrow="Get in touch" title="Reach out" />
          {contacts.length === 0 ? (
            <p className="glass mt-8 max-w-xl p-6 text-text-mid" role="status">
              Recruitment channels open soon. Check back shortly, or follow the club on social media once links are published.
            </p>
          ) : (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {contacts.map((c) => (
                <li key={c.key} className="glass flex flex-col items-start gap-4 p-6">
                  <p className="text-text-mid">{c.hint}</p>
                  <MagneticButton href={club.socials[c.key] as string} target="_blank" rel="noopener noreferrer" variant="primary">
                    {c.label}
                    <span className="sr-only"> (opens in new tab)</span>
                  </MagneticButton>
                </li>
              ))}
            </ul>
          )}
          {/* TODO(form): v2 tryout application form (name, gamertag, position, availability).
              No backend in v1, so buttons open the club's external channels. */}
        </Reveal>
      </div>
    </main>
  );
}
