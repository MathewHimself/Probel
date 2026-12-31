import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import demo from '@/data/vacancies.demo.json';
import { SKILL_IDS, SKILLS, TASKS, taskFor } from '@/lib/content';
import { askJson } from '@/lib/llm';
import { checkReview } from '@/lib/review';
import { buildPlan, canClose, groupVacancies } from '@/lib/rules';
import { findByKeywords, splitSource, textHash, verifyQuotes } from '@/lib/text';

const BASE = ['scenarios', 'prototypes', 'components', 'visual'];
const shared = demo.vacancies.map((v) => ({ own: false, skills: v.skills.map((s) => s.id) }));
const view = (p: ReturnType<typeof buildPlan>, id: string) => p.skills.find((s) => s.id === id)!;

describe('следующий шаг', () => {
  it('советует навык, который откроет больше всего вакансий', () => {
    const p = buildPlan(SKILLS, BASE, shared);
    expect(p).toMatchObject({ next: 'metrics', total: 40, covered: 14 });
    expect(view(p, 'metrics')).toMatchObject({ state: 'open', wanted: 9, gain: 5 });
    expect(buildPlan(SKILLS, [...BASE, 'metrics'], shared).covered).toBe(19);
  });
  it('не советует навык, для которого не закрыты предыдущие', () => {
    const p = buildPlan(SKILLS, [], [{ own: false, skills: ['metrics'] }]);
    expect(view(p, 'metrics')).toMatchObject({ state: 'locked', blockedBy: ['prototypes'] });
    expect(p.next).not.toBe('metrics');
  });
  it('своя вакансия перевешивает общую подборку', () => {
    const own = { own: true, skills: ['motion', 'visual'] };
    expect(buildPlan(SKILLS, BASE, [...shared, own]).next).toBe('motion');
  });
  it('когда всё закрыто, советовать нечего', () => {
    expect(buildPlan(SKILLS, SKILL_IDS, shared)).toMatchObject({ next: null, covered: 40 });
  });
  it('каждый навык можно дойти и закрыть по порядку', () => {
    const closed: string[] = [];
    for (let p = buildPlan(SKILLS, closed, shared); p.next; p = buildPlan(SKILLS, closed, shared)) closed.push(p.next);
    expect(closed.sort()).toEqual([...SKILL_IDS].sort());
    expect(SKILL_IDS.every((id) => taskFor(id))).toBe(true);
  });
});

describe('объяснение карты', () => {
  it('группы на вкладке сходятся с числами на карте', () => {
    const p = buildPlan(SKILLS, BASE, shared), g = groupVacancies(shared, BASE, p.next);
    expect(g.ready.length).toBe(p.covered);
    expect(g.afterNext.length).toBe(view(p, p.next!).gain);
    expect(g.ready.length + g.afterNext.length + g.later.length).toBe(p.total);
  });
});

describe('закрытие навыка', () => {
  const c = taskFor('metrics')!.criteria;
  it('нужны все обязательные критерии и 80% от всех', () => {
    expect(canClose(c, ['c1', 'c2', 'c3', 'c5'])).toBe(true);
    expect(canClose(c, ['c1', 'c2', 'c3'])).toBe(false);
    expect(canClose(c, ['c1', 'c2', 'c4', 'c5'])).toBe(false);
    expect(canClose([], [])).toBe(false);
  });
  it('у каждого задания от трёх до пяти критериев', () => {
    for (const t of TASKS) expect(t.criteria.length, t.title).toBeGreaterThanOrEqual(3);
  });
});

describe('разбор текста', () => {
  it('отбрасывает выдуманные цитаты, чужие навыки и повторы', () => {
    const text = 'Опираешься на «продуктовые   метрики», а не на вкус';
    const found = [{ id: 'metrics', quote: 'продуктовые метрики' }, { id: 'metrics', quote: 'вкус, а не' }, { id: 'motion', quote: 'делаешь анимацию' }, { id: 'hacker', quote: 'продуктовые метрики' }];
    expect(verifyQuotes(found, text, SKILL_IDS).map((f) => f.id)).toEqual(['metrics']);
  });
  it('словарь находит те же навыки, что размечены в демо-наборе', () => {
    for (const v of demo.vacancies) expect(findByKeywords(v.text, SKILLS).map((f) => f.id), v.company).toEqual(v.skills.map((s) => s.id));
  });
  it('этап отбора «интервью с командой» не считается навыком', () => {
    expect(findByKeywords('Процесс: созвон, интервью с командой, оффер', SKILLS)).toEqual([]);
  });
  it('отделяет ссылку в первой строке и не трогает остальное', () => {
    expect(splitSource('https://site.ru/job/1\nДизайнер')).toEqual({ url: 'https://site.ru/job/1', text: 'Дизайнер' });
    expect(splitSource('javascript:alert(1)\nДизайнер').url).toBeNull();
  });
  it('одна вакансия с другими пробелами и кавычками даёт тот же хеш', () => {
    expect(textHash('Дизайнер в «Банк»\n Москва')).toBe(textHash('дизайнер в "Банк" Москва'));
  });
});

describe('разбор работы', () => {
  const task = taskFor('metrics')!;
  const all = task.criteria.map((c) => ({ id: c.id, met: true, screenshot: 9, comment: 'ок' }));
  it('не принимает ответ, где оценены не все критерии', () => {
    expect(() => checkReview(task, all.slice(1), 2)).toThrow();
    expect(() => checkReview(task, [...all.slice(1), all[1]], 2)).toThrow();
  });
  it('убирает ссылку на скриншот, которого нет', () => {
    expect(checkReview(task, all, 2)[0].screenshot).toBeNull();
  });
});

describe('вызов модели', () => {
  const schema = z.object({ a: z.number() });
  const reply = (content: string, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
  const ask = () => askJson({ schema, name: 't', system: 's', user: [] });
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 500 });
    Object.assign(process.env, { LLM_BASE_URL: 'http://llm.test/v1', LLM_API_KEY: 'k', LLM_MODEL: 'm' });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it('повторяет при 429 и при плохом формате', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply('', 429)).mockResolvedValueOnce(reply('не json')).mockResolvedValueOnce(reply('{"a":1}'));
    vi.stubGlobal('fetch', f);
    await expect(ask()).resolves.toEqual({ a: 1 });
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('не повторяет при ошибке ключа', async () => {
    const f = vi.fn().mockResolvedValue(reply('', 401));
    vi.stubGlobal('fetch', f);
    await expect(ask()).rejects.toThrow('401');
    expect(f).toHaveBeenCalledTimes(1);
  });
});
