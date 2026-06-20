import { runScenario, stateSummary, type Intervention } from '../src/lib/court.ts';

const args = process.argv.slice(2);
const validInterventions: Intervention[] = ['apologize', 'quarantine', 'renovate', 'bribe'];
const get = (name: string, fallback?: string) => {
  const exact = args.find((a) => a.startsWith(`--${name}=`));
  if (exact) return exact.split('=').slice(1).join('=');
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const seed = get('seed', 'morning-ryo')!;
const loopRaw = Number(get('loop', '2'));
const loop = Number.isFinite(loopRaw) ? Math.max(1, Math.min(9, Math.floor(loopRaw))) : 2;
const requested = get('intervention', get('verdict', 'renovate')) as Intervention;
const intervention = validInterventions.includes(requested) ? requested : 'renovate';
const weird = get('weird');
const json = args.includes('--json');
const state = runScenario(seed, loop, intervention, weird);

if (json) {
  console.log(JSON.stringify({ summary: stateSummary(state), state }, null, 2));
} else {
  const summary = stateSummary(state);
  console.log(`Aftermath Room Tour / ${summary.seed} / loop ${summary.loop}`);
  console.log(`${summary.headline}`);
  console.log(`plaintiff=${summary.plaintiff} defendant=${summary.defendant} witness=${summary.witness} intervention=${summary.intervention}`);
  console.log(`strongestFaction=${summary.strongestFaction?.[0]}:${summary.strongestFaction?.[1]}`);
  console.log(`rooms=${summary.rooms.join(' | ')}`);
  console.log(`aftermath=${summary.aftermath.join(' | ')}`);
  console.log(`log=${summary.log.join(' -> ')}`);
}
