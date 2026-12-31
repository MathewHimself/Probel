'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AddVacancy } from '@/components/AddVacancy';
import { api } from '@/lib/client';

export function AddButton() {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="btn" onClick={() => setOpen(true)}>Добавить вакансию</button><AddVacancy open={open} onClose={() => setOpen(false)} /></>;
}

export function RemoveButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    try {
      await api(`/api/vacancies/${id}`, {}, 'DELETE');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (error) return <p className="small bad" role="alert">{error}</p>;
  return ask
    ? <div className="row"><button type="button" className="btn line" onClick={remove}>Удалить</button><button type="button" className="btn text" onClick={() => setAsk(false)}>Оставить</button></div>
    : <button type="button" className="btn text" aria-label={`Удалить вакансию «${title}»`} onClick={() => setAsk(true)}>Удалить</button>;
}
