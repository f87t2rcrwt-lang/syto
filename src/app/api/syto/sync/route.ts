import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/db';

/**
 * Синхронизация семьи между устройствами (прототип): код SYTO-XXXX -> снапшот.
 *  GET  /api/syto/sync?code=SYTO-1234 -> { exists, snapshot?, updatedAt? }
 *  PUT  /api/syto/sync { code, snapshot } -> { ok, updatedAt }
 * Снапшот хранится как строка JSON в SQLite (модель Family).
 */

const CODE_RE = /^SYTO-\d{4,6}$/;
const MAX_SNAPSHOT_CHARS = 2_000_000; // ~2 МБ — хватает на состояние + фото аватаров

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')?.trim() ?? '';
  if (!CODE_RE.test(code)) {
    return NextResponse.json({ error: 'Неверный формат кода семьи' }, { status: 400 });
  }
  try {
    const family = await db.family.findUnique({ where: { code } });
    if (!family) return NextResponse.json({ exists: false });
    return NextResponse.json({ exists: true, snapshot: JSON.parse(family.snapshot), updatedAt: family.updatedAt });
  } catch {
    return NextResponse.json({ error: 'Ошибка базы данных' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  let body: { code?: unknown; snapshot?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный JSON' }, { status: 400 });
  }
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!CODE_RE.test(code)) {
    return NextResponse.json({ error: 'Неверный формат кода семьи (SYTO-XXXX)' }, { status: 400 });
  }
  if (body.snapshot === undefined || body.snapshot === null || typeof body.snapshot !== 'object') {
    return NextResponse.json({ error: 'Снапшот обязателен' }, { status: 400 });
  }
  let json: string;
  try {
    json = JSON.stringify(body.snapshot);
  } catch {
    return NextResponse.json({ error: 'Снапшот не сериализуется' }, { status: 400 });
  }
  if (json.length > MAX_SNAPSHOT_CHARS) {
    return NextResponse.json({ error: 'Снапшот слишком большой (лимит 2 МБ)' }, { status: 413 });
  }
  try {
    const family = await db.family.upsert({
      where: { code },
      create: { code, snapshot: json },
      update: { snapshot: json },
    });
    return NextResponse.json({ ok: true, updatedAt: family.updatedAt });
  } catch {
    return NextResponse.json({ error: 'Ошибка базы данных' }, { status: 500 });
  }
}
