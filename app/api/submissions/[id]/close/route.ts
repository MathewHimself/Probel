import { taskFor } from '@/lib/content';
import { tx } from '@/lib/db';
import { HttpError, route } from '@/lib/http';
import { canClose } from '@/lib/rules';
import { isUuid, loadSubmission } from '@/lib/store';

/** Решает человек, но правило проверяет сервер. */
export const POST = route<{ id: string }>(async (_req, user, { id }) => {
  const s = isUuid(id) ? await loadSubmission(user.id, { id }) : null;
  const task = s && taskFor(s.skill_id);
  if (!s || !task || s.status !== 'done') throw new HttpError(409, 'Сначала нужен разбор работы');
  if (!canClose(task.criteria, s.results.filter((r) => r.met).map((r) => r.criterion_id))) throw new HttpError(409, 'Пока выполнены не все обязательные критерии');
  await tx(async (c) => {
    await c.query('update submissions set closed = true where id = $1', [id]);
    await c.query(`insert into user_skills (user_id, skill_id, source, evidence) values ($1,$2,'review',$3) on conflict do nothing`, [user.id, s.skill_id, `Кейс «${task.title}»`]);
  });
});
