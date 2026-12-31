import { SKILLS } from '@/lib/content';
import { q } from '@/lib/db';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/store';
import { Start } from './Start';

export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await currentUser();
  if (user?.ready && !user.is_demo) redirect('/');
  const [{ n }] = await q<{ n: number }>('select count(*)::int n from vacancies where owner is null');
  return <Start skills={SKILLS.map(({ id, name }) => ({ id, name }))} total={n} />;
}
