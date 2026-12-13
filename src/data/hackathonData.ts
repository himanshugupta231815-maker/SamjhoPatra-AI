import type { HackMoment, HypePost } from '../utils/hackathonLogic';

export const GENERATED_PHOTOS = {
  lateNight: '/src/assets/images/moment_late_night_code_1797097051246.jpg',
  hardwareDesk: '/src/assets/images/moment_hardware_desk_1797097051072.jpg',
  teamWhiteboard: '/src/assets/images/moment_team_whiteboard_1797097054907.jpg',
  selfieVictory: '/src/assets/images/moment_selfie_victory_1797097052523.jpg',
  coffeeSketch: '/src/assets/images/moment_coffee_sketch_1797097054351.jpg',
  demoCelebration: '/src/assets/images/moment_demo_celebration_1797097053660.jpg',
} as const;

export type BarTone = 'mist' | 'butter' | 'sage' | 'clay';

export const BAR_CYCLE: BarTone[] = ['mist', 'butter', 'sage', 'clay'];

export const INITIAL_STATS = {
  participants: 1842,
  teams: 516,
  countries: 74,
  moments: 348,
};

export interface TimelineStep {
  phase: 'Now' | 'Next' | 'Then';
  barLabel: string;
  barTone: BarTone;
  status: 'past' | 'active' | 'upcoming';
  title: string;
  windowLabel: string;
  description: string;
  bullets: string[];
}

export const TIMELINE_STEPS: TimelineStep[] = [
  {
    phase: 'Now',
    barLabel: 'PHASE 01 · KICKOFF',
    barTone: 'mist',
    status: 'past',
    title: 'Form teams & lock your spark',
    windowLabel: 'May 1 – May 2',
    description:
      'Opening ceremony, idea-jam sessions, and teammate matching across every time zone.',
    bullets: [
      'Pick one of three build tracks',
      'Match with 1–4 teammates or ride solo',
      'Post your day-one desk setup on the wall',
    ],
  },
  {
    phase: 'Next',
    barLabel: 'PHASE 02 · LIVE NOW',
    barTone: 'butter',
    status: 'active',
    title: 'Build, ship & submit your demo',
    windowLabel: 'May 3 – May 8 · Active',
    description:
      'Six days of deep shipping with live mentor office hours, mini-challenges, and daily Polaroid drops.',
    bullets: [
      'Book 20-minute 1:1 mentor reviews',
      'Record a crisp 2-minute demo video',
      'Submit your repo & live link before the clock hits zero',
    ],
  },
  {
    phase: 'Then',
    barLabel: 'PHASE 03 · DEMO DAY',
    barTone: 'sage',
    status: 'upcoming',
    title: 'Live judging & awards showcase',
    windowLabel: 'May 9 – May 10',
    description:
      'Top finalists pitch live to founders and engineers, followed by track prizes and community awards.',
    bullets: [
      'Finalist live demos on main stage',
      '$18,000+ in grants, hardware & mentorship',
      'Permanent showcase archive for every team',
    ],
  },
];

export const SEED_MOMENTS: HackMoment[] = [
  {
    id: 'm-1',
    image: GENERATED_PHOTOS.teamWhiteboard,
    caption: 'Whiteboard architecture finally clicked at 4pm—EcoTrack flow is locked in!',
    author: 'Maya, Leo & Priya',
    handle: '@ecotrack.team',
    countryCode: 'US',
    countryName: 'United States',
    category: 'Building',
    mode: 'Teams',
    tiltDeg: -1.8,
    tapeTone: 'butter',
    timestamp: '2h ago',
    featured: true,
  },
  {
    id: 'm-2',
    image: GENERATED_PHOTOS.lateNight,
    caption: '2:14 AM sticky-note wall and fresh tea. The WebGL shader compiles cleanly now.',
    author: 'Nadia Benali',
    handle: '@nadiabuilds',
    countryCode: 'CA',
    countryName: 'Canada',
    category: 'Building',
    mode: 'Solo',
    tiltDeg: 2.1,
    tapeTone: 'mist',
    timestamp: '3h ago',
  },
  {
    id: 'm-3',
    image: GENERATED_PHOTOS.hardwareDesk,
    caption: 'Morning light + ESP32 sensor breadboard + custom 65% board. Ready for day 5.',
    author: 'Kenji Takahashi',
    handle: '@kenji_hw',
    countryCode: 'JP',
    countryName: 'Japan',
    category: 'Setup',
    mode: 'Solo',
    tiltDeg: -2.4,
    tapeTone: 'sage',
    timestamp: '5h ago',
  },
  {
    id: 'm-4',
    image: GENERATED_PHOTOS.selfieVictory,
    imageCropTop: true,
    caption: 'First hackathon solo build deployed! Peace signs from Bengaluru.',
    author: 'Anya Deshmukh',
    handle: '@anyaships',
    countryCode: 'IN',
    countryName: 'India',
    category: 'Selfie',
    mode: 'Solo',
    tiltDeg: 1.7,
    tapeTone: 'clay',
    timestamp: '6h ago',
  },
  {
    id: 'm-5',
    image: GENERATED_PHOTOS.coffeeSketch,
    caption: 'Iced matcha & pen-and-paper wireframes before touching a single line of React.',
    author: 'Clara Lindqvist',
    handle: '@clara.ux',
    countryCode: 'SE',
    countryName: 'Sweden',
    category: 'Setup',
    mode: 'Teams',
    tiltDeg: -1.3,
    tapeTone: 'butter',
    timestamp: '8h ago',
  },
  {
    id: 'm-6',
    image: GENERATED_PHOTOS.demoCelebration,
    caption: 'Demo video exported with 40 minutes to spare! High-five across the desk.',
    author: 'Tomás & Sam',
    handle: '@shipcrew26',
    countryCode: 'GB',
    countryName: 'United Kingdom',
    category: 'Fun',
    mode: 'Teams',
    tiltDeg: 2.4,
    tapeTone: 'mist',
    timestamp: '9h ago',
  },
  {
    id: 'm-7',
    image: GENERATED_PHOTOS.hardwareDesk,
    caption: 'Tuned our MIDI synth firmware on the breadboard—zero latency on USB audio.',
    author: 'Mateo Silva',
    handle: '@mateosynth',
    countryCode: 'BR',
    countryName: 'Brazil',
    category: 'Building',
    mode: 'Solo',
    tiltDeg: -2.1,
    tapeTone: 'clay',
    timestamp: '11h ago',
  },
  {
    id: 'm-8',
    image: GENERATED_PHOTOS.teamWhiteboard,
    caption: 'Peer critique session with mentors completely saved our onboarding flow.',
    author: 'Team Pollinate',
    handle: '@pollinate_hq',
    countryCode: 'DE',
    countryName: 'Germany',
    category: 'Fun',
    mode: 'Teams',
    tiltDeg: 1.5,
    tapeTone: 'sage',
    timestamp: '14h ago',
  },
];

export interface CountryTile {
  code: string;
  name: string;
  moments: number;
  activeNow?: boolean;
}

export const HACK_MAP_TILES: CountryTile[] = [
  { code: 'US', name: 'United States', moments: 86, activeNow: true },
  { code: 'IN', name: 'India', moments: 64, activeNow: true },
  { code: 'CA', name: 'Canada', moments: 38, activeNow: true },
  { code: 'GB', name: 'United Kingdom', moments: 29 },
  { code: 'DE', name: 'Germany', moments: 21, activeNow: true },
  { code: 'SG', name: 'Singapore', moments: 19 },
  { code: 'BR', name: 'Brazil', moments: 17 },
  { code: 'JP', name: 'Japan', moments: 15, activeNow: true },
  { code: 'AU', name: 'Australia', moments: 14 },
  { code: 'NG', name: 'Nigeria', moments: 13 },
  { code: 'KR', name: 'South Korea', moments: 11 },
  { code: 'FR', name: 'France', moments: 10 },
  { code: 'SE', name: 'Sweden', moments: 9 },
  { code: 'MX', name: 'Mexico', moments: 8 },
  { code: 'PL', name: 'Poland', moments: 7 },
  { code: 'ID', name: 'Indonesia', moments: 6 },
];

export interface AnnouncementItem {
  id: string;
  pinned?: boolean;
  barLabel: string;
  barTone: BarTone;
  date: string;
  title: string;
  body: string;
  tag: string;
}

export const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'a-1',
    pinned: true,
    barLabel: 'PINNED · SUBMISSION CHECKLIST',
    barTone: 'butter',
    date: 'May 6, 2026 · 09:00 UTC',
    title: 'Submission portal is open—submit early, edit until the deadline',
    body: 'You can create your draft submission right now and update your GitHub repo, live demo URL, and 2-minute walkthrough video as many times as you like before May 8 at 23:59 UTC.',
    tag: 'Action Required',
  },
  {
    id: 'a-2',
    barLabel: 'OFFICE HOURS · DESIGN & PITCH',
    barTone: 'mist',
    date: 'May 5, 2026 · 17:30 UTC',
    title: 'Extra 40 mentor slots added for demo polish & storytelling',
    body: 'Need a fresh pair of eyes on your landing page, architecture, or 120-second demo script? Mentors from Linear, Figma, and Stripe just opened evening slots across Americas, EMEA, and APAC.',
    tag: 'Mentorship',
  },
  {
    id: 'a-3',
    barLabel: 'COMMUNITY · POLAROID DROP',
    barTone: 'clay',
    date: 'May 4, 2026 · 14:00 UTC',
    title: 'Daily Moment of the Day winners receive limited Ryze field notebooks',
    body: 'Snap your late-night desk, whiteboard sketch, or teammate celebration using the Darkroom camera above. Every day we spotlight one builder moment on the front wall.',
    tag: 'Community',
  },
];

export const SCHEDULE_DATES = [
  {
    barLabel: 'DAY 01 · FRI',
    barTone: 'mist' as BarTone,
    date: 'May 1',
    title: 'Opening & Team Mixer',
    detail: '16:00 UTC kickoff livestream, track deep-dives, and speed-matching in Discord.',
  },
  {
    barLabel: 'DAYS 02–04',
    barTone: 'butter' as BarTone,
    date: 'May 2 – 4',
    title: 'Prototype Sprint',
    detail: 'Hands-on workshops on creative coding, local-first apps, and hardware prototyping.',
  },
  {
    barLabel: 'DAYS 05–07',
    barTone: 'sage' as BarTone,
    date: 'May 5 – 7',
    title: 'Mentor Office Hours',
    detail: '1:1 design critiques, code reviews, and mid-week Polaroid checkpoint drops.',
  },
  {
    barLabel: 'DAY 08 · SUN',
    barTone: 'clay' as BarTone,
    date: 'May 8',
    title: 'Final Submissions & Demo',
    detail: 'Projects freeze at 23:59 UTC. Live finalist showcase and awards follow May 9.',
  },
];

export interface TrackItem {
  index: '01' | '02' | '03';
  barLabel: string;
  barTone: BarTone;
  title: string;
  subtitle: string;
  description: string;
  prompts: string[];
  iconKind: 'tools' | 'community' | 'play';
}

export const TRACKS: TrackItem[] = [
  {
    index: '01',
    barLabel: 'TRACK 01 · CRAFT',
    barTone: 'mist',
    title: 'Tools for Thinking & Making',
    subtitle: 'Software that sharpens how people learn, write, code, or compose.',
    description:
      'Build tactile utilities, spatial notebooks, local-first study companions, or creative instruments that feel unmistakably handcrafted.',
    prompts: [
      'Visual debuggers & interactive explainers',
      'Calm study planners & knowledge canvases',
      'Browser-based synth, drawing, or typography studios',
    ],
    iconKind: 'tools',
  },
  {
    index: '02',
    barLabel: 'TRACK 02 · COMMONS',
    barTone: 'butter',
    title: 'Civic & Neighborhood Commons',
    subtitle: 'Practical technology rooted in real schools, streets, and ecosystems.',
    description:
      'Design accessible tools for local transit, climate resilience, mutual aid, campus life, or open civic datasets that make everyday life kinder.',
    prompts: [
      'Hyper-local resource maps & transit helpers',
      'Accessibility bridges for classrooms & libraries',
      'Open climate, water, or energy telemetry visualizers',
    ],
    iconKind: 'community',
  },
  {
    index: '03',
    barLabel: 'TRACK 03 · WONDER',
    barTone: 'clay',
    title: 'Playful Worlds & Odd Experiments',
    subtitle: 'Delightful games, kinetic toys, and internet artifacts built for joy.',
    description:
      'Skip the pitch deck. Ship something strange, expressive, and memorable—from multiplayer web toys and 3D postcards to hardware-backed gadgets.',
    prompts: [
      'Tiny browser games with crisp game feel',
      'Interactive 3D zines, shrines & digital gardens',
      'Weird clocks, ambient radios & playful bots',
    ],
    iconKind: 'play',
  },
];

export const PRIZE_PLACEMENTS = [
  {
    rank: '1st Place',
    barLabel: 'GRAND PRIZE · #01',
    barTone: 'butter' as BarTone,
    amount: '$5,000',
    perks: 'Builder grant + 6-month hardware & cloud credits + founder mentorship cohort',
    medal: 'gold' as const,
  },
  {
    rank: '2nd Place',
    barLabel: 'RUNNER UP · #02',
    barTone: 'mist' as BarTone,
    amount: '$3,000',
    perks: 'Builder grant + mechanical keyboard kit for every teammate + design critique',
    medal: 'silver' as const,
  },
  {
    rank: '3rd Place',
    barLabel: 'THIRD PLACE · #03',
    barTone: 'clay' as BarTone,
    amount: '$1,500',
    perks: 'Builder grant + studio headphones + featured editorial write-up on Ryze Journal',
    medal: 'bronze' as const,
  },
];

export const TRACK_PRIZE_CHIPS = [
  'Best Tools for Thinking — $1,200',
  'Best Civic Commons — $1,200',
  'Best Playful Experiment — $1,200',
  'Best Craft & Design — $800',
  'Best Solo Ship — $750',
  'Community Favorite — $750',
];

export const AGE_DIVISION_CHIPS = [
  'Middle School Builders (13–14) — $600',
  'High School Division (15–18) — $1,000',
  'University & Gap Year (18–24) — $1,000',
  'First-Time Hacker Award — $600',
];

export interface PersonCard {
  name: string;
  role: string;
  company: string;
  initials: string;
  accent: string;
  barTone: BarTone;
  group: 'Judge' | 'Organizer';
}

export const JUDGES_AND_ORGANIZERS: PersonCard[] = [
  {
    name: 'Elena Rostova',
    role: 'Staff Design Engineer',
    company: 'Linear',
    initials: 'ER',
    accent: '#2A3B31',
    barTone: 'mist',
    group: 'Judge',
  },
  {
    name: 'Marcus Vance',
    role: 'Co-Founder & CTO',
    company: 'Fieldnote Labs',
    initials: 'MV',
    accent: '#3F5A48',
    barTone: 'butter',
    group: 'Judge',
  },
  {
    name: 'Soraia Mendes',
    role: 'Creative Technologist',
    company: 'Studio Koto',
    initials: 'SM',
    accent: '#4F6D58',
    barTone: 'sage',
    group: 'Judge',
  },
  {
    name: 'Devon Okafor',
    role: 'Principal Systems Engineer',
    company: 'Cloudflare',
    initials: 'DO',
    accent: '#1B2420',
    barTone: 'clay',
    group: 'Judge',
  },
  {
    name: 'Hannah Park',
    role: 'Lead Organizer',
    company: 'Ryze Foundation',
    initials: 'HP',
    accent: '#2A3B31',
    barTone: 'mist',
    group: 'Organizer',
  },
  {
    name: 'Rohan Kulkarni',
    role: 'Community & Ops Lead',
    company: 'Ryze Foundation',
    initials: 'RK',
    accent: '#3F5A48',
    barTone: 'butter',
    group: 'Organizer',
  },
];

export interface MentorCard {
  id: string;
  name: string;
  role: string;
  specialty: string;
  initials: string;
  barTone: BarTone;
  bio: string;
  timezone: string;
}

export const MENTORS: MentorCard[] = [
  {
    id: 'men-1',
    name: 'Lina Al-Mansoor',
    role: 'Frontend Architect · Vercel',
    specialty: 'WebGL & Performance',
    initials: 'LA',
    barTone: 'mist',
    bio: 'Helps teams debug Three.js scenes, dial in responsive layouts, and ship sub-second demos without over-engineering.',
    timezone: 'UTC+1 · Berlin',
  },
  {
    id: 'men-2',
    name: 'Toby Chen',
    role: 'Product Designer · Figma',
    specialty: 'Typography & Storytelling',
    initials: 'TC',
    barTone: 'butter',
    bio: 'Reviews visual hierarchy, micro-interactions, and 2-minute demo narratives so judges grasp your idea in ten seconds.',
    timezone: 'UTC-7 · San Francisco',
  },
  {
    id: 'men-3',
    name: 'Amara Nwosu',
    role: 'Embedded Engineer · Adafruit',
    specialty: 'Hardware & Sensors',
    initials: 'AN',
    barTone: 'sage',
    bio: 'Guides microcontroller wiring, WebSerial bridges, and reliable sensor demos that will not fail live on stage.',
    timezone: 'UTC+0 · London',
  },
  {
    id: 'men-4',
    name: 'Gael Moreau',
    role: 'Indie Game Maker · Studio Moss',
    specialty: 'Game Feel & Audio',
    initials: 'GM',
    barTone: 'clay',
    bio: 'Specializes in procedural Web Audio sound design, snappy physics loops, and turning small prototypes into unforgettable toys.',
    timezone: 'UTC-4 · Montreal',
  },
  {
    id: 'men-5',
    name: 'Yuki Sato',
    role: 'Full-Stack Lead · Supabase',
    specialty: 'APIs & Local-First',
    initials: 'YS',
    barTone: 'mist',
    bio: 'Pairs with builders on crisp data modeling, auth flows, and offline-first sync architectures.',
    timezone: 'UTC+9 · Tokyo',
  },
  {
    id: 'men-6',
    name: 'Camila Herrera',
    role: 'Civic Data Designer · Code for All',
    specialty: 'Maps & Open Data',
    initials: 'CH',
    barTone: 'butter',
    bio: 'Turns messy public datasets into clear interactive maps, accessible tables, and compelling community stories.',
    timezone: 'UTC-5 · Bogota',
  },
];

export interface PartnerItem {
  id: string;
  name: string;
  tier: string;
  barTone: BarTone;
  tagline: string;
  mark: 'monolith' | 'orbit' | 'prism' | 'spark' | 'grid';
}

export const PARTNERS: PartnerItem[] = [
  {
    id: 'p-1',
    name: 'Vercel',
    tier: 'INFRASTRUCTURE',
    barTone: 'mist',
    tagline: 'Instant preview links for every team',
    mark: 'prism',
  },
  {
    id: 'p-2',
    name: 'Figma',
    tier: 'DESIGN CRAFT',
    barTone: 'butter',
    tagline: 'Pro seats & design critiques',
    mark: 'grid',
  },
  {
    id: 'p-3',
    name: 'Linear',
    tier: 'PRODUCT PARTNER',
    barTone: 'sage',
    tagline: 'Mentorship & craft awards',
    mark: 'orbit',
  },
  {
    id: 'p-4',
    name: 'Framework',
    tier: 'HARDWARE GRANT',
    barTone: 'clay',
    tagline: 'Modular builder hardware kits',
    mark: 'monolith',
  },
  {
    id: 'p-5',
    name: 'Cloudflare',
    tier: 'EDGE PARTNER',
    barTone: 'mist',
    tagline: 'Workers & global edge hosting',
    mark: 'spark',
  },
];

export interface CountryHackerStat {
  numericId: string; // ISO 3166-1 numeric string (matches world-atlas countries-110m.json)
  code: string;
  name: string;
  hackers: number;
  teams: number;
  lonLat: [number, number];
}

export const WORLD_HACKER_STATS: CountryHackerStat[] = [
  { numericId: '840', code: 'US', name: 'United States', hackers: 462, teams: 132, lonLat: [-98.5, 39.8] },
  { numericId: '356', code: 'IN', name: 'India', hackers: 318, teams: 94, lonLat: [78.9, 22.5] },
  { numericId: '124', code: 'CA', name: 'Canada', hackers: 174, teams: 49, lonLat: [-106.3, 56.1] },
  { numericId: '826', code: 'GB', name: 'United Kingdom', hackers: 129, teams: 37, lonLat: [-2.5, 54.2] },
  { numericId: '276', code: 'DE', name: 'Germany', hackers: 98, teams: 28, lonLat: [10.4, 51.1] },
  { numericId: '076', code: 'BR', name: 'Brazil', hackers: 76, teams: 22, lonLat: [-51.9, -14.2] },
  { numericId: '392', code: 'JP', name: 'Japan', hackers: 64, teams: 19, lonLat: [138.2, 36.2] },
  { numericId: '036', code: 'AU', name: 'Australia', hackers: 58, teams: 17, lonLat: [133.7, -25.2] },
  { numericId: '566', code: 'NG', name: 'Nigeria', hackers: 52, teams: 15, lonLat: [8.6, 9.0] },
  { numericId: '250', code: 'FR', name: 'France', hackers: 49, teams: 14, lonLat: [2.2, 46.2] },
  { numericId: '410', code: 'KR', name: 'South Korea', hackers: 44, teams: 13, lonLat: [127.7, 36.5] },
  { numericId: '484', code: 'MX', name: 'Mexico', hackers: 41, teams: 11, lonLat: [-102.5, 23.6] },
  { numericId: '616', code: 'PL', name: 'Poland', hackers: 37, teams: 10, lonLat: [19.1, 51.9] },
  { numericId: '752', code: 'SE', name: 'Sweden', hackers: 34, teams: 9, lonLat: [18.6, 60.1] },
  { numericId: '360', code: 'ID', name: 'Indonesia', hackers: 32, teams: 9, lonLat: [113.9, -0.7] },
  { numericId: '528', code: 'NL', name: 'Netherlands', hackers: 29, teams: 8, lonLat: [5.2, 52.1] },
  { numericId: '724', code: 'ES', name: 'Spain', hackers: 27, teams: 7, lonLat: [-3.7, 40.4] },
  { numericId: '032', code: 'AR', name: 'Argentina', hackers: 24, teams: 6, lonLat: [-63.6, -38.4] },
  { numericId: '792', code: 'TR', name: 'Turkey', hackers: 21, teams: 6, lonLat: [35.2, 38.9] },
  { numericId: '404', code: 'KE', name: 'Kenya', hackers: 19, teams: 5, lonLat: [37.9, 0.0] },
  { numericId: '710', code: 'ZA', name: 'South Africa', hackers: 18, teams: 5, lonLat: [22.9, -30.5] },
  { numericId: '704', code: 'VN', name: 'Vietnam', hackers: 16, teams: 4, lonLat: [108.2, 14.0] },
  { numericId: '170', code: 'CO', name: 'Colombia', hackers: 14, teams: 4, lonLat: [-74.2, 4.5] },
  { numericId: '554', code: 'NZ', name: 'New Zealand', hackers: 11, teams: 3, lonLat: [174.8, -40.9] },
];

export const SEED_HYPE_POSTS: HypePost[] = [
  {
    id: 'h-1',
    author: 'Zara K.',
    country: 'Toronto, CA',
    team: 'LeafNote',
    message:
      'Just built our first custom canvas brush engine from scratch after three mentor tips. Best hackathon energy I have ever felt online.',
    fire: 24,
    heart: 19,
    barTone: 'butter',
    createdAt: '1h ago',
  },
  {
    id: 'h-2',
    author: 'Diego Morales',
    country: 'Monterrey, MX',
    team: 'Solo Builder',
    message:
      'Eight days is honestly the sweet spot. Actually got 8 hours of sleep AND shipped clean tests for my transit visualizer.',
    fire: 31,
    heart: 27,
    barTone: 'mist',
    createdAt: '2h ago',
  },
  {
    id: 'h-3',
    author: 'Aisha & Mei',
    country: 'Singapore / Lagos',
    team: 'SunDial FM',
    message:
      'Matched in the Ryze team channel across 7 time zones—we hand off commits like a relay race every morning!',
    fire: 42,
    heart: 38,
    barTone: 'clay',
    createdAt: '4h ago',
  },
  {
    id: 'h-4',
    author: 'Nikhil Rao',
    country: 'Hyderabad, IN',
    team: 'BrailleSketch',
    message:
      'Huge shout-out to Camila for helping us clean up 14k rows of open school accessibility data in 20 minutes flat.',
    fire: 19,
    heart: 29,
    barTone: 'sage',
    createdAt: '5h ago',
  },
  {
    id: 'h-5',
    author: 'Freja Holm',
    country: 'Stockholm, SE',
    team: 'PocketSynth',
    message:
      'My little browser synthesizer finally has polyphony and a tape wobble knob. Cannot wait to play it live on Demo Day.',
    fire: 28,
    heart: 22,
    barTone: 'butter',
    createdAt: '7h ago',
  },
  {
    id: 'h-6',
    author: 'Lucas Meyer',
    country: 'Munich, DE',
    team: 'CivicTree',
    message:
      'First time ever touching Three.js and our neighborhood canopy map actually runs at 60fps. Let’s gooo!',
    fire: 17,
    heart: 15,
    barTone: 'mist',
    createdAt: '9h ago',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Who can participate in Ryze Hacks 2026?',
    a: 'Any student aged 13–24 anywhere in the world—middle school, high school, gap year, or university. First-time builders, designers, hardware tinkerers, and seasoned engineers are all welcome.',
  },
  {
    q: 'Why eight days instead of a 24-hour sprint?',
    a: 'Great ideas deserve real craft and real sleep. An eight-day window lets you balance classes, explore ambitious concepts across time zones, get mentor feedback, and ship something you genuinely want to keep using.',
  },
  {
    q: 'Do I need a team before registering?',
    a: 'Not at all. You can build solo or in teams of up to 4 people. Use our Find a Teammate board or opening-day speed mixer to meet builders who complement your skills.',
  },
  {
    q: 'What does it cost to join?',
    a: 'Ryze Hacks 2026 is 100% free for every participant—including workshops, 1:1 mentor sessions, partner tool credits, and global prize shipping.',
  },
  {
    q: 'Can we use open-source libraries, design kits, or hardware?',
    a: 'Yes! Open-source frameworks, fonts, public APIs, and microcontrollers are fair game. All core project code, designs, and assets created for your entry must be built during the May 1–8 hackathon window.',
  },
  {
    q: 'What do we need to submit by the deadline?',
    a: 'A public repository or source link, a live playable or viewable URL (or hardware walkthrough), a short project write-up, and a 2-minute demo video showing your build in action.',
  },
];

export const NAV_SECTIONS = [
  { id: 'action-hub', label: 'Submit' },
  { id: 'moments', label: 'Moments' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'prizes', label: 'Prizes' },
  { id: 'world', label: 'World' },
  { id: 'hype', label: 'Hype' },
  { id: 'faq', label: 'FAQ' },
] as const;
