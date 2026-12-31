import { q } from '@/lib/db';
import { HttpError, route } from '@/lib/http';

/** Удалить можно только свою вакансию, общую подборку никто не меняет. */
export const DELETE = route<{ id: string }>(async (_req, user, { id }) => {
  const rows = /^\d{1,15}$/.test(id) ? await q('delete from vacancies where id = $1 and owner = $2 returning id', [id, user.id]) : [];
  if (!rows.length) throw new HttpError(404, 'Вакансия не найдена');
});
