import { z } from 'zod';
import { parsePortfolio } from '@/lib/extract';
import { body, route } from '@/lib/http';

const Input = z.object({ text: z.string().trim().min(80, 'Добавь пару предложений о каждом кейсе, пока текста мало').max(20_000, 'Слишком длинный текст, оставь до 20 000 знаков') });

export const POST = route(async (req, user) => {
  const { value, method } = await parsePortfolio((await body(req, Input)).text, user.id);
  return { found: value, method };
});
