import { q } from '@/lib/db';
import { HttpError, route } from '@/lib/http';
import { isUuid } from '@/lib/store';

export const POST = route<{ id: string }>(async (_req, user, { id }) => {
  const rows = isUuid(id) ? await q(`update submissions set status = 'queued', attempts = 0, run_after = now() where id = $1 and user_id = $2 and status = 'failed' returning id`, [id, user.id]) : [];
  if (!rows.length) throw new HttpError(409, 'Эту работу сейчас нельзя отправить на проверку');
});
