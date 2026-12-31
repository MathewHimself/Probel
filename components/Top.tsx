import Link from 'next/link';
import type { ReactNode } from 'react';

export function Top({ children, bare }: { children?: ReactNode; bare?: boolean }) {
  return (
    <div className="top">
      {bare ? <b>Пробел</b> : <Link href="/"><b>Пробел</b></Link>}
      {!bare && <><Link className="wide" href="/">Карта</Link><Link href="/vacancies">Вакансии</Link><Link href="/works">Мои работы</Link></>}
      {children}
    </div>
  );
}
