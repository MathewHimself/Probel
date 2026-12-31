import { NextResponse } from 'next/server';
import type { z } from 'zod';
import { currentUser, type User } from './store';

/** Ошибка, текст которой можно показать человеку. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function body<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Проверь данные');
  return parsed.data;
}

/** Общая обёртка: проверяет вход и превращает ошибки в понятный ответ. */
export function route<P>(fn: (req: Request, user: User, params: P) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      const user = await currentUser();
      if (!user) throw new HttpError(401, 'Сессия закончилась. Открой сервис заново.');
      const out = await fn(req, user, await ctx.params);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error('[api]', e);
      return NextResponse.json({ error: 'Что-то сломалось у нас. Попробуй ещё раз.' }, { status: 500 });
    }
  };
}
