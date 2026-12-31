import type { Criterion, Skill } from './content';

/** Свои вакансии важнее общей подборки, иначе одна среди сорока ничего не меняет. */
export const OWN_VACANCY_WEIGHT = 5;
/** Какую долю критериев нужно выполнить, чтобы закрыть навык. */
export const CLOSE_SHARE = 0.8;

export type VacancyNeeds = { skills: string[]; own: boolean };
export type SkillState = 'closed' | 'open' | 'locked';
export type SkillView = { id: string; name: string; state: SkillState; wanted: number; gain: number; blockedBy: string[] };
export type Plan = { skills: SkillView[]; next: string | null; total: number; covered: number };

const covers = (v: VacancyNeeds, closed: Set<string>) => v.skills.every((s) => closed.has(s));

/** Состояния навыков и следующий шаг: открытый навык, который добавит больше всего подходящих вакансий. */
export function buildPlan(skills: Skill[], closedIds: Iterable<string>, vacancies: VacancyNeeds[]): Plan {
  const closed = new Set(closedIds);
  const weight = (v: VacancyNeeds) => (v.own ? OWN_VACANCY_WEIGHT : 1);
  const ranked: { id: string; score: number; demand: number }[] = [];

  const views = skills.map((s): SkillView => {
    const wantedIn = vacancies.filter((v) => v.skills.includes(s.id));
    const opened = closed.has(s.id) ? [] : wantedIn.filter((v) => covers(v, new Set([...closed, s.id])));
    const blockedBy = closed.has(s.id) ? [] : s.requires.filter((r) => !closed.has(r));
    const state: SkillState = closed.has(s.id) ? 'closed' : blockedBy.length ? 'locked' : 'open';
    if (state === 'open') {
      ranked.push({
        id: s.id,
        score: opened.reduce((n, v) => n + weight(v), 0),
        demand: wantedIn.reduce((n, v) => n + weight(v), 0),
      });
    }
    return { id: s.id, name: s.name, state, wanted: wantedIn.length, gain: opened.length, blockedBy };
  });

  ranked.sort((a, b) => b.score - a.score || b.demand - a.demand);
  return {
    skills: views,
    next: ranked[0]?.id ?? null,
    total: vacancies.length,
    covered: vacancies.filter((v) => covers(v, closed)).length,
  };
}

/** Закрыть навык можно, если выполнены все обязательные критерии и не меньше 80% от всех. */
export function canClose(criteria: Criterion[], metIds: Iterable<string>): boolean {
  const met = new Set(metIds);
  if (!criteria.length) return false;
  const done = criteria.filter((c) => met.has(c.id)).length;
  return criteria.every((c) => !c.required || met.has(c.id)) && done / criteria.length >= CLOSE_SHARE;
}

/** Те же правила, что и у карты, но списком: какие вакансии уже подходят, какие добавит следующий шаг, каким нужно больше. */
export function groupVacancies<T extends { skills: string[] }>(vacancies: T[], closedIds: Iterable<string>, next: string | null) {
  const closed = new Set(closedIds);
  const out: { ready: T[]; afterNext: T[]; later: T[] } = { ready: [], afterNext: [], later: [] };
  for (const v of vacancies) {
    const missing = v.skills.filter((s) => !closed.has(s));
    (!missing.length ? out.ready : missing.length === 1 && missing[0] === next ? out.afterNext : out.later).push(v);
  }
  return out;
}
