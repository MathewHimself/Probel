'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import type { Criterion } from '@/lib/content';
import { api } from '@/lib/client';
import { canClose } from '@/lib/rules';
import type { SubmissionView } from '@/lib/store';

type Props = { skillId: string; criteria: Criterion[]; initial: SubmissionView | null; skillClosed: boolean };
const MAX = 5;

export function Work({ skillId, criteria, initial, skillClosed }: Props) {
  const [work, setWork] = useState(initial);
  const [editing, setEditing] = useState(!initial);
  const [error, setError] = useState('');
  const load = async (id: string) => setWork(await api<SubmissionView>(`/api/submissions/${id}`));
  const waiting = !editing && (work?.status === 'queued' || work?.status === 'processing');

  useEffect(() => {
    if (!waiting || !work) return;
    const t = setInterval(() => load(work.id).then(() => setError(''), (e) => setError(e.message)), 2000);
    return () => clearInterval(t);
  }, [waiting, work?.id]);

  if (skillClosed && !work) return <section className="panel stack"><h2>Навык уже закрыт</h2><p className="soft">Ты отметил его, когда рассказывал о портфолио.</p><div className="row"><Link className="btn line" href="/">На карту</Link></div></section>;
  if (editing || !work) return <Form skillId={skillId} note={work?.note ?? ''} version={(work?.version ?? 0) + 1} onCancel={work ? () => setEditing(false) : undefined} onSent={async (id) => { await load(id); setEditing(false); scrollTo(0, 0); }} />;
  if (waiting) {
    return (
      <section className="panel stack" role="status">
        <div className="row"><span className="pulse" /><h2>Смотрим работу</h2></div>
        <p className="soft">Обычно это занимает до пары минут. Страницу можно закрыть, результат сохранится.</p>
        {error && <p className="bad">{error}</p>}
        <Shots work={work} />
      </section>
    );
  }
  return <Result work={work} criteria={criteria} reload={() => load(work.id)} edit={() => setEditing(true)} />;
}

function Shots({ work }: { work: SubmissionView }) {
  return <div className="shots">{work.images.map((id, i) => <a key={id} className="shot" href={`/api/images/${id}`} target="_blank" rel="noreferrer"><img src={`/api/images/${id}`} alt={`Скриншот ${i + 1}`} /><span className="n">{i + 1}</span></a>)}</div>;
}

function Form({ skillId, note: before, version, onSent, onCancel }: { skillId: string; note: string; version: number; onSent: (id: string) => Promise<void>; onCancel?: () => void }) {
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [note, setNote] = useState(before);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function add(list: FileList | null) {
    const images = [...(list ?? [])].filter((f) => f.type.startsWith('image/'));
    if (list?.length && !images.length) return setError('Нужны картинки: PNG, JPG или WebP');
    setError(files.length + images.length > MAX ? `Взяли первые ${MAX}, больше приложить нельзя` : '');
    setFiles((old) => [...old, ...images.slice(0, MAX - old.length).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); };

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!files.length) return setError('Приложи хотя бы один скриншот');
    if (note.trim().length < 40) return setError('Напиши пару предложений: что решал и почему');
    setBusy(true);
    setError('');
    const data = new FormData();
    data.set('skillId', skillId);
    data.set('note', note);
    files.forEach((f) => data.append('images', f.file));
    try {
      await onSent((await api<{ id: string }>('/api/submissions', data)).id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="stack wide" onSubmit={send}>
      <div className="stack">
        <h2>{version > 1 ? `Версия ${version}` : 'Твоя работа'}</h2>
        {files.length > 0 && (
          <div className="shots">{files.map((f, i) => (
            <div key={f.url} className="shot"><img src={f.url} alt={f.file.name} /><span className="n">{i + 1}</span>
              <button type="button" aria-label={`Убрать ${f.file.name}`} onClick={() => { URL.revokeObjectURL(f.url); setFiles(files.filter((x) => x !== f)); }}><span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg></span></button>
            </div>
          ))}</div>
        )}
        {files.length < MAX && (
          <label className={`drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => { add(e.target.files); e.target.value = ''; }} disabled={busy} />
            <span>{files.length ? 'Добавить ещё' : 'Перетащи скриншоты или выбери файлы'}</span>
            <span className="small soft">До {MAX} картинок, каждая до 10 МБ</span>
          </label>
        )}
      </div>
      <div>
        <label className="cap" htmlFor="note">Что решал и почему</label>
        <textarea id="note" rows={7} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} maxLength={5000} />
      </div>
      {error && <p className="bad" role="alert">{error}</p>}
      <div className="row"><button className="btn" disabled={busy}>{busy ? 'Отправляем…' : 'Отправить на разбор'}</button>{onCancel && <button type="button" className="btn text" onClick={onCancel} disabled={busy}>Отмена</button>}</div>
    </form>
  );
}

const Mark = ({ ok }: { ok: boolean }) => (
  <svg role="img" aria-label={ok ? 'Выполнен' : 'Не выполнен'} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke={ok ? '#4fe066' : '#ff8f85'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ok ? 'M4 10.500l4 4 8-9' : 'M5 5l10 10M15 5L5 15'} /></svg>
);

function Result({ work, criteria, reload, edit }: { work: SubmissionView; criteria: Criterion[]; reload: () => Promise<void>; edit: () => void }) {
  const router = useRouter();
  const [met, setMet] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function act(path: string, data: unknown, then: () => unknown) {
    setBusy(true);
    setError('');
    try {
      await api(`/api/submissions/${work.id}/${path}`, data);
      await then();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  const fail = error && <p className="bad" role="alert">{error}</p>;

  if (work.status !== 'done') {
    const failed = work.status === 'failed';
    return (
      <section className="stack wide">
        <div className="stack">
          <h2>{failed ? 'Разбор не получился' : 'Проверь работу сам'}</h2>
          <p className="soft">{failed ? 'Сервис проверки не ответил после трёх попыток. Работа сохранена, загружать её заново не нужно. Попробуй ещё раз или пройди по критериям сам.' : 'Автоматическая проверка сейчас недоступна. Работа сохранена. Отметь критерии, которые честно выполнены.'}</p>
          {failed && <div className="row"><button type="button" className="btn" disabled={busy} onClick={() => act('retry', {}, reload)}>Проверить ещё раз</button></div>}
        </div>
        <Shots work={work} />
        <ul className="list">{criteria.map((c) => <li key={c.id}><label className="check"><input type="checkbox" checked={met.has(c.id)} onChange={() => setMet((s) => { const n = new Set(s); if (!n.delete(c.id)) n.add(c.id); return n; })} /><span><b>{c.title}</b>{!c.required && <span>желательно</span>}</span></label></li>)}</ul>
        {fail}
        <div className="row"><button type="button" className={`btn${failed ? ' line' : ''}`} disabled={busy} onClick={() => act('self', { met: [...met] }, reload)}>Готово</button><button type="button" className="btn text" onClick={edit}>Загрузить другую версию</button></div>
      </section>
    );
  }
  const by = new Map(work.results.map((r) => [r.criterion_id, r]));
  const done = work.results.filter((r) => r.met).map((r) => r.criterion_id), ok = canClose(criteria, done), ai = work.results.some((r) => r.by_ai);
  return (
    <section className="stack wide">
      <div className="stack">
        <h1>{work.closed ? 'Навык закрыт' : `Выполнено ${done.length} из ${criteria.length}`}</h1>
        <p className="soft">{work.closed ? 'Работа сохранена, её можно добавить в портфолио как кейс.' : ok ? `Навык можно закрывать. ${ai ? 'Это разбор ИИ, решение за тобой.' : ''}` : 'Чтобы закрыть навык, нужны все обязательные критерии и не меньше 80% от всех.'}</p>
      </div>
      <ul className="list">{criteria.map((c) => { const r = by.get(c.id); return <li key={c.id} className="crit"><Mark ok={!!r?.met} /><div><b>{c.title}</b>{r?.comment && <p>{r.screenshot ? `Скриншот ${r.screenshot}. ` : ''}{r.comment}</p>}</div></li>; })}</ul>
      <Shots work={work} />
      {fail}
      <div className="row">
        {work.closed ? <Link className="btn" href="/">К следующему навыку</Link> : <>
          {ok && <button type="button" className="btn" disabled={busy} onClick={() => act('close', {}, () => { router.push('/'); router.refresh(); })}>Закрыть навык</button>}
          <button type="button" className={`btn${ok ? ' line' : ''}`} onClick={edit}>Доработать</button></>}
      </div>
    </section>
  );
}
