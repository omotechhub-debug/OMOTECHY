import { NextRequest, NextResponse } from 'next/server';
import RepairJob from '@/lib/models/RepairJob';
import Order from '@/lib/models/Order';
import { mpesaService } from '@/lib/mpesa';
import { normalizeKenyaPhoneLocal } from '@/lib/phone-utils';
import { mpesaOrderIdFromOrder } from '@/lib/order-number';
import { isRepairActor, loadRepairActor, presentRepair } from '@/lib/repairs';
import { sellRepairParts } from '@/lib/repair-sale';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;

  const { id } = await context.params;
  const job = await RepairJob.findById(id);
  if (!job) return NextResponse.json({ success: false, error: 'Repair not found' }, { status: 404 });
  if (actor.role !== 'superadmin' && String(job.technicianId) !== String(actor._id)) {
    return NextResponse.json({ success: false, error: 'You can only prompt payment for your own repairs' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const phone = normalizeKenyaPhoneLocal(body.phone || job.customerPhone);
  if (!phone) {
    return NextResponse.json({ success: false, error: 'Enter a valid customer phone for the M-Pesa prompt' }, { status: 400 });
  }
  job.customerPhone = phone;

  if (!job.orderId) {
    await sellRepairParts({ repair: job, actor });
  }
  await job.save();

  const order = await Order.findById(job.orderId);
  if (!order) return NextResponse.json({ success: false, error: 'Sale order was not created' }, { status: 500 });
  if (order.paymentStatus === 'paid') {
    return NextResponse.json({ success: false, error: 'This repair is already paid' }, { status: 400 });
  }

  const balance = Math.max(0, Number(job.price) - (Number(job.amountPaid) || 0));
  if (balance <= 0) {
    return NextResponse.json({ success: false, error: 'Nothing left to pay' }, { status: 400 });
  }

  const callbackUrl = process.env.MPESA_CALLBACK_URL ||
    `${process.env.NEXT_PUBLIC_BASE_URL || 'https://www.omotech.co.ke'}/api/mpesa/callback`;
  const accountReference = mpesaOrderIdFromOrder(order);
  const result = await mpesaService.initiateSTKPush({
    phoneNumber: phone,
    amount: balance,
    orderId: accountReference,
    accountReference,
    callbackUrl,
  });

  if (!result.success || !result.checkoutRequestId) {
    return NextResponse.json({ success: false, error: result.error || 'M-Pesa prompt failed' }, { status: 400 });
  }

  await Order.findByIdAndUpdate(order._id, {
    $set: {
      paymentStatus: 'pending',
      paymentMethod: 'mpesa_stk',
      checkoutRequestId: result.checkoutRequestId,
      phoneNumber: phone,
      paymentInitiatedAt: new Date(),
      'customer.phone': phone,
      paybillAccount: accountReference,
      pendingMpesaPayment: {
        checkoutRequestId: result.checkoutRequestId,
        merchantRequestId: result.merchantRequestId,
        amount: balance,
        phoneNumber: phone,
        paymentType: 'full',
        accountReference,
        initiatedAt: new Date(),
        status: 'pending',
      },
    },
  });

  return NextResponse.json({
    success: true,
    checkoutRequestId: result.checkoutRequestId,
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    repair: presentRepair(job),
  });
}
