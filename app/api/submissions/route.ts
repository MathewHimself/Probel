import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { taskFor } from '@/lib/content';
import { tx } from '@/lib/db';
import { HttpError, route } from '@/lib/http';
import { llmReady } from '@/lib/llm';
import { loadPlan } from '@/lib/store';

const MAX_FILES = 5, MAX_BYTES = 10 * 1024 * 1024;

export const POST = route(async (req, user) => {
  if (Number(req.headers.get('content-length')) > MAX_FILES * MAX_BYTES + 100_000) throw new HttpError(413, 'Файлы слишком большие, до 10 МБ каждый');
  const form = await req.formData().catch(() => null);
  if (!form) throw new HttpError(400, 'Не получилось прочитать файлы');
  const skillId = String(form.get('skillId')), note = String(form.get('note') ?? '').trim();
  const files = form.getAll('images').filter((f): f is File => f instanceof File && f.size > 0);

  if (!taskFor(skillId)) throw new HttpError(404, 'Задание не найдено');
  if (note.length < 40) throw new HttpError(400, 'Напиши пару предложений: что решал и почему');
  if (note.length > 5000) throw new HttpError(400, 'Пояснение слишком длинное, оставь до 5000 знаков');
  if (!files.length || files.length > MAX_FILES) throw new HttpError(400, `Приложи от 1 до ${MAX_FILES} скриншотов`);
  if (files.some((f) => f.size > MAX_BYTES)) throw new HttpError(413, 'Файлы слишком большие, до 10 МБ каждый');
  const skill = (await loadPlan(user.id)).skills.find((s) => s.id === skillId)!;
  if (skill.state === 'locked') throw new HttpError(409, 'Этот навык пока закрыт');
  if (skill.state === 'closed') throw new HttpError(409, 'Этот навык уже закрыт');

  // Перекодируем каждую картинку: так отсекаются не-картинки, уменьшается размер и пропадают метаданные.
  const images: Buffer[] = [];
  for (const f of files) {
    try {
      images.push(await sharp(Buffer.from(await f.arrayBuffer())).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: 82 }).toBuffer());
    } catch {
      throw new HttpError(400, `Файл «${f.name}» не открылся как картинка`);
    }
  }
  const id = randomUUID();
  await tx(async (c) => {
    await c.query('select 1 from users where id = $1 for update', [user.id]);
    const busy = await c.query(`select 1 from submissions where user_id = $1 and skill_id = $2 and status in ('queued','processing')`, [user.id, skillId]);
    if (busy.rowCount) throw new HttpError(409, 'Прошлая версия ещё проверяется');
    await c.query(
      `insert into submissions (id, user_id, skill_id, version, note, status)
       select $1, $2, $3, coalesce(max(version), 0) + 1, $4, $5 from submissions where user_id = $2 and skill_id = $3`,
      [id, user.id, skillId, note, llmReady() ? 'queued' : 'manual'],
    );
    for (const [i, bytes] of images.entries()) await c.query('insert into submission_images (submission_id, position, bytes) values ($1,$2,$3)', [id, i + 1, bytes]);
  });
  return { id };
});
