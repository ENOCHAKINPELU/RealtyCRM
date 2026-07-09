import { NextResponse } from 'next/server';

// n8n health endpoint (disabled for v1.0 MVP; enable in v2.0)
export async function GET() {
  return NextResponse.json({
    configured: false,
    connected: false,
    message: 'n8n integration is disabled in v1.0 MVP. Will be enabled in v2.0.',
    version: '1.0',
  });
}
