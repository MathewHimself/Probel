import { notFound, redirect } from 'next/navigation';
import { Top } from '@/components/Top';
import { skillById, taskFor } from '@/lib/content';
import { hours } from '@/lib/client';
import { currentUser, loadPlan, loadSubmission } from '@/lib/store';
import { Work } from './Work';

export default async function Page({ params }: { params: Promise<{ skill: string }> }) {
  const user = await currentUser();
  if (!user?.ready) redirect('/start');
  const { skill } = await params;
  const task = taskFor(skill), info = skillById(skill);
  if (!task || !info) notFound();
  const [plan, last] = await Promise.all([loadPlan(user.id), loadSubmission(user.id, { skill })]);
  const state = plan.skills.find((s) => s.id === skill)!.state;
  if (state === 'locked') redirect('/');
  return (
    <main className="page">
      <Top />
      <div className="two">
        <div className="stack wide">
          <div className="stack">
            <h1>{task.title}</h1>
            <p>{task.brief}</p>
            <p className="small soft">Навык «{info.name}», около {hours(task.hours)}</p>
          </div>
          <section>
            <h2 style={{ marginBottom: 16 }}>По чему проверим</h2>
            <ul className="list">{task.criteria.map((c) => <li key={c.id}>{c.title}{!c.required && <span className="soft">, желательно</span>}</li>)}</ul>
          </section>
        </div>
        <Work key={last?.id ?? 'new'} skillId={skill} criteria={task.criteria} initial={last} skillClosed={state === 'closed'} />
      </div>
    </main>
  );
}
