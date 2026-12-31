import { z } from 'zod';
import type { Task } from './content';
import { pool, q, tx } from './db';
import { taskFor } from './content';
import { askJson, LimitError, llmReady, LlmError, metered, prompt, type Part } from './llm';

const ReviewOut = z.object({
  criteria: z.array(z.object({ id: z.string(), met: z.boolean(), screenshot: z.number().nullable(), comment: z.string() })),
});
export type CriterionResult = z.infer<typeof ReviewOut>['criteria'][number];
export const MAX_ATTEMPTS = 3;

/** Модель обязана оценить каждый критерий ровно один раз. Номер несуществующего скриншота убираем. */
export function checkReview(task: Task, items: CriterionResult[], images: number): CriterionResult[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  if (items.length !== task.criteria.length || task.criteria.some((c) => !byId.has(c.id))) {
    throw new LlmError('Модель оценила не все критерии', true);
  }
  return task.criteria.map((c) => {
    const r = byId.get(c.id)!;
    const shot = r.screenshot !== null && Number.isInteger(r.screenshot) && r.screenshot >= 1 && r.screenshot <= images ? r.screenshot : null;
    return { ...r, screenshot: shot, comment: r.comment.trim().slice(0, 400) };
  });
}

async function review(task: Task, note: string, images: Buffer[]): Promise<CriterionResult[]> {
  const criteria = task.criteria.map((c) => `- ${c.id}: ${c.title}`).join('\n');
  const user: Part[] = [
    { type: 'text', text: `Задание: ${task.title}\n${task.brief}\n\nКритерии:\n${criteria}\n\nПояснение автора:\n<note>\n${note}\n</note>` },
    ...images.map((b): Part => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b.toString('base64')}` } })),
  ];
  const out = await askJson({ schema: ReviewOut, name: 'review', system: await prompt('review'), user, timeoutMs: 120_000 }, 1);
  return checkReview(task, out.criteria, images.length);
}

type Job = { id: string; user_id: string; skill_id: string; note: string; attempts: number };

/** Берём одну работу. skip locked не даёт двум воркерам взять одну и ту же, а зависшие дольше 5 минут возвращаются в работу. */
export async function claimJob(): Promise<Job | undefined> {
  const [job] = await q<Job>(
    `update submissions set status = 'processing', locked_at = now(), attempts = attempts + 1
     where id = (select id from submissions
       where (status = 'queued' and run_after <= now()) or (status = 'processing' and locked_at < now() - interval '5 minutes')
       order by run_after limit 1 for update skip locked)
     returning id, user_id, skill_id, note, attempts`,
  );
  return job;
}

export async function processJob(job: Job): Promise<void> {
  const task = taskFor(job.skill_id);
  try {
    if (!task || !llmReady()) throw new LimitError('Проверка моделью недоступна');
    if (job.attempts > MAX_ATTEMPTS) throw new LlmError('Проверка зависла', false);
    const images = await q<{ bytes: Buffer }>('select bytes from submission_images where submission_id = $1 order by position', [job.id]);
    const result = await metered(job.user_id, 'review', () => review(task, job.note, images.map((i) => i.bytes)));
    await tx(async (c) => {
      await c.query('delete from criteria_results where submission_id = $1', [job.id]);
      for (const r of result) {
        await c.query('insert into criteria_results (submission_id, criterion_id, met, screenshot, comment, by_ai) values ($1,$2,$3,$4,$5,true)', [job.id, r.id, r.met, r.screenshot, r.comment]);
      }
      await c.query(`update submissions set status = 'done', locked_at = null where id = $1`, [job.id]);
    });
  } catch (e) {
    console.warn(`[review] ${job.id}: ${(e as Error).message}`);
    const retry = !(e instanceof LimitError) && !(e instanceof LlmError && !e.retryable) && job.attempts < MAX_ATTEMPTS;
    const status = e instanceof LimitError ? 'manual' : retry ? 'queued' : 'failed';
    await q(`update submissions set status = $2, locked_at = null, run_after = now() + make_interval(secs => $3) where id = $1`, [job.id, status, retry ? 5 * 3 ** (job.attempts - 1) : 0]);
  }
}

const loop = globalThis as unknown as { probelWorker?: boolean };

export function startWorker(everyMs = 1500): void {
  if (loop.probelWorker) return;
  loop.probelWorker = true;
  const tick = async () => {
    try {
      for (let job = await claimJob(); job; job = await claimJob()) await processJob(job);
    } catch (e) {
      console.error('[worker]', (e as Error).message);
    }
    setTimeout(tick, everyMs);
  };
  pool();
  void tick();
  console.log('[worker] запущен');
}
