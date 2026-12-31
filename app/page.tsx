import { redirect } from 'next/navigation';
import { SkillMap } from '@/components/SkillMap';
import { taskFor } from '@/lib/content';
import { q } from '@/lib/db';
import { currentUser, loadPlan } from '@/lib/store';

export default async function Home() {
  const user = await currentUser();
  if (!user?.ready) redirect('/start');
  const [{ skills, ...plan }, proofs] = await Promise.all([
    loadPlan(user.id),
    q<{ skill_id: string; evidence: string }>('select skill_id, evidence from user_skills where user_id = $1', [user.id]),
  ]);
  const evidence = Object.fromEntries(proofs.map((p) => [p.skill_id, p.evidence]));
  return (
    <SkillMap plan={plan} demoUser={user.is_demo} skills={skills.map((s) => {
      const t = taskFor(s.id);
      return { ...s, evidence: evidence[s.id] ?? '', task: t ? { title: t.title, hours: t.hours } : null };
    })} />
  );
}
