'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Plan, SkillView } from '@/lib/rules';
import { hours, plural, vacancies } from '@/lib/client';
import { AddVacancy } from './AddVacancy';
import { EDGES, GOAL, SPOTS } from './layout-map';
import { Top } from './Top';

export type MapSkill = SkillView & { evidence: string; task: { title: string; hours: number } | null };
type Props = { plan: Omit<Plan, 'skills'> & { demoData: boolean }; skills: MapSkill[]; demoUser: boolean };
type View = { x: number; y: number; z: number; moved: boolean };

const SIZE = { closed: 36, open: 36, locked: 32, next: 52 };
const kind = (s: SkillView, next: string | null) => (s.id === next ? 'next' : s.state);

export function SkillMap({ plan, skills, demoUser }: Props) {
  const byId = Object.fromEntries(skills.map((s) => [s.id, s]));
  const [picked, setPicked] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1, moved: false });
  const [shown, setShown] = useState(false);
  const [adding, setAdding] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const sel = byId[picked ?? plan.next ?? ''] ?? null;
  const focus = SPOTS[plan.next ?? ''] ?? GOAL;

  const fit = useCallback(() => {
    const el = stage.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (w < 900) setView({ z: 0.8, x: w * 0.36 - focus.x * 0.8, y: h * 0.42 - focus.y * 0.8, moved: false });
    else {
      const z = Math.min(w / 1440, h / 900);
      setView({ z, x: (w - 1440 * z) / 2, y: (h - 900 * z) / 2, moved: false });
    }
    setShown(true);
  }, [focus.x, focus.y]);

  useEffect(() => {
    fit();
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      setView((v) => {
        const z = Math.max(0.4, Math.min(2.2, v.z * Math.exp(-e.deltaY * 0.0015))), k = z / v.z;
        return { z, x: px - (px - v.x) * k, y: py - (py - v.y) * k, moved: true };
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('resize', fit);
    return () => {
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('resize', fit);
    };
  }, [fit]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button')) return;
    drag.current = { x: e.clientX, y: e.clientY, ox: view.x, oy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) setView((v) => ({ ...v, x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y, moved: true }));
  };
  const up = () => { drag.current = null; };

  const near = new Set(hot ? [hot, ...EDGES.flatMap(([a, b]) => (a === hot ? [b] : b === hot ? [a] : []))] : []);
  const dim = (id: string): CSSProperties => ({ opacity: hot && !near.has(id) ? 0.25 : 1 });
  const at = (id: string) => (id === 'goal' ? GOAL : SPOTS[id]);
  const done = skills.filter((s) => s.state === 'closed').length, left = skills.length - done;

  return (
    <main className="map">
      <div ref={stage} className="stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="world" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.z})`, visibility: shown ? 'visible' : 'hidden' }}>
          <svg className="lines" width="1440" height="900" aria-hidden="true">
            {EDGES.map(([a, b, ax, ay, bx, by, main]) => {
              const A = at(a), B = at(b);
              const live = byId[a]?.state === 'closed' && (byId[b]?.state === 'closed' || b === plan.next || (b === 'goal' && !left));
              return (
                <path key={a + b} d={`M${A.x} ${A.y}C${A.x + ax} ${A.y + ay} ${B.x + bx} ${B.y + by} ${B.x} ${B.y}`}
                  stroke={live ? '#4fe066' : main ? '#d8d8d8' : '#7d7d7d'} strokeWidth={live || main ? 3 : 2}
                  strokeDasharray={live ? undefined : main ? '0 10' : '0 8'} opacity={hot && a !== hot && b !== hot ? 0.2 : 1} />
              );
            })}
          </svg>
          {skills.map((s) => {
            const k = kind(s, plan.next), size = SIZE[k], p = SPOTS[s.id];
            const cap: CSSProperties = k === 'next' && p.cap === 'side' ? { left: size + 12, top: size / 2 - 4 }
              : p.cap === 'below' ? { left: '50%', top: size + 8, transform: 'translateX(-50%)', textAlign: 'center' }
              : p.cap === 'above' ? { left: '50%', bottom: size + 8, transform: 'translateX(-50%)', textAlign: 'center' }
              : { left: size / 2 + 4, top: size + 4 };
            const meta = s.state === 'closed' ? 'пройдено' : k === 'next' ? `ты здесь, просят в ${s.wanted} из ${plan.total}` : `${s.wanted} из ${plan.total}`;
            return (
              <div key={s.id} className={`node ${k}${sel?.id === s.id ? ' sel' : ''}`} style={{ left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, ...dim(s.id) }}>
                <button type="button" aria-pressed={sel?.id === s.id} aria-label={`${s.name}, ${meta}`} onClick={() => setPicked(s.id)}
                  onPointerEnter={() => setHot(s.id)} onPointerLeave={() => setHot(null)} onFocus={(e) => e.target.matches(':focus-visible') && setHot(s.id)} onBlur={() => setHot(null)}>
                  <svg aria-hidden="true" width={k === 'next' ? 26 : 18} height={k === 'next' ? 26 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={p.icon} /></svg>
                </button>
                <div className="cap" style={cap}><b>{s.name}</b><span>{meta}</span></div>
              </div>
            );
          })}
          <div className={`goal${left ? '' : ' won'}`} style={{ left: GOAL.x - 28, top: GOAL.y - 28, width: 56, height: 56, ...dim('goal') }}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 21V4M7 5h11l-3 4 3 4H7" /></svg>
            <div><b>Middle</b><span>продуктовый дизайнер</span></div>
          </div>
        </div>
      </div>

      <header>
        <Top><button type="button" className="btn line" onClick={() => setAdding(true)}>Добавить<span className="wide">&nbsp;вакансию</span></button></Top>
        <h1>{left ? <>{done} {plural(done, 'навык пройден', 'навыка пройдено', 'навыков пройдено')},<br />до middle ещё {left}</> : <>Все навыки пройдены,<br />пора откликаться</>}</h1>
        {(plan.demoData || demoUser) && <p className="small soft">{demoUser ? 'Это пример профиля. ' : 'Вакансии для примера'}{demoUser && <Link href="/start">Начать со своими кейсами</Link>}</p>}
      </header>

      <Card skill={sel} plan={plan} names={(ids) => ids.map((i) => `«${byId[i].name}»`).join(' и ')} toNext={() => setPicked(null)} />
      {view.moved && <button type="button" className="btn text fit" onClick={fit}>Показать всю карту</button>}
      <AddVacancy open={adding} onClose={() => setAdding(false)} />
    </main>
  );
}

function Card({ skill: s, plan, names, toNext }: { skill: MapSkill | null; plan: Props['plan']; names: (ids: string[]) => string; toNext: () => void }) {
  if (!s) {
    return (
      <section className="card go" aria-label="Итог">
        <div><h2>Ты закрываешь все навыки</h2><p>Добавляй вакансии, которые нравятся: если в них появится новое, карта это покажет.</p></div>
        <Link className="btn black" href="/works">Посмотреть работы</Link>
      </section>
    );
  }
  const isNext = s.id === plan.next;
  if (s.state === 'open' && s.task) {
    const gain = s.gain ? `Откроет ещё ${vacancies(s.gain)}: было ${plan.covered} из ${plan.total}, станет ${plan.covered + s.gain}.` : `Навык просят в ${s.wanted} из ${plan.total} вакансий.`;
    return (
      <section className={`card${isNext ? ' go' : ''}`} aria-label={s.name} aria-live="polite">
        <div><h2>{s.task.title}</h2><p>{isNext ? '' : `${s.name}. `}Задание на {hours(s.task.hours)}. {gain}</p></div>
        <div className="row">
          <Link className={`btn${isNext ? ' black' : ''}`} href={`/task/${s.id}`}>Взять задание</Link>
          {s.wanted > 0 && <Link className="why" href={`/vacancies?skill=${s.id}`}>Почему он?</Link>}
        </div>
      </section>
    );
  }
  return (
    <section className="card" aria-label={s.name} aria-live="polite">
      <div><h2>{s.name}</h2><p>{s.state === 'closed' ? s.evidence || 'Ты отметил, что умеешь это.' : `Сначала пройди ${names(s.blockedBy)}.`}</p></div>
      <div className="row">
        {plan.next && <button type="button" className="btn line" onClick={toNext}>К следующему шагу</button>}
        {s.wanted > 0 && <Link className="why" href={`/vacancies?skill=${s.id}`}>Где просят</Link>}
      </div>
    </section>
  );
}
