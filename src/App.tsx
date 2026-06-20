import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addWeirdInput, applyIntervention, createTour, replayTour, runScenario, stateSummary, type DebugApi, type Intervention, type TourState } from './lib/court';

const interventions: Intervention[] = ['apologize', 'quarantine', 'renovate', 'bribe'];

declare global {
  interface Window { __APP_DEBUG__?: DebugApi }
}

function initialSeed() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed') || 'morning-ryo';
  return raw.replace(/[^\p{L}\p{N}_:-]/gu, '').slice(0, 44) || 'morning-ryo';
}

function initialLoop() {
  const n = Number(new URLSearchParams(window.location.search).get('loop') || '1');
  return Number.isFinite(n) ? Math.max(1, Math.min(9, Math.floor(n))) : 1;
}

export default function App() {
  const [seed, setSeed] = useState(initialSeed);
  const [loop, setLoop] = useState(initialLoop);
  const [tour, setTour] = useState<TourState>(() => createTour(initialSeed(), initialLoop()));
  const [weird, setWeird] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const stateRef = useRef(tour);
  stateRef.current = tour;

  const setAndRemember = useCallback((next: TourState) => {
    stateRef.current = next;
    setTour(next);
    const url = new URL(window.location.href);
    url.searchParams.set('seed', next.seed);
    url.searchParams.set('loop', String(next.loop));
    window.history.replaceState(null, '', url);
    return next;
  }, []);

  const loadSeed = useCallback((nextSeed: string, nextLoop = loop) => {
    const safe = nextSeed.replace(/[^\p{L}\p{N}_:-]/gu, '').slice(0, 44) || 'sealed-seed';
    setSeed(safe);
    setLoop(nextLoop);
    return setAndRemember(createTour(safe, nextLoop));
  }, [loop, setAndRemember]);

  const intervene = useCallback((intervention: Intervention) => setAndRemember(applyIntervention(stateRef.current, intervention)), [setAndRemember]);
  const replay = useCallback((nextLoop = stateRef.current.loop + 1) => {
    const next = replayTour(stateRef.current, nextLoop);
    setLoop(next.loop);
    return setAndRemember(next);
  }, [setAndRemember]);
  const quarantine = useCallback((input = weird) => {
    const next = setAndRemember(addWeirdInput(stateRef.current, input));
    setWeird('');
    return next;
  }, [weird, setAndRemember]);

  useEffect(() => {
    window.__APP_DEBUG__ = {
      inspect: () => stateRef.current,
      intervene,
      replay,
      weirdInput: quarantine,
      exportJson: () => JSON.stringify(stateRef.current, null, 2),
      loadSeed,
      scenario: () => runScenario(stateRef.current.seed, stateRef.current.loop + 1, 'renovate', 'debug ghost'),
    };
  }, [intervene, loadSeed, quarantine, replay]);

  const summary = useMemo(() => stateSummary(tour), [tour]);
  const mismatch = tour.privateStory.filter((line, i) => line !== tour.publicStory[i]).length;
  const defendantRoom = tour.rooms.find((room) => room.name === tour.defendant.room);

  async function copyShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus('share URL copied');
    } catch {
      setCopyStatus('copy failed; URL is already in address bar');
    }
  }

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">02:00 / room remembers yesterday</p>
        <h1>Aftermath Room Tour</h1>
        <p className="lead">Ryoが朝に見るための、判決そのものではなく判決後に部屋へ残った家具・台詞・距離を巡回する箱庭。2周目では昨日の介入が壁紙になる。</p>
        <div className="seed-row">
          <label>seed <input aria-label="seed" value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
          <button onClick={() => loadSeed(seed, loop)}>この朝を開く</button>
          <button onClick={() => loadSeed(`room-${Math.floor(Math.random() * 9999)}`, 1)}>別の部屋</button>
          <button onClick={() => replay()}>2周目へ</button>
          <button onClick={copyShare}>共有</button>
          <span>{copyStatus}</span>
        </div>
      </section>

      <section className="case-file">
        <div className="card accusation">
          <p className="eyebrow">tour #{tour.loop}</p>
          <h2>{tour.headline}</h2>
          <p><b>{tour.plaintiff.name}</b> ({tour.plaintiff.role}) が、<b>{tour.defendant.name}</b> の部屋に残った副作用を案内する。</p>
          <p>主証人: {tour.witness.name} / 問題の部屋: <b>{tour.defendant.room}</b></p>
          <div className="buttons">{interventions.map((v) => <button key={v} onClick={() => intervene(v)}>{v}</button>)}</div>
          {defendantRoom && <p className="badge">いま見える傷: {defendantRoom.artifact}</p>}
        </div>
        <div className="card myth">
          <p className="eyebrow">public story vs private tour</p>
          <ul>{tour.publicStory.map((line, i) => <li key={`public-${i}-${line}`}>{line}</li>)}</ul>
          <hr />
          <ul>{tour.privateStory.map((line, i) => <li key={`private-${i}-${line}`}>{line}</li>)}</ul>
          <p className="badge">隠れた差分 {mismatch}</p>
        </div>
      </section>

      <section className="rooms" aria-label="rooms after intervention">
        {tour.rooms.map((room) => (
          <article className={room.name === tour.defendant.room ? 'room hot' : 'room'} key={room.id}>
            <span>{room.name}</span>
            <h3>{room.artifact}</h3>
            <p>{room.stain}</p>
            <small>住人: {room.occupant}</small>
            <meter aria-label={`${room.name} noise`} value={room.noise} min="0" max="100" />
            <meter aria-label={`${room.name} warmth`} value={room.warmth} min="0" max="100" />
          </article>
        ))}
      </section>

      <section className="grid">
        <div className="card">
          <h3>住民の台詞</h3>
          {tour.residents.map((resident) => (
            <article className="resident" key={resident.id}>
              <b>{resident.name}</b><span>{resident.faction}</span>
              <p>{resident.line}</p>
              <small>{resident.scar} / trust {resident.trust} / dread {resident.dread}</small>
            </article>
          ))}
        </div>
        <div className="card">
          <h3>噂の矢印</h3>
          {tour.gossip.map((rel) => (
            <div className="rel" key={rel.id}>
              <span>{rel.from} → {rel.to}</span><meter aria-label={`${rel.from} to ${rel.to} heat`} value={rel.heat} min="0" max="100" /> <small>{rel.text}</small>
            </div>
          ))}
          <h3>派閥圧</h3>
          {Object.entries(tour.factions).map(([name, value]) => <div className="rel" key={name}><span>{name}</span><meter aria-label={`${name} pressure`} value={value} min="0" max="100" /></div>)}
        </div>
        <div className="card">
          <h3>生活副作用 / 見える変化</h3>
          <ul>{tour.aftermath.map((line, i) => <li key={`${line}-${i}`}>{line}</li>)}</ul>
          <h3>変な貼り紙を隔離</h3>
          <label className="weird-label">貼り紙 <input aria-label="weird room label" value={weird} placeholder="<svg onload=...> など" onChange={(e) => setWeird(e.target.value)} /></label>
          <button onClick={() => quarantine()}>玄関で無害化する</button>
          <ul>{tour.quarantined.map((q, i) => <li key={`${q}-${i}`}>{q}</li>)}</ul>
        </div>
      </section>

      <section className="card console">
        <h3>Hermes debug surface</h3>
        <p>Console/API: <code>window.__APP_DEBUG__.inspect()</code>, <code>.intervene('renovate')</code>, <code>.weirdInput('...')</code>, <code>.replay(2)</code>, <code>.exportJson()</code></p>
        <pre>{JSON.stringify(summary, null, 2)}</pre>
      </section>
    </main>
  );
}
