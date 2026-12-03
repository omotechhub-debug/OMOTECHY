import { NextRequest, NextResponse } from 'next/server';
import RepairJob, { RepairStatus } from '@/lib/models/RepairJob';
import { formatKenyaDateTime } from '@/lib/kenya-time';
import { isRepairActor, loadRepairActor, REPAIR_STATUSES, repairPaymentStatus } from '@/lib/repairs';

function present(job: {
  _id: unknown;
  repairNumber: string;
  item: string;
  repairType: string;
  problem?: string;
  workDone?: string;
  customerName: string;
  customerPhone?: string;
  price: number;
  amountPaid?: number;
  paymentStatus: string;
  status: string;
  notes?: string;
  imageUrl?: string;
  technicianId: unknown;
  technicianName: string;
  technicianEmail?: string;
  loggedAt: Date;
  readyAt?: Date;
  collectedAt?: Date;
}) {
  const price = Number(job.price) || 0;
  const amountPaid = Number(job.amountPaid) || 0;
  return {
    id: String(job._id),
    repairNumber: job.repairNumber,
    item: job.item,
    repairType: job.repairType,
    problem: job.problem || '',
    workDone: job.workDone || '',
    customerName: job.customerName,
    customerPhone: job.customerPhone || '',
    price,
    amountPaid,
    balance: Math.max(0, price - amountPaid),
    paymentStatus: job.paymentStatus,
    status: job.status,
    notes: job.notes || '',
    imageUrl: job.imageUrl || '',
    technicianId: String(job.technicianId),
    technicianName: job.technicianName,
    technicianEmail: job.technicianEmail || '',
    loggedAt: job.loggedAt,
    loggedAtLabel: formatKenyaDateTime(job.loggedAt),
    readyAtLabel: job.readyAt ? formatKenyaDateTime(job.readyAt) : '',
    collectedAtLabel: job.collectedAt ? formatKenyaDateTime(job.collectedAt) : '',
  };
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;

  const { id } = await context.params;
  const job = await RepairJob.findById(id);
  if (!job) {
    return NextResponse.json({ success: false, error: 'Repair not found' }, { status: 404 });
  }
  if (actor.role !== 'superadmin' && String(job.technicianId) !== String(actor._id)) {
    return NextResponse.json({ success: false, error: 'You can only update your own repairs' }, { status: 403 });
  }

  const body = await request.json();
  if (typeof body.status === 'string') {
    if (!REPAIR_STATUSES.includes(body.status as RepairStatus)) {
      return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
    }
    job.status = body.status as RepairStatus;
    if (job.status === 'ready' && !job.readyAt) job.readyAt = new Date();
    if (job.status === 'collected' && !job.collectedAt) job.collectedAt = new Date();
  }
  if (body.price != null) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ success: false, error: 'Invalid price' }, { status: 400 });
    }
    job.price = price;
  }
  if (body.amountPaid != null) {
    const amountPaid = Number(body.amountPaid);
    if (!Number.isFinite(amountPaid) || amountPaid < 0) {
      return NextResponse.json({ success: false, error: 'Invalid amount paid' }, { status: 400 });
    }
    job.amountPaid = amountPaid;
  }
  if (typeof body.workDone === 'string') job.workDone = body.workDone.trim();
  if (typeof body.notes === 'string') job.notes = body.notes.trim();
  job.paymentStatus = repairPaymentStatus(job.price, job.amountPaid || 0);
  await job.save();

  return NextResponse.json({ success: true, repair: present(job) });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;
  if (actor.role !== 'superadmin') {
    return NextResponse.json({ success: false, error: 'Only a superadmin can delete a repair' }, { status: 403 });
  }

  const { id } = await context.params;
  const deleted = await RepairJob.findByIdAndDelete(id);
  if (!deleted) {
    return NextResponse.json({ success: false, error: 'Repair not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
