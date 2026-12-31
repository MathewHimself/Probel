import { createHash } from 'node:crypto';
import type { Skill } from './content';

export type FoundSkill = { id: string; quote: string };

export const normalize = (s: string) =>
  s.toLowerCase().replaceAll('ё', 'е').replace(/[«»„“”"'`]/g, '').replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim();

/** Одинаковые вакансии с разными пробелами и кавычками дают один хеш. */
export const textHash = (s: string) => createHash('sha256').update(normalize(s)).digest('hex');

/** Оставляем только известные навыки, чья цитата действительно есть в тексте. Так отсекаются выдумки модели. */
export function verifyQuotes(found: FoundSkill[], source: string, allowed: string[]): FoundSkill[] {
  const text = normalize(source);
  const seen = new Set<string>();
  return found.filter((f) => {
    const quote = normalize(f.quote);
    if (!allowed.includes(f.id) || seen.has(f.id) || quote.length < 4 || !text.includes(quote)) return false;
    seen.add(f.id);
    return true;
  });
}

/** Запасной разбор по словарю: работает без LLM. Цитата это строка или предложение с совпадением. */
export function findByKeywords(source: string, skills: Skill[]): FoundSkill[] {
  const lines = source.split(/\n+|(?<=[.!?;])\s+/).map((l) => l.replace(/^[\s\-–—•*·]+/, '').trim()).filter(Boolean);
  return skills.flatMap((s) => {
    const re = new RegExp(s.keywords.join('|'), 'iu');
    const line = lines.find((l) => re.test(l));
    return line ? [{ id: s.id, quote: line.slice(0, 160) }] : [];
  });
}

/** Если первая строка это ссылка на вакансию, отделяем её от текста. */
export function splitSource(raw: string): { url: string | null; text: string } {
  const m = raw.trim().match(/^(https?:\/\/\S{4,500})\s*\n([\s\S]*)$/i);
  return m ? { url: m[1], text: m[2].trim() } : { url: null, text: raw.trim() };
}
