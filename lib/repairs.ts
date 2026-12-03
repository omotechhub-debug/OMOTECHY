import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { requireAuth } from '@/lib/auth';
import { kenyaDateKey } from '@/lib/kenya-time';
import type { RepairPaymentStatus, RepairStatus } from '@/lib/models/RepairJob';

export const REPAIR_TYPES = [
  'Screen replacement',
  'Battery',
  'Charging port',
  'Keyboard',
  'Software / virus',
  'Water damage',
  'Diagnosis only',
  'Printer / copier',
  'Gas appliance',
  'Other',
] as const;

export const REPAIR_STATUSES: RepairStatus[] = [
  'received',
  'in-progress',
  'waiting-parts',
  'ready',
  'collected',
  'cancelled',
];

export function repairPaymentStatus(price: number, amountPaid: number): RepairPaymentStatus {
  const asked = Math.max(0, Number(price) || 0);
  const paid = Math.max(0, Number(amountPaid) || 0);
  if (paid <= 0) return 'unpaid';
  if (paid + 0.009 < asked) return 'partial';
  return 'paid';
}

export function nextRepairNumber() {
  const day = kenyaDateKey(new Date()).replace(/-/g, '');
  const suffix = Math.floor(100 + Math.random() * 900);
  return `RPR-${day}-${suffix}`;
}

export async function loadRepairActor(request: NextRequest) {
  const decoded = await requireAuth(request);
  if (!decoded) {
    return NextResponse.json({ success: false, error: 'Access token required' }, { status: 401 });
  }

  await connectDB();
  const user = await User.findById(decoded.userId).select('name email role isActive approved pagePermissions');
  if (!user || user.isActive === false || user.approved === false) {
    return NextResponse.json({ success: false, error: 'Account is not allowed to log repairs' }, { status: 403 });
  }

  const granted = Array.isArray(user.pagePermissions)
    && user.pagePermissions.some((permission) => permission.page === 'repairs' && permission.canView);
  const allowed = user.role === 'superadmin' || user.role === 'repairs' || (user.role === 'admin' && granted);
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Repairs access is required' }, { status: 403 });
  }

  return user;
}

export function isRepairActor(value: unknown): value is { _id: unknown; role: string; name?: string; email?: string } {
  return Boolean(value && typeof value === 'object' && 'role' in (value as object) && '_id' in (value as object));
}
