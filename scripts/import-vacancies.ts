import { readFile } from 'node:fs/promises';
import { pool, q, tx } from '../lib/db';
import { parseVacancy } from '../lib/extract';
import { splitSource, textHash } from '../lib/text';

/** npm run import -- data/private/vacancies.txt. Вакансии в файле разделены строкой ---, первой строкой можно поставить ссылку. Первая удачная загрузка убирает демо-набор. */
async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Укажи файл: npm run import -- data/private/vacancies.txt');
  const texts = (await readFile(file, 'utf8')).split(/^\s*-{3,}\s*$/m).map(splitSource).filter((t) => t.text.length >= 60);
  let added = 0;
  for (const { text, url } of texts) {
    const hash = textHash(text);
    if ((await q('select 1 from vacancies where owner is null and hash = $1', [hash])).length) continue;
    const { value: v, method } = await parseVacancy(text, null);
    if (!v.skills.length) {
      console.warn('Пропущено, навыки не найдены:', text.slice(0, 60).replaceAll('\n', ' '));
      continue;
    }
    await tx(async (c) => {
      if (!added) await c.query('delete from vacancies where owner is null and is_demo');
      const r = await c.query('insert into vacancies (title, company, body, hash, other, method, source_url) values ($1,$2,$3,$4,$5,$6,$7) returning id', [v.title, v.company, text, hash, v.other, method, url]);
      for (const s of v.skills) await c.query('insert into vacancy_skills (vacancy_id, skill_id, quote) values ($1,$2,$3)', [r.rows[0].id, s.id, s.quote]);
    });
    added++;
  }
  console.log(`Вакансий в файле: ${texts.length}, добавлено: ${added}`);
  await pool().end();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
