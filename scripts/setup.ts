import { readFile } from 'node:fs/promises';
import demo from '../data/vacancies.demo.json';
import { pool, q, tx } from '../lib/db';
import { textHash } from '../lib/text';

/** Ждём базу, создаём таблицы и загружаем демо-набор, если общей подборки ещё нет. Можно запускать сколько угодно раз. */
async function main() {
  for (let i = 0; ; i++) {
    try {
      await q('select 1');
      break;
    } catch (e) {
      if (i >= 30) throw e;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await tx(async (c) => {
    await c.query('select pg_advisory_xact_lock(4021)');
    await c.query(schema);
    const { rows } = await c.query('select count(*)::int n from vacancies where owner is null');
    if (rows[0].n) return;
    for (const v of demo.vacancies) {
      const r = await c.query(`insert into vacancies (title, company, body, hash, method, is_demo) values ($1,$2,$3,$4,'seed',true) returning id`, [v.title, v.company, v.text, textHash(v.text)]);
      for (const s of v.skills) await c.query('insert into vacancy_skills (vacancy_id, skill_id, quote) values ($1,$2,$3)', [r.rows[0].id, s.id, s.quote]);
    }
    console.log(`Загружено демо-вакансий: ${demo.vacancies.length}`);
  });
  await pool().end();
}
main().catch((e) => {
  console.error('Не получилось подготовить базу:', e.message);
  process.exit(1);
});
