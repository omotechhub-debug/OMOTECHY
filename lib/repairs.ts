import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/lib/models/User';
import { requireAuth } from '@/lib/auth';
import { formatKenyaDate, formatKenyaDateTime, kenyaDateKey } from '@/lib/kenya-time';
import { getServerFeatures } from '@/lib/server-control';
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

export const TECHNICIAN_SHARE = 0.4;

export function partsTotalOf(parts?: Array<{ quantity?: number; unitPrice?: number; removed?: boolean }>) {
  return (parts || []).reduce((sum, part) => {
    if (part.removed) return sum;
    const quantity = Math.max(0, Number(part.quantity) || 0);
    const unitPrice = Math.max(0, Number(part.unitPrice) || 0);
    return sum + quantity * unitPrice;
  }, 0);
}

export function technicianShareKes(amountPaid: number, partsTotal = 0) {
  const laborPaid = Math.max(0, (Number(amountPaid) || 0) - Math.max(0, partsTotal));
  return Math.round(laborPaid * TECHNICIAN_SHARE);
}

export function presentRepair(job: {
  _id: unknown;
  repairNumber: string;
  item: string;
  repairType: string;
  problem?: string;
  workDone?: string;
  customerName: string;
  customerPhone?: string;
  equipmentType?: string;
  brand?: string;
  modelName?: string;
  serialNumber?: string;
  devicePassword?: string;
  accessories?: string;
  deleteFiles?: string;
  warranty?: string;
  fixChoice?: string;
  price: number;
  amountPaid?: number;
  paymentStatus: string;
  status: string;
  notes?: string;
  imageUrl?: string;
  technicianId: unknown;
  technicianName: string;
  technicianEmail?: string;
  technicianPaidOut?: number;
  laborPrice?: number;
  parts?: Array<{ quantity?: number; unitPrice?: number; source?: string; inventoryId?: string; name?: string; buyPrice?: number; removed?: boolean; removedAt?: Date; removedByName?: string; originalQuantity?: number }>;
  payments?: Array<{ amount?: number; method?: string; phone?: string; receipt?: string; note?: string; paidAt?: Date }>;
  orderId?: unknown;
  orderNumber?: string;
  loggedAt: Date;
  readyAt?: Date;
  collectedAt?: Date;
}) {
  const price = Number(job.price) || 0;
  const amountPaid = Number(job.amountPaid) || 0;
  const parts = job.parts || [];
  const partsTotal = partsTotalOf(parts);
  const laborPrice = Number(job.laborPrice ?? Math.max(0, price - partsTotal)) || 0;
  const technicianShare = technicianShareKes(amountPaid, partsTotal);
  const technicianPaidOut = Math.min(technicianShare, Math.max(0, Number(job.technicianPaidOut) || 0));
  return {
    id: String(job._id),
    repairNumber: job.repairNumber,
    item: job.item,
    repairType: job.repairType,
    problem: job.problem || '',
    workDone: job.workDone || '',
    customerName: job.customerName,
    customerPhone: job.customerPhone || '',
    equipmentType: job.equipmentType || '',
    brand: job.brand || '',
    modelName: job.modelName || '',
    serialNumber: job.serialNumber || '',
    devicePassword: job.devicePassword || '',
    accessories: job.accessories || '',
    deleteFiles: job.deleteFiles || '',
    warranty: job.warranty || '',
    fixChoice: job.fixChoice || '',
    price,
    laborPrice,
    partsTotal,
    parts: parts.map((part) => ({
      source: part.source || 'inventory',
      inventoryId: part.inventoryId || '',
      name: part.name || '',
      quantity: Number(part.quantity) || 0,
      unitPrice: Number(part.unitPrice) || 0,
      buyPrice: Number(part.buyPrice) || 0,
      removed: Boolean(part.removed),
      removedByName: part.removedByName || '',
      removedAtLabel: part.removedAt ? formatKenyaDateTime(part.removedAt) : '',
      originalQuantity: Number(part.originalQuantity) || Number(part.quantity) || 0,
    })),
    payments: (job.payments || []).map((payment) => ({
      amount: Number(payment.amount) || 0,
      method: payment.method || 'cash',
      phone: payment.phone || '',
      receipt: payment.receipt || '',
      note: payment.note || '',
      paidAtLabel: payment.paidAt ? formatKenyaDateTime(payment.paidAt) : '',
    })),
    amountPaid,
    balance: Math.max(0, price - amountPaid),
    technicianShare,
    technicianPaidOut,
    technicianDue: Math.max(0, technicianShare - technicianPaidOut),
    shopShare: Math.max(0, amountPaid - technicianShare),
    paymentStatus: job.paymentStatus,
    status: job.status,
    notes: job.notes || '',
    imageUrl: job.imageUrl || '',
    technicianId: String(job.technicianId),
    technicianName: job.technicianName,
    technicianEmail: job.technicianEmail || '',
    orderId: job.orderId ? String(job.orderId) : '',
    orderNumber: job.orderNumber || '',
    loggedAt: job.loggedAt,
    loggedAtLabel: formatKenyaDateTime(job.loggedAt),
    loggedAtDate: formatKenyaDate(job.loggedAt),
    readyAtLabel: job.readyAt ? formatKenyaDateTime(job.readyAt) : '',
    collectedAtLabel: job.collectedAt ? formatKenyaDateTime(job.collectedAt) : '',
  };
}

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
  const features = await getServerFeatures();
  if (!features.repairs) {
    return NextResponse.json({ success: false, error: 'Please pay to access the functions' }, { status: 403 });
  }
  const user = await User.findById(decoded.userId).select('name email role isActive approved pagePermissions');
  if (!user || user.isActive === false || user.approved === false) {
    return NextResponse.json({ success: false, error: 'Account is not allowed to log repairs' }, { status: 403 });
  }

  const granted = Array.isArray(user.pagePermissions)
    && user.pagePermissions.some((permission) => permission.page === 'repairs' && permission.canView);
  const allowed = user.role === 'superadmin' || user.role === 'repairs' || ((user.role === 'admin' || user.role === 'manager') && granted);
  if (!allowed) {
    return NextResponse.json({ success: false, error: 'Repairs access is required' }, { status: 403 });
  }

  return user;
}

export function isRepairActor(value: unknown): value is { _id: unknown; role: string; name?: string; email?: string } {
  return Boolean(value && typeof value === 'object' && 'role' in (value as object) && '_id' in (value as object));
}
