import '@fontsource-variable/geologica';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Пробел', description: 'Показывает дизайнеру, какого навыка не хватает для нужных вакансий, и помогает закрыть его работой в портфолио.' };
export const viewport: Viewport = { themeColor: '#070707', colorScheme: 'dark' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
