import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { tx } from '@/lib/db';
import { COOKIE, currentUser } from '@/lib/store';

const DEMO: [string, string][] = [
  ['scenarios', 'Кейс «Запись в клинику»: путь от поиска врача до визита'],
  ['prototypes', 'Кейс «Запись в клинику»: кликабельный прототип записи'],
  ['components', 'Кейс «Кабинет арендатора»: набор полей и таблиц'],
  ['visual', 'Все кейсы: сетка, типографика и цвет'],
];

/** Новый профиль без регистрации. С demo: true он сразу заполнен. */
export async function POST(req: Request) {
  const demo = (await req.json().catch(() => null))?.demo === true;
  const old = await currentUser().catch(() => null);
  if (old && !old.ready && !demo) return NextResponse.json({ ok: true });
  const id = randomUUID();
  try {
    await tx(async (c) => {
      await c.query('insert into users (id, ready, is_demo) values ($1,$2,$2)', [id, demo]);
      if (demo) for (const [skill, evidence] of DEMO) await c.query(`insert into user_skills (user_id, skill_id, source, evidence) values ($1,$2,'portfolio',$3)`, [id, skill, evidence]);
    });
  } catch (e) {
    console.error('[api]', e);
    return NextResponse.json({ error: 'Не получилось создать профиль. Попробуй ещё раз.' }, { status: 500 });
  }
  const res = NextResponse.json({ ok: true });
  const secure = req.headers.get('x-forwarded-proto') === 'https' || new URL(req.url).protocol === 'https:';
  res.cookies.set(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 24 * 365 });
  return res;
}
