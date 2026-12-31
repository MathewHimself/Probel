import Link from 'next/link';

export default function NotFound() {
  return <main className="page"><div className="stack" style={{ marginTop: 120, maxWidth: 560 }}><h1>Такой страницы нет</h1><div className="row"><Link className="btn" href="/">На карту</Link></div></div></main>;
}
