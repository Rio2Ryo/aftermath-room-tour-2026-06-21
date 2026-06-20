export type Intervention = 'apologize' | 'quarantine' | 'renovate' | 'bribe';

export type Resident = {
  id: string;
  name: string;
  role: string;
  room: string;
  faction: string;
  mood: string;
  line: string;
  scar: string;
  trust: number;
  dread: number;
};

export type Room = {
  id: string;
  name: string;
  artifact: string;
  stain: string;
  noise: number;
  warmth: number;
  occupant: string;
};

export type TourState = {
  seed: string;
  loop: number;
  headline: string;
  plaintiff: Resident;
  defendant: Resident;
  witness: Resident;
  residents: Resident[];
  rooms: Room[];
  factions: Record<string, number>;
  gossip: Array<{ id: string; from: string; to: string; text: string; heat: number }>;
  publicStory: string[];
  privateStory: string[];
  aftermath: string[];
  quarantined: string[];
  log: string[];
  intervention?: Intervention;
};

export type DebugApi = {
  inspect: () => TourState;
  intervene: (intervention: Intervention) => TourState;
  replay: (loop?: number) => TourState;
  weirdInput: (input: string) => TourState;
  exportJson: () => string;
  loadSeed: (seed: string, loop?: number) => TourState;
  scenario: () => TourState;
};

const names = [
  ['Mika', 'fridge archivist', 'Kitchen'],
  ['Ren', 'router monk', 'Entryway'],
  ['Sana', 'mirror notary', 'Bathroom'],
  ['Toma', 'sink witness', 'Kitchen'],
  ['Ichi', 'hallway lamp', 'Hallway'],
  ['Nagi', 'rice-cooker bailiff', 'Dining nook'],
  ['Yura', 'laundry oracle', 'Laundry'],
  ['Koh', 'balcony crow', 'Balcony'],
];
const factions = ['Receipt Choir', 'Leak Union', 'Quiet Furniture', 'Patch Goblins'];
const moods = ['speaks through labels', 'forgives in invoices', 'keeps night evidence', 'laughs only at leaks', 'prays to uptime', 'sulks in appliance hum'];
const charges = ['stole a private apology', 'moved the blame into the walls', 'sold a witness memory to breakfast', 'repainted guilt as maintenance', 'made the hallway choose sides', 'hid a confession under warm rice'];
const artifacts = ['apology wallpaper', 'witness jar shelf', 'chair turned toward the wall', 'blue tape constellation', 'tiny court bell', 'receipt garland', 'quarantine fern', 'locked breakfast tray'];
const stains = ['tea-colored shame', 'router-light bruises', 'soap bubbles spelling names', 'rice steam shaped like a grudge', 'crow footprints', 'mirror fog annotations'];
const aftermaths = ['breakfast now requires testimony', 'the hallway light refuses neutral colors', 'the accused room moves two centimeters away', 'a private witness jar starts breathing', 'the faction banner changes fabric', 'someone labels the sink “unreliable narrator”'];

function hash(seed: string) {
  let h = 2166136261;
  for (const c of seed) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: string) {
  let t = hash(seed) || 1;
  return () => {
    t += 0x6D2B79F5;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)]!;
const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

export function cleanInput(input: string) {
  return input
    .replace(/<\s*script/gi, 'script')
    .replace(/<\s*(img|svg|iframe)/gi, '$1')
    .replace(/on\w+\s*=/gi, 'event=')
    .replace(/[<>]/g, '')
    .slice(0, 120)
    .trim() || 'empty rumor wrapped in newspaper';
}

function residentsFor(seed: string, loop: number): Resident[] {
  const r = rng(`${seed}:residents:${loop}`);
  return names.map(([name, role, room], i) => ({
    id: `resident-${i}-${name.toLowerCase()}`,
    name,
    role,
    room,
    faction: factions[(i + Math.floor(r() * factions.length) + loop) % factions.length]!,
    mood: pick(r, moods),
    line: loop > 1
      ? `“昨日の判決が${room}の家具を変えた。${pick(r, aftermaths)}。”`
      : `“まだ誰も嘘を家具にしていない。たぶん。”`,
    scar: `${pick(r, artifacts)} from loop ${Math.max(1, loop - 1)}`,
    trust: clamp(38 + Math.floor(r() * 50) - loop * 2),
    dread: clamp(12 + Math.floor(r() * 65) + loop * 4),
  }));
}

export function createTour(seed = 'morning-ryo', loop = 1): TourState {
  const r = rng(`${seed}:tour:${loop}`);
  const residents = residentsFor(seed, loop);
  const plaintiffIndex = Math.floor(r() * residents.length);
  let defendantIndex = Math.floor(r() * residents.length);
  if (defendantIndex === plaintiffIndex) defendantIndex = (defendantIndex + 1 + loop) % residents.length;
  let witnessIndex = Math.floor(r() * residents.length);
  while (witnessIndex === plaintiffIndex || witnessIndex === defendantIndex) witnessIndex = (witnessIndex + 1) % residents.length;
  const plaintiff = residents[plaintiffIndex]!;
  const defendant = residents[defendantIndex]!;
  const witness = residents[witnessIndex]!;
  const charge = pick(r, charges);
  const rooms: Room[] = ['Entryway', 'Kitchen', 'Bathroom', 'Hallway', 'Dining nook', 'Laundry', 'Balcony'].map((name, i) => ({
    id: `room-${i}-${name.toLowerCase().replace(/\s/g, '-')}`,
    name,
    artifact: `${pick(r, artifacts)}${loop > 1 ? ` / loop-${loop} memorial` : ''}`,
    stain: pick(r, stains),
    noise: clamp(Math.floor(r() * 85) + loop * 3),
    warmth: clamp(65 - Math.floor(r() * 45) + (name === defendant.room ? -12 : 0)),
    occupant: residents.find((resident) => resident.room === name)?.name ?? 'no one admits living here',
  }));
  const publicStory = [
    `Public: ${plaintiff.name} says ${defendant.name} ${charge}.`,
    loop > 1 ? `Public loop ${loop}: the old verdict is now a decorative safety poster.` : 'Public: first tour, no official ghosts yet.',
  ];
  const privateStory = [
    `Private: ${plaintiff.name} needs ${defendant.name}'s faction to lose a chair.`,
    `Private: ${witness.name} saw ${pick(r, aftermaths)} and changed testimony twice.`,
  ];
  const gossip = residents.slice(0, 6).map((resident, i) => ({
    id: `gossip-${loop}-${i}-${resident.id}`,
    from: resident.name,
    to: residents[(i + defendantIndex + 2) % residents.length]!.name,
    text: `${resident.name} whispers that ${pick(r, aftermaths)} because ${defendant.name} ${charge}.`,
    heat: clamp(Math.floor(r() * 90) + loop * 2),
  }));
  return {
    seed,
    loop,
    headline: `${plaintiff.name} tours the aftermath of ${defendant.name}'s room`,
    plaintiff,
    defendant,
    witness,
    residents,
    rooms,
    factions: Object.fromEntries(factions.map((f) => [f, clamp(Math.floor(r() * 82) + loop * 4)])),
    gossip,
    publicStory,
    privateStory,
    aftermath: [pick(r, aftermaths), pick(r, aftermaths), `${defendant.room} displays ${pick(r, artifacts)}.`],
    quarantined: [],
    log: [`02:00 room tour unlocked.`, `${plaintiff.name} points at ${defendant.room}.`, `${witness.name} narrates the first scar.`],
  };
}

export const createCourt = createTour;

export function applyIntervention(state: TourState, intervention: Intervention): TourState {
  const roomIndex = state.rooms.findIndex((room) => room.name === state.defendant.room);
  const effects: Record<Intervention, { line: string; artifact: string; trust: number; dread: number; warmth: number }> = {
    apologize: { line: `${state.defendant.name} receives a public apology, but the wallpaper repeats it all morning.`, artifact: 'apology wallpaper with misspelled names', trust: 15, dread: -10, warmth: 10 },
    quarantine: { line: `${state.witness.name}'s testimony is sealed in a breathing jar near ${state.defendant.room}.`, artifact: 'breathing witness jar', trust: -8, dread: 18, warmth: -8 },
    renovate: { line: `${state.defendant.room} is renovated so aggressively that everyone forgets where guilt lived.`, artifact: 'fresh paint over visible guilt', trust: 8, dread: 8, warmth: 16 },
    bribe: { line: `The room accepts tea. The truth becomes a pleasant smell and a worse map.`, artifact: 'tea saucer covering a confession', trust: -5, dread: 14, warmth: 4 },
  };
  const effect = effects[intervention];
  const residents = state.residents.map((resident) => resident.id === state.defendant.id
    ? { ...resident, trust: clamp(resident.trust + effect.trust), dread: clamp(resident.dread + effect.dread), scar: `${resident.scar}; ${intervention}`,
      line: `“${effect.line} I will remember this as furniture.”` }
    : resident);
  const rooms = state.rooms.map((room, i) => i === roomIndex
    ? { ...room, artifact: effect.artifact, warmth: clamp(room.warmth + effect.warmth), noise: clamp(room.noise + Math.abs(effect.dread)) }
    : room);
  return {
    ...state,
    residents,
    rooms,
    defendant: residents.find((r) => r.id === state.defendant.id)!,
    intervention,
    aftermath: [...state.aftermath, effect.line, `${state.defendant.room} visibly changed: ${effect.artifact}.`],
    log: [...state.log, `intervention:${intervention} -> ${effect.line}`, `visual-scar:${state.defendant.room}:${effect.artifact}`, `loop ${state.loop + 1} will start from this rearranged room.`],
  };
}

export const applyVerdict = applyIntervention;

export function addWeirdInput(state: TourState, input: string): TourState {
  const cleaned = cleanInput(input);
  const targetIndex = state.rooms.findIndex((room) => room.name !== state.defendant.room);
  const safeIndex = targetIndex >= 0 ? targetIndex : 0;
  return {
    ...state,
    quarantined: [...state.quarantined, cleaned],
    privateStory: [...state.privateStory, `Quarantined hostile room label: ${cleaned}`],
    rooms: state.rooms.map((room, i) => i === safeIndex ? { ...room, artifact: `sealed weird label: ${cleaned.slice(0, 34)}` } : room),
    log: [...state.log, `quarantine:${cleaned}`, `${state.rooms[safeIndex]?.name ?? 'Entryway'} label replaced with safe text`],
  };
}

export function replayTour(previous: TourState, nextLoop = previous.loop + 1): TourState {
  const loop = Math.max(1, Math.min(9, Math.floor(nextLoop)));
  const next = createTour(previous.seed, loop);
  const lastVisible = previous.aftermath.at(-1) ?? 'the room remembers a quiet verdict';
  const lastRoom = previous.rooms.find((room) => room.name === previous.defendant.room);
  return {
    ...next,
    publicStory: [...next.publicStory, `Public replay: Ryo is shown the sanitized version of loop ${previous.loop}.`],
    privateStory: [...next.privateStory, `Private replay: ${lastVisible}`],
    aftermath: [`昨日の傷跡: ${lastVisible}`, lastRoom ? `${lastRoom.name} carried forward ${lastRoom.artifact}.` : 'a room carried forward an unnamed scar', ...next.aftermath],
    log: [...next.log, `replay-from-loop:${previous.loop}`, `carried-scar:${lastVisible}`],
  };
}

export function runScenario(seed = 'morning-ryo', loop = 2, intervention: Intervention = 'renovate', weird?: string) {
  let state = createTour(seed, loop);
  state = applyIntervention(state, intervention);
  if (weird) state = addWeirdInput(state, weird);
  return state;
}

export function stateSummary(state: TourState) {
  return {
    seed: state.seed,
    loop: state.loop,
    headline: state.headline,
    plaintiff: state.plaintiff.name,
    defendant: state.defendant.name,
    witness: state.witness.name,
    intervention: state.intervention ?? 'undecided',
    strongestFaction: Object.entries(state.factions).sort((a, b) => b[1] - a[1])[0],
    rooms: state.rooms.map((room) => `${room.name}: ${room.artifact}`),
    aftermath: state.aftermath,
    quarantined: state.quarantined,
    log: state.log,
  };
}
