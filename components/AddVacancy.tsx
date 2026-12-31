'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '@/lib/client';

type Out = { title: string; have: string[]; missing: string[]; other: string[]; method: 'llm' | 'keywords' };

export function AddVacancy({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [out, setOut] = useState<Out | null>(null);

  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setOut(await api<Out>('/api/vacancies', { text }));
      setText('');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <dialog ref={ref} onClose={() => { setOut(null); setError(''); onClose(); }} aria-labelledby="add-title">
      {out ? (
        <div className="out" role="status">
          <h2 id="add-title">{out.missing.length ? `Подходит ${out.have.length} из ${out.have.length + out.missing.length}` : 'Все навыки у тебя есть'}</h2>
          <p className="soft">{out.title}</p>
          {out.missing.length > 0 && <p>Не хватает: {out.missing.join(', ')}</p>}
          {out.have.length > 0 && <p>Уже есть: {out.have.join(', ')}</p>}
          {out.other.length > 0 && <p className="soft">Ещё просят: {out.other.join(', ')}. Заданий по этому пока нет.</p>}
          {out.method === 'keywords' && <p className="small soft">Разобрали по ключевым словам, часть требований могла потеряться.</p>}
          <div className="row"><button type="button" className="btn" onClick={() => ref.current?.close()}>Показать на карте</button><button type="button" className="btn line" onClick={() => setOut(null)}>Добавить ещё</button></div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <h2 id="add-title">Вакансия, которая нравится</h2>
          <div>
            <label className="cap" htmlFor="vacancy">Текст вакансии</label>
            <textarea id="vacancy" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Вставь описание целиком, вместе с требованиями" disabled={busy} />
            <p className="small soft" style={{ marginTop: 8 }}>Увидишь её только ты. На карте она весит как пять обычных.</p>
          </div>
          {error && <p className="bad" role="alert">{error}</p>}
          <div className="row"><button className="btn" disabled={busy || !text.trim()}>{busy ? 'Разбираем…' : 'Сравнить с навыками'}</button><button type="button" className="btn line" onClick={() => ref.current?.close()}>Отмена</button></div>
        </form>
      )}
    </dialog>
  );
}
