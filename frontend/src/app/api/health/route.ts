import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const proxyTarget = (process.env.BACKEND_INTERNAL_URL || process.env.BACKEND_URL || '').trim();
  return NextResponse.json({
    status: 'healthy',
    version: '2.0.0',
    platform: 'SecureBuild Enterprise AppSec',
    runtime: proxyTarget ? 'nextjs-proxy' : process.env.VERCEL ? 'vercel-nextjs-api' : 'nextjs-api',
  });
}
