import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, verifyToken } from '@/lib/auth';
import { getServerFeatures, setServerFeatures } from '@/lib/server-control';

export async function GET() {
  const features = await getServerFeatures();
  return NextResponse.json({ success: true, features });
}

export async function PATCH(request: NextRequest) {
  const token = getTokenFromRequest(request);
  const decoded = token ? verifyToken(token) : null;
  if (!decoded || decoded.role !== 'superadmin') {
    return NextResponse.json({ success: false, error: 'Only a superadmin can change server switches' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const patch: { omotechAi?: boolean; repairs?: boolean } = {};
  if (typeof body.omotechAi === 'boolean') patch.omotechAi = body.omotechAi;
  if (typeof body.repairs === 'boolean') patch.repairs = body.repairs;
  const features = await setServerFeatures(patch);
  return NextResponse.json({ success: true, features });
}
