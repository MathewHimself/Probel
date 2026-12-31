import { cookies } from 'next/headers';
import { cache } from 'react';
import { SKILLS } from './content';
import { q } from './db';
import { buildPlan, type Plan } from './rules';

export const COOKIE = 'probel';
export type User = { id: string; ready: boolean; is_demo: boolean };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isUuid = (s: string) => UUID.test(s);

export const currentUser = cache(async (): Promise<User | null> => {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id || !isUuid(id)) return null;
  return (await q<User>('select id, ready, is_demo from users where id = $1', [id]))[0] ?? null;
});

export async function loadPlan(userId: string): Promise<Plan & { demoData: boolean }> {
  const [closed, vacancies] = await Promise.all([
    q<{ skill_id: string }>('select skill_id from user_skills where user_id = $1', [userId]),
    q<{ own: boolean; is_demo: boolean; skills: string[] }>(
      `select v.owner is not null own, v.is_demo, array_agg(s.skill_id) skills
       from vacancies v join vacancy_skills s on s.vacancy_id = v.id
       where v.owner is null or v.owner = $1 group by v.id`,
      [userId],
    ),
  ]);
  return { ...buildPlan(SKILLS, closed.map((c) => c.skill_id), vacancies), demoData: vacancies.some((v) => v.is_demo) };
}

export type SubmissionView = {
  id: string; skill_id: string; version: number; note: string; closed: boolean; created_at: string;
  status: 'queued' | 'processing' | 'done' | 'manual' | 'failed';
  images: number[];
  results: { criterion_id: string; met: boolean; screenshot: number | null; comment: string; by_ai: boolean }[];
};

export async function loadSubmission(userId: string, where: { id: string } | { skill: string }): Promise<SubmissionView | null> {
  const [row] = await q<Omit<SubmissionView, 'images' | 'results'>>(
    `select id, skill_id, version, note, closed, created_at, status from submissions
     where user_id = $1 and ${'id' in where ? 'id' : 'skill_id'} = $2 order by version desc limit 1`,
    [userId, 'id' in where ? where.id : where.skill],
  );
  if (!row) return null;
  const [images, results] = await Promise.all([
    q<{ id: string }>('select id from submission_images where submission_id = $1 order by position', [row.id]),
    q<SubmissionView['results'][number]>('select criterion_id, met, screenshot, comment, by_ai from criteria_results where submission_id = $1', [row.id]),
  ]);
  return { ...row, created_at: new Date(row.created_at).toISOString(), images: images.map((i) => Number(i.id)), results };
}

export type VacancyView = {
  id: string; title: string; company: string; own: boolean; is_demo: boolean; other: string[]; source_url: string | null;
  created_at: Date; skills: string[]; quotes: Record<string, string>;
};

/** Та же выборка, по которой строится карта, но с цитатами. Свои вакансии идут первыми. */
export const loadVacancies = (userId: string) =>
  q<VacancyView>(
    `select v.id, v.title, v.company, v.owner is not null own, v.is_demo, v.other, v.source_url, v.created_at,
       array_agg(s.skill_id) skills, json_object_agg(s.skill_id, s.quote) quotes
     from vacancies v join vacancy_skills s on s.vacancy_id = v.id
     where v.owner is null or v.owner = $1 group by v.id order by own desc, v.created_at desc, v.id`,
    [userId],
  );
