import { NextResponse } from 'next/server';

// n8n trigger endpoint (disabled for v1.0 MVP)
export async function POST() {
  return NextResponse.json(
    { message: 'n8n integration is disabled in v1.0. Enable in v2.0.' },
    { status: 503 }
  );
}
