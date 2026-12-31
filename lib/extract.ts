import { z } from 'zod';
import { SKILLS, SKILL_IDS } from './content';
import { askJson, llmReady, metered, prompt } from './llm';
import { findByKeywords, verifyQuotes, type FoundSkill } from './text';

const Found = z.array(z.object({ id: z.string(), quote: z.string() }));
const VacancyOut = z.object({ title: z.string(), company: z.string(), skills: Found, other: z.array(z.string()) });
const PortfolioOut = z.object({ skills: Found });

export type Method = 'llm' | 'keywords';
const listing = SKILLS.map((s) => `- ${s.id}: ${s.name}`).join('\n');
const wrap = (text: string) => [{ type: 'text' as const, text: `Навыки:\n${listing}\n\n<text>\n${text}\n</text>` }];

/** Сначала модель. Если её нет, она упала или кончился лимит, разбираем по словарю, чтобы человек не застрял. */
async function withFallback<T>(kind: string, userId: string | null, viaLlm: () => Promise<T>, viaWords: () => T): Promise<{ value: T; method: Method }> {
  if (llmReady()) {
    try {
      return { value: await metered(userId, kind, viaLlm), method: 'llm' };
    } catch (e) {
      console.warn(`[${kind}] разбор по словарю: ${(e as Error).message}`);
    }
  }
  return { value: viaWords(), method: 'keywords' };
}

export type VacancyData = { title: string; company: string; skills: FoundSkill[]; other: string[] };

export function parseVacancy(text: string, userId: string | null) {
  const firstLine = text.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  const title = firstLine.length > 80 ? 'Своя вакансия' : firstLine;
  return withFallback<VacancyData>(
    'vacancy',
    userId,
    async () => {
      const out = await askJson({ schema: VacancyOut, name: 'vacancy', system: await prompt('vacancy'), user: wrap(text) });
      return {
        title: out.title.trim().slice(0, 120) || title,
        company: out.company.trim().slice(0, 120),
        skills: verifyQuotes(out.skills, text, SKILL_IDS),
        other: out.other.map((o) => o.trim().slice(0, 40)).filter(Boolean).slice(0, 5),
      };
    },
    () => ({ title, company: '', skills: findByKeywords(text, SKILLS), other: [] }),
  );
}

export function parsePortfolio(text: string, userId: string) {
  return withFallback<FoundSkill[]>(
    'portfolio',
    userId,
    async () => {
      const out = await askJson({ schema: PortfolioOut, name: 'portfolio', system: await prompt('portfolio'), user: wrap(text) });
      return verifyQuotes(out.skills, text, SKILL_IDS);
    },
    () => findByKeywords(text, SKILLS),
  );
}
