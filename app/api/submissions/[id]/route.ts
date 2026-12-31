import { HttpError, route } from '@/lib/http';
import { isUuid, loadSubmission } from '@/lib/store';

export const GET = route<{ id: string }>(async (_req, user, { id }) => {
  const s = isUuid(id) ? await loadSubmission(user.id, { id }) : null;
  if (!s) throw new HttpError(404, 'Работа не найдена');
  return s;
});
