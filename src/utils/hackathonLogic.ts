export type MomentCategory = 'All' | 'Building' | 'Selfie' | 'Setup' | 'Fun';
export type MomentMode = 'Everyone' | 'Solo' | 'Teams';

export interface HackMoment {
  id: string;
  image: string;
  imageCropTop?: boolean;
  caption: string;
  author: string;
  handle: string;
  countryCode: string;
  countryName: string;
  category: Exclude<MomentCategory, 'All'>;
  mode: Exclude<MomentMode, 'Everyone'>;
  tiltDeg: number;
  tapeTone: 'butter' | 'mist' | 'clay' | 'sage';
  timestamp: string;
  featured?: boolean;
}

export interface HypePost {
  id: string;
  author: string;
  country: string;
  team?: string;
  message: string;
  fire: number;
  heart: number;
  barTone: 'mist' | 'butter' | 'sage' | 'clay';
  createdAt: string;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

export function computeCountdown(targetMs: number, nowMs: number): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff === 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, expired: false };
}

export interface Spring2DState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function stepSpring2D(
  state: Spring2DState,
  targetX: number,
  targetY: number,
  dt: number,
  stiffness = 16,
  damping = 5.2,
): Spring2DState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  const ax = (targetX - state.x) * stiffness - state.vx * damping;
  const ay = (targetY - state.y) * stiffness - state.vy * damping;
  const vx = state.vx + ax * clampedDt;
  const vy = state.vy + ay * clampedDt;
  return {
    x: state.x + vx * clampedDt,
    y: state.y + vy * clampedDt,
    vx,
    vy,
  };
}

export interface HeroScrollTransform {
  hp: number;
  rotY: number;
  rotX: number;
  zOffset: number;
  stickerSpread: number;
}

export function computeHeroScrollTransform(
  scrollY: number,
  viewportHeight: number,
): HeroScrollTransform {
  const safeHeight = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 1;
  const safeScroll = Number.isFinite(scrollY) ? scrollY : 0;
  const hp = Math.max(0, Math.min(1.6, safeScroll / safeHeight));
  return {
    hp,
    rotY: hp * 0.9,
    rotX: hp === 0 ? 0 : -hp * 0.7,
    zOffset: hp === 0 ? 0 : -hp * 9,
    stickerSpread: hp * 2.4,
  };
}

export interface ViewportMetrics {
  width: number;
  height: number;
  aspect: number;
  visibleHeight: number;
  visibleWidth: number;
  ppu: number;
  headlinePlaneW: number;
  headlinePlaneH: number;
}

export function computeViewportMetrics(
  rawWidth: number,
  rawHeight: number,
  fovDeg = 45,
  camZ = 14,
): ViewportMetrics {
  const width = Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 1440;
  const height = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 900;
  const safeFov = Number.isFinite(fovDeg) && fovDeg > 1 && fovDeg < 179 ? fovDeg : 45;
  const safeCamZ = Number.isFinite(camZ) && camZ > 0 ? camZ : 14;

  const aspect = width / height;
  const visibleHeight = 2 * Math.tan((safeFov * Math.PI) / 360) * safeCamZ;
  const visibleWidth = visibleHeight * aspect;
  const ppu = height / visibleHeight;
  const headlinePlaneW = Math.min(14.4, Math.max(4.4, visibleWidth * 0.84));
  const headlinePlaneH = headlinePlaneW * (820 / 2048);

  return {
    width,
    height,
    aspect,
    visibleHeight,
    visibleWidth,
    ppu,
    headlinePlaneW,
    headlinePlaneH,
  };
}

export interface OrbitAngles {
  yaw: number;
  pitch: number;
}

export function clampOrbitAngles(
  yaw: number,
  pitch: number,
  maxYaw = 1.15,
  maxPitch = 0.62,
): OrbitAngles {
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safePitch = Number.isFinite(pitch) ? pitch : 0;
  return {
    yaw: Math.max(-maxYaw, Math.min(maxYaw, safeYaw)),
    pitch: Math.max(-maxPitch, Math.min(maxPitch, safePitch)),
  };
}

export function computeOrbitCameraPosition(
  yaw: number,
  pitch: number,
  radius: number,
  baseY: number,
): { x: number; y: number; z: number } {
  const safeR = Number.isFinite(radius) && radius > 0 ? radius : 14;
  const safeBaseY = Number.isFinite(baseY) ? baseY : 0;
  const clamped = clampOrbitAngles(yaw, pitch);
  const cosPitch = Math.cos(clamped.pitch);
  return {
    x: Math.sin(clamped.yaw) * cosPitch * safeR,
    y: safeBaseY + Math.sin(clamped.pitch) * safeR,
    z: Math.cos(clamped.yaw) * cosPitch * safeR,
  };
}

export function filterMoments(
  moments: HackMoment[],
  filters: { category: MomentCategory; mode: MomentMode; query: string },
): HackMoment[] {
  const normalizedQuery = filters.query.trim().toLowerCase();
  return moments.filter((m) => {
    if (filters.category !== 'All' && m.category !== filters.category) return false;
    if (filters.mode !== 'Everyone' && m.mode !== filters.mode) return false;
    if (normalizedQuery) {
      const haystack = `${m.caption} ${m.author} ${m.handle} ${m.countryName} ${m.category}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function splitOdometerDigits(value: number, minDigits = 4): number[] {
  const safe = Math.max(0, Math.floor(value));
  const str = String(safe).padStart(minDigits, '0');
  return str.split('').map((ch) => Number(ch));
}

export const CHOROPLETH_TIERS = [
  '#EAE6DC', // Tier 0: 0 hackers
  '#D6E0C8', // Tier 1: --mist
  '#A9C0A0', // Tier 2: --sage
  '#6E8D72', // Tier 3: mid-moss
  '#3F5A48', // Tier 4: --moss
  '#1B2420', // Tier 5: --ink
] as const;

export function getCountryTier(count: number, maxCount: number): number {
  if (count <= 0 || maxCount <= 0) return 0;
  const ratio = count / maxCount;
  if (ratio >= 0.55) return 5;
  if (ratio >= 0.25) return 4;
  if (ratio >= 0.11) return 3;
  if (ratio >= 0.04) return 2;
  return 1;
}

export function getCountryTierColor(count: number, maxCount: number): string {
  return CHOROPLETH_TIERS[getCountryTier(count, maxCount)];
}

export function toggleHypeReaction(
  post: HypePost,
  kind: 'fire' | 'heart',
  alreadyReacted: boolean,
): HypePost {
  const delta = alreadyReacted ? -1 : 1;
  return {
    ...post,
    [kind]: Math.max(0, post[kind] + delta),
  };
}

export function validateRegistrationInput(input: {
  name: string;
  email: string;
  country: string;
  track: string;
}): string | null {
  if (input.name.trim().length < 2) return 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return 'Please enter a valid email address.';
  }
  if (!input.country.trim()) return 'Please select your country.';
  if (!input.track.trim()) return 'Please pick a track.';
  return null;
}

export function validateMomentInput(input: {
  image: string;
  caption: string;
  author: string;
  okToShare: boolean;
}): string | null {
  if (!input.image) return 'Upload or pick a snapshot first.';
  if (input.author.trim().length < 2) return 'Add your name or handle.';
  if (input.caption.trim().length < 4) return 'Write a short caption (at least 4 characters).';
  if (input.caption.trim().length > 140) return 'Caption must be 140 characters or fewer.';
  if (!input.okToShare) return 'Stamp "OK TO SHARE" to publish on the wall.';
  return null;
}

export function validateHypeInput(input: {
  author: string;
  country: string;
  message: string;
}): string | null {
  if (input.author.trim().length < 2) return 'Enter your name or team name.';
  if (input.country.trim().length < 2) return 'Add your country or city.';
  if (input.message.trim().length < 6) return 'Write a shout-out (at least 6 characters).';
  if (input.message.trim().length > 220) return 'Keep shout-outs under 220 characters.';
  return null;
}
