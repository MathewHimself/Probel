'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="page"><div className="stack" style={{ marginTop: 120, maxWidth: 560 }}><h1>Не получилось открыть страницу</h1><p className="soft">Твои данные сохранены. Скорее всего, мы потеряли связь с базой.</p><div className="row"><button type="button" className="btn" onClick={reset}>Попробовать ещё раз</button></div></div></main>;
}
