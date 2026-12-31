import { q } from '@/lib/db';
import { llmReady } from '@/lib/llm';

export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await q('select 1');
    return Response.json({ ok: true, llm: llmReady() });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
