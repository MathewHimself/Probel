import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Top } from '@/components/Top';
import { skillById, taskFor } from '@/lib/content';
import { q } from '@/lib/db';
import { currentUser } from '@/lib/store';

const STATUS: Record<string, string> = { queued: 'Проверяется', processing: 'Проверяется', manual: 'Ждёт самопроверки', failed: 'Разбор не получился', done: 'Есть разбор' };

export default async function Page() {
  const user = await currentUser();
  if (!user?.ready) redirect('/start');
  const works = await q<{ skill_id: string; version: number; status: string; closed: boolean; created_at: Date }>(
    'select distinct on (skill_id) skill_id, version, status, closed, created_at from submissions where user_id = $1 order by skill_id, version desc', [user.id]);
  works.sort((a, b) => +b.created_at - +a.created_at);
  return (
    <main className="page">
      <Top />
      <div className="stack wide" style={{ marginTop: 56, maxWidth: 760 }}>
        <h1>{works.length ? 'Мои работы' : 'Здесь появятся твои работы'}</h1>
        {works.length ? (
          <ul className="list">{works.map((w) => (
            <li key={w.skill_id}><Link className="work" href={`/task/${w.skill_id}`}>
              <span><b>{taskFor(w.skill_id)?.title}</b><br /><span className="small soft">{skillById(w.skill_id)?.name}, версия {w.version}, {w.created_at.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</span></span>
              <span className="small soft">{w.closed ? 'Навык закрыт' : STATUS[w.status]}</span></Link></li>
          ))}</ul>
        ) : <div className="stack"><p className="soft">Возьми задание на карте. Когда отправишь работу, она сохранится здесь вместе с разбором.</p><div className="row"><Link className="btn" href="/">Выбрать задание</Link></div></div>}
      </div>
    </main>
  );
}
