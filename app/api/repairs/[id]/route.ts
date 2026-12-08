import { NextRequest, NextResponse } from 'next/server';
import RepairJob, { RepairStatus } from '@/lib/models/RepairJob';
import { isRepairActor, loadRepairActor, partsTotalOf, presentRepair, REPAIR_STATUSES, repairPaymentStatus } from '@/lib/repairs';
import { mergeRepairParts, parseRepairParts } from '@/lib/repair-sale';
import Order from '@/lib/models/Order';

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
    const previous = Number(job.amountPaid) || 0;
    if (amountPaid > previous) {
      job.payments = job.payments || [];
      job.payments.push({
        amount: amountPaid - previous,
        method: 'cash',
        note: 'Recorded on the repair',
        paidAt: new Date(),
      });
      job.amountPaid = amountPaid;
    }
  }
  if (typeof body.workDone === 'string') job.workDone = body.workDone.trim();
  if (typeof body.notes === 'string') job.notes = body.notes.trim();
  const textFields = ['item', 'problem', 'customerName', 'customerPhone', 'equipmentType', 'brand', 'modelName', 'serialNumber', 'devicePassword', 'accessories', 'deleteFiles', 'warranty', 'fixChoice', 'repairType'] as const;
  for (const field of textFields) {
    if (typeof body[field] === 'string') job[field] = body[field].trim();
  }
  if (Array.isArray(body.parts)) {
    job.parts = mergeRepairParts(job.parts || [], parseRepairParts(body.parts), actor.name || 'Staff');
  }
  if (body.laborPrice != null) {
    const laborPrice = Number(body.laborPrice);
    if (!Number.isFinite(laborPrice) || laborPrice < 0) {
      return NextResponse.json({ success: false, error: 'Invalid repair charge' }, { status: 400 });
    }
    job.laborPrice = laborPrice;
  }
  if (body.laborPrice != null || Array.isArray(body.parts)) {
    job.price = (Number(job.laborPrice) || 0) + partsTotalOf(job.parts);
  }
  job.paymentStatus = repairPaymentStatus(job.price, job.amountPaid || 0);
  await job.save();

  if (job.orderId) {
    const services = [
      { serviceId: 'repair-labour', serviceName: 'Repair labour', quantity: 1, price: String(job.laborPrice || 0) },
      ...(job.parts || []).filter((part) => !part.removed).map((part) => ({
        serviceId: part.source === 'inventory' ? String(part.inventoryId || '') : `outside-${String(part.name || '').slice(0, 20)}`,
        serviceName: part.source === 'outside' ? `${part.name} (bought outside)` : part.name,
        quantity: part.quantity,
        price: String(part.unitPrice),
      })),
    ];
    const paid = Number(job.amountPaid) || 0;
    const remaining = Math.max(0, job.price - paid);
    await Order.findByIdAndUpdate(job.orderId, {
      $set: {
        services,
        totalAmount: job.price,
        remainingBalance: remaining,
        remainingAmount: remaining,
        'customer.name': job.customerName,
        'customer.phone': job.customerPhone,
        notes: `Repair ${job.repairNumber}`,
      },
    });
  }

  return NextResponse.json({ success: true, repair: presentRepair(job) });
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
