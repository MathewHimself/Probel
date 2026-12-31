import { q } from '@/lib/db';
import { HttpError, route } from '@/lib/http';

export const GET = route<{ id: string }>(async (_req, user, { id }) => {
  const [img] = /^\d{1,15}$/.test(id)
    ? await q<{ bytes: Buffer }>('select i.bytes from submission_images i join submissions s on s.id = i.submission_id where i.id = $1 and s.user_id = $2', [id, user.id])
    : [];
  if (!img) throw new HttpError(404, 'Картинка не найдена');
  return new Response(new Uint8Array(img.bytes), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
});
