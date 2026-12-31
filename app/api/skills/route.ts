import { z } from 'zod';
import { SKILL_IDS } from '@/lib/content';
import { tx } from '@/lib/db';
import { body, HttpError, route } from '@/lib/http';

const Input = z.object({ skills: z.array(z.object({ id: z.string(), evidence: z.string().max(200) })).max(SKILL_IDS.length) });

/** Сохраняем список, который проверил человек. Навыки, закрытые заданиями, не трогаем. */
export const POST = route(async (req, user) => {
  const { skills } = await body(req, Input);
  if (skills.some((s) => !SKILL_IDS.includes(s.id))) throw new HttpError(400, 'Такого навыка нет');
  await tx(async (c) => {
    await c.query(`delete from user_skills where user_id = $1 and source = 'portfolio'`, [user.id]);
    for (const s of skills) await c.query(`insert into user_skills (user_id, skill_id, source, evidence) values ($1,$2,'portfolio',$3) on conflict do nothing`, [user.id, s.id, s.evidence]);
    await c.query('update users set ready = true where id = $1', [user.id]);
  });
});
