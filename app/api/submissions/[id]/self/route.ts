import { z } from 'zod';
import { taskFor } from '@/lib/content';
import { tx } from '@/lib/db';
import { body, HttpError, route } from '@/lib/http';
import { isUuid, loadSubmission } from '@/lib/store';

const Input = z.object({ met: z.array(z.string()).max(20) });

/** Самопроверка: запасной путь, когда модель недоступна. */
export const POST = route<{ id: string }>(async (req, user, { id }) => {
  const { met } = await body(req, Input);
  const s = isUuid(id) ? await loadSubmission(user.id, { id }) : null;
  if (!s || !['manual', 'failed'].includes(s.status)) throw new HttpError(409, 'Самопроверка здесь не нужна');
  await tx(async (c) => {
    await c.query('delete from criteria_results where submission_id = $1', [id]);
    for (const k of taskFor(s.skill_id)!.criteria) await c.query('insert into criteria_results (submission_id, criterion_id, met, by_ai) values ($1,$2,$3,false)', [id, k.id, met.includes(k.id)]);
    await c.query(`update submissions set status = 'done' where id = $1`, [id]);
  });
});
