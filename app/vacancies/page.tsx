import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Top } from '@/components/Top';
import { plural, vacancies as count } from '@/lib/client';
import { SKILL_IDS, skillById } from '@/lib/content';
import { groupVacancies, OWN_VACANCY_WEIGHT } from '@/lib/rules';
import { currentUser, loadPlan, loadVacancies, type VacancyView } from '@/lib/store';
import { AddButton, RemoveButton } from './Controls';

const name = (id: string) => skillById(id)!.name;

export default async function Page({ searchParams }: { searchParams: Promise<{ skill?: string | string[] }> }) {
  const user = await currentUser();
  if (!user?.ready) redirect('/start');
  const { skill: raw } = await searchParams;
  const skill = typeof raw === 'string' && SKILL_IDS.includes(raw) ? raw : null;
  const [plan, all] = await Promise.all([loadPlan(user.id), loadVacancies(user.id)]);
  const closed = new Set(plan.skills.filter((s) => s.state === 'closed').map((s) => s.id));
  const next = plan.skills.find((s) => s.id === plan.next);
  const shown = skill ? all.filter((v) => v.skills.includes(skill)) : all;
  const mine = shown.filter((v) => v.own);
  const g = groupVacancies(shown.filter((v) => !v.own), closed, plan.next);
  const picked = plan.skills.find((s) => s.id === skill);
  const demo = all.filter((v) => v.is_demo).length, own = all.filter((v) => v.own).length;

  // Объясняем выбор честно: он зависит и от прироста, и от веса своих вакансий, и от частоты.
  const rival = Math.max(0, ...plan.skills.filter((s) => s.state === 'open' && s.id !== plan.next).map((s) => s.gain));
  const reason = !next ? '' : !next.gain ? 'Ни один доступный навык пока не откроет вакансий в одиночку, а этот просят чаще всего.'
    : next.gain > rival ? `Он сразу добавит ${count(next.gain)}, это больше, чем любой другой доступный навык.`
    : own ? `Он добавит ${count(next.gain)}. Выбор решили твои вакансии: они важнее общей подборки.`
    : `Он добавит ${count(next.gain)}. Столько же дают и другие навыки, но этот просят чаще.`;

  return (
    <main className="page">
      <Top />
      <div className="stack wide" style={{ marginTop: 56 }}>
        <div className="stack" style={{ maxWidth: 760 }}>
          <h1>{picked ? `«${picked.name}» просят в ${picked.wanted} из ${plan.total}` : `Карта построена по ${plan.total} ${plural(plan.total, 'вакансии', 'вакансиям', 'вакансиям')}`}</h1>
          {picked ? <Why skill={picked} reason={picked.id === plan.next ? `Советуем его первым. ${reason}` : null} />
            : <p className="soft">Навыков уже хватает на {plan.covered}. {next && <>Следующий шаг: «{next.name}». {reason}</>}</p>}
          {demo > 0 && <p className="small soft">Общая подборка придумана для примера, это не реальные вакансии.</p>}
          {own > 0 && <p className="small soft">Своих вакансий: {own}. При выборе следующего шага каждая весит как {OWN_VACANCY_WEIGHT} обычных.</p>}
          <div className="row"><AddButton /></div>
        </div>

        <nav className="chips" aria-label="Показать вакансии с навыком">
          <Link className={`chip${skill ? '' : ' on'}`} href="/vacancies" aria-current={skill ? undefined : 'page'} scroll={false}>Все <span>{plan.total}</span></Link>
          {[...plan.skills].sort((a, b) => b.wanted - a.wanted).map((s) => (
            <Link key={s.id} className={`chip${skill === s.id ? ' on' : ''}`} href={`/vacancies?skill=${s.id}`} aria-current={skill === s.id ? 'page' : undefined} scroll={false}>{s.name} <span>{s.wanted}</span></Link>
          ))}
        </nav>

        {!shown.length && <p className="soft">Таких вакансий пока нет. Добавь свою, и карта пересчитается.</p>}
        <Group title="Твои вакансии" note="Их видишь только ты" items={mine} closed={closed} next={plan.next} only={skill} />
        {next && <Group title={`Подойдут после «${next.name}»`} note="Не хватает только этого навыка" items={g.afterNext} closed={closed} next={plan.next} only={skill} />}
        <Group title="Уже подходят" note="Все навыки у тебя есть" items={g.ready} closed={closed} next={plan.next} only={skill} />
        <Group title="Подойдут позже" note="Здесь нужны и другие навыки" items={g.later} closed={closed} next={plan.next} only={skill} />
      </div>
    </main>
  );
}

function Why({ skill: s, reason }: { skill: { name: string; state: string; gain: number; blockedBy: string[]; id: string }; reason: string | null }) {
  const text = s.state === 'closed' ? 'Этот навык у тебя уже есть.'
    : s.state === 'locked' ? `Пока закрыт: сначала нужны ${s.blockedBy.map((b) => `«${name(b)}»`).join(' и ')}.`
    : reason ? reason
    : s.gain ? `Можно взять уже сейчас, он добавит ${count(s.gain)}.` : 'Можно взять уже сейчас. Один он новых вакансий не откроет, в них нужны и другие навыки.';
  return <p className="soft">{text}</p>;
}

function Group({ title, note, items, closed, next, only }: { title: string; note: string; items: VacancyView[]; closed: Set<string>; next: string | null; only: string | null }) {
  if (!items.length) return null;
  return (
    <section className="group">
      <h2>{title}: {items.length}</h2>
      <p className="small soft">{note}</p>
      <ul className="list">{items.map((v) => (
        <li key={v.id} className="vac">
          <div>
            <h3>{v.source_url ? <a href={v.source_url} target="_blank" rel="noreferrer nofollow">{v.title}</a> : v.title}</h3>
            <p className="small soft">{v.company}</p>
          </div>
          <div>
            <ul className="needs">{SKILL_IDS.filter((id) => v.skills.includes(id)).sort((a, b) => Number(b === only) - Number(a === only) || Number(closed.has(a)) - Number(closed.has(b))).map((id) => {
              const has = closed.has(id);
              return <li key={id}><span className={`dot${has ? '' : id === next ? ' next' : ' miss'}`} role="img" aria-label={has ? 'Есть' : 'Не хватает'} /><div>{name(id)}{!has && <span className="soft">, не хватает</span>}<p>«{v.quotes[id]}»</p></div></li>;
            })}</ul>
            {v.other.length > 0 && <p className="small soft" style={{ marginTop: 10 }}>Ещё просят: {v.other.join(', ')}</p>}
          </div>
          {v.own && <RemoveButton id={v.id} title={v.title} />}
        </li>
      ))}</ul>
    </section>
  );
}
