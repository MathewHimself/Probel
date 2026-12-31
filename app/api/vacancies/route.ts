import { z } from 'zod';
import { skillById } from '@/lib/content';
import { q, tx } from '@/lib/db';
import { parseVacancy } from '@/lib/extract';
import { body, HttpError, route } from '@/lib/http';
import { splitSource, textHash } from '@/lib/text';

const Input = z.object({ text: z.string().trim().min(60, 'Вставь текст вакансии целиком').max(20_000, 'Слишком длинный текст, оставь до 20 000 знаков') });

export const POST = route(async (req, user) => {
  const { text, url } = splitSource((await body(req, Input)).text);
  const hash = textHash(text);
  const [dup] = await q('select 1 from vacancies where owner = $1 and hash = $2', [user.id, hash]);
  if (dup) throw new HttpError(409, 'Эта вакансия уже добавлена');
  const [{ n }] = await q<{ n: number }>('select count(*)::int n from vacancies where owner = $1', [user.id]);
  if (n >= 50) throw new HttpError(429, 'Можно добавить до 50 своих вакансий');

  const { value: v, method } = await parseVacancy(text, user.id);
  if (!v.skills.length) throw new HttpError(422, 'Не нашли в тексте навыков дизайнера. Проверь, что вставлен раздел с требованиями.');
  await tx(async (c) => {
    const { rows } = await c.query(
      'insert into vacancies (owner, title, company, body, hash, other, method, source_url) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing returning id',
      [user.id, v.title, v.company, text, hash, v.other, method, url],
    );
    if (!rows[0]) throw new HttpError(409, 'Эта вакансия уже добавлена');
    for (const s of v.skills) await c.query('insert into vacancy_skills (vacancy_id, skill_id, quote) values ($1,$2,$3)', [rows[0].id, s.id, s.quote]);
  });
  const closed = new Set((await q<{ skill_id: string }>('select skill_id from user_skills where user_id = $1', [user.id])).map((s) => s.skill_id));
  const names = (has: boolean) => v.skills.filter((s) => closed.has(s.id) === has).map((s) => skillById(s.id)!.name);
  return { title: v.title, have: names(true), missing: names(false), other: v.other, method };
});
