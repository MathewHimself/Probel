'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Top } from '@/components/Top';
import { api } from '@/lib/client';

type Found = { id: string; quote: string };

export function Start({ skills, total }: { skills: { id: string; name: string }[]; total: number }) {
  const router = useRouter();
  const [step, setStep] = useState<'text' | 'check'>('text');
  const [text, setText] = useState('');
  const [found, setFound] = useState<Record<string, string>>({});
  const [on, setOn] = useState<Set<string>>(new Set());
  const [weak, setWeak] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function run(name: string, fn: () => Promise<void>) {
    setBusy(name);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }
  const open = () => { router.push('/'); router.refresh(); };

  const read = (e: FormEvent) => {
    e.preventDefault();
    void run('read', async () => {
      if (text.trim().length < 80) throw new Error('Добавь пару предложений о каждом кейсе, пока текста мало');
      await api('/api/session', {});
      const out = await api<{ found: Found[]; method: string }>('/api/portfolio', { text });
      setFound(Object.fromEntries(out.found.map((f) => [f.id, f.quote])));
      setOn(new Set(out.found.map((f) => f.id)));
      setWeak(out.method === 'keywords');
      setStep('check');
      scrollTo(0, 0);
    });
  };
  const manual = () => run('manual', async () => {
    await api('/api/session', {});
    setFound({});
    setOn(new Set());
    setStep('check');
  });
  const demo = () => run('demo', async () => { await api('/api/session', { demo: true }); open(); });
  const save = () => run('save', async () => {
    await api('/api/skills', { skills: [...on].map((id) => ({ id, evidence: found[id] ?? '' })) });
    open();
  });
  const toggle = (id: string) => setOn((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const fail = error && <p className="bad" role="alert">{error}</p>;

  if (step === 'text') {
    return (
      <main className="page">
        <Top bare />
        <div className="two">
          <div className="stack">
            <h1>Узнай, какого навыка не хватает до middle</h1>
            <p className="soft">Сравним твоё портфолио с вакансиями продуктовых дизайнеров, их сейчас {total}. Покажем, что закрыть первым, и дадим задание, которое станет кейсом.</p>
            <div className="row"><button type="button" className="btn line" onClick={demo} disabled={!!busy}>{busy === 'demo' ? 'Открываем…' : 'Посмотреть на примере'}</button></div>
          </div>
          <form className="stack" onSubmit={read}>
            <div>
              <label className="cap" htmlFor="portfolio">Расскажи о своих кейсах</label>
              <textarea id="portfolio" rows={12} value={text} onChange={(e) => setText(e.target.value)} disabled={!!busy} placeholder="Например: переделал запись к врачу. Нарисовал сценарий от поиска до визита, собрал кликабельный прототип и показал его пяти людям." />
              <p className="small soft" style={{ marginTop: 8 }}>Можно скопировать текст прямо из портфолио. Регистрация не нужна.</p>
            </div>
            {fail}
            <div className="row">
              <button className="btn" disabled={!!busy}>{busy === 'read' ? 'Читаем кейсы…' : 'Найти навыки'}</button>
              <button type="button" className="btn text" onClick={manual} disabled={!!busy}>Отмечу навыки сам</button>
            </div>
          </form>
        </div>
      </main>
    );
  }
  const names = Object.keys(found);
  return (
    <main className="page">
      <Top bare />
      <div className="two">
        <div className="stack">
          <h1>{names.length ? 'Вот что видно в твоих кейсах' : 'Отметь, что уже умеешь'}</h1>
          <p className="soft">{names.length ? 'Проверь список. Сними отметку, если навыка на самом деле нет, и добавь то, что мы пропустили.' : 'Отмечай то, что можешь показать на работе. Остальное станет картой развития.'}</p>
          {weak && names.length > 0 && <p className="small soft">Искали по ключевым словам, поэтому список может быть неточным.</p>}
          {fail}
          <div className="row">
            <button type="button" className="btn" onClick={save} disabled={!!busy}>{busy === 'save' ? 'Строим карту…' : 'Построить карту'}</button>
            <button type="button" className="btn text" onClick={() => { setStep('text'); setError(''); }} disabled={!!busy}>Назад</button>
          </div>
        </div>
        <ul className="list">
          {[...skills].sort((a, b) => Number(b.id in found) - Number(a.id in found)).map((s) => (
            <li key={s.id}>
              <label className="check"><input type="checkbox" checked={on.has(s.id)} onChange={() => toggle(s.id)} /><span><b>{s.name}</b>{found[s.id] && <span>«{found[s.id]}»</span>}</span></label>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
