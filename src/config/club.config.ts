export interface ClubConfig {
  name: string;
  shortName: string;
  tagline: string;
  manifesto: string;
  crest: string;
  foundedYear: number;
  /** Override --aura-1 / --aura-2. Leave as-is for default violet/cyan. */
  theme: { primary: string; secondary: string; accent: string; legend: string };
  socials: { discord?: string; youtube?: string; facebook?: string; tiktok?: string; whatsapp?: string };
  stats: { matches: number; wins: number; goals: number };
  joinRequirements: string[];
  tryoutSteps: { title: string; text: string }[];
  defaultFormation: string;
  siteUrl: string;
}

export const club: ClubConfig = {
  name: 'The Scout of Titans',
  shortName: 'TST',
  tagline: 'Where titans are scouted and legends are forged.',
  manifesto:
    'We are not a team that plays the game. We are the energy that fills the stadium. Every pass is a spark, every goal a surge, every match a legend still being written.',
  crest: '/club/crest.png',
  foundedYear: 2024,
  theme: { primary: '#FFB703', secondary: '#2FD8FF', accent: '#FF4D6D', legend: '#FFF0A8' },
  socials: { discord: '', youtube: '', facebook: '', tiktok: '', whatsapp: '' },
  stats: { matches: 120, wins: 84, goals: 312 },
  joinRequirements: [
    'Active on eFootball at least 4 days a week',
    'Microphone and respectful team communication',
    'Willingness to follow the club formation and roles',
    'Available for scheduled league and cup matches',
  ],
  tryoutSteps: [
    { title: 'Reach out', text: 'Contact us on Discord or WhatsApp with your gamertag.' },
    { title: 'Trial matches', text: 'Play 2–3 friendly matches with the squad.' },
    { title: 'Review', text: 'Captains review your teamwork and consistency.' },
    { title: 'Welcome', text: 'Receive your jersey number and enter the squad.' },
  ],
  defaultFormation: '4-3-3',
  siteUrl: 'https://the-scout-of-titans.vercel.app',
};
