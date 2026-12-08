import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import RepairJob from '@/lib/models/RepairJob';
import RepairPayout from '@/lib/models/RepairPayout';
import { formatKenyaDateTime } from '@/lib/kenya-time';
import {
  isRepairActor,
  loadRepairActor,
  nextRepairNumber,
  partsTotalOf,
  presentRepair,
  repairPaymentStatus,
  REPAIR_TYPES,
} from '@/lib/repairs';
import { parseRepairParts, sellRepairParts } from '@/lib/repair-sale';
import Order from '@/lib/models/Order';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function presentPayout(payout: {
  _id: unknown;
  technicianId: unknown;
  technicianName: string;
  amount: number;
  clearedAt: Date;
  clearedByName?: string;
  jobs?: Array<{ repairNumber: string; customerName?: string; amountPaid?: number; shareCleared?: number }>;
}) {
  return {
    id: String(payout._id),
    technicianId: String(payout.technicianId),
    technicianName: payout.technicianName,
    amount: Number(payout.amount) || 0,
    clearedAtLabel: formatKenyaDateTime(payout.clearedAt),
    clearedByName: payout.clearedByName || '',
    jobs: (payout.jobs || []).map((job) => ({
      repairNumber: job.repairNumber,
      customerName: job.customerName || '',
      amountPaid: Number(job.amountPaid) || 0,
      shareCleared: Number(job.shareCleared) || 0,
    })),
  };
}

async function uploadRepairImage(file: File) {
  if (!file.type.startsWith('image/')) {
    throw new Error('The attachment must be an image');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be smaller than 5MB');
  }
  if (!process.env.CLOUDINARY_CLOUD_NAME) {
    throw new Error('Image upload is not configured');
  }
  const bytes = await file.arrayBuffer();
  const base64 = `data:${file.type};base64,${Buffer.from(bytes).toString('base64')}`;
  const result = await cloudinary.uploader.upload(base64, {
    folder: 'omotech-repairs',
    resource_type: 'image',
  });
  return result.secure_url as string;
}

export async function GET(request: NextRequest) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;

  const query = actor.role === 'superadmin' ? {} : { technicianId: actor._id };
  const [jobs, payouts] = await Promise.all([
    RepairJob.find(query).sort({ loggedAt: -1 }).limit(500),
    RepairPayout.find(query).sort({ clearedAt: -1 }).limit(200).lean(),
  ]);
  for (const job of jobs) {
    if (!job.orderId) continue;
    const order = await Order.findById(job.orderId).select('paymentStatus amountPaid phoneNumber mpesaReceiptNumber').lean();
    const paid = Number(order?.amountPaid) || 0;
    const currentPaid = Number(job.amountPaid) || 0;
    if (order && (order.paymentStatus === 'paid' || order.paymentStatus === 'partial') && paid > currentPaid) {
      job.payments = job.payments || [];
      job.payments.push({
        amount: paid - currentPaid,
        method: 'mpesa',
        phone: order.phoneNumber || job.customerPhone || '',
        receipt: order.mpesaReceiptNumber || '',
        note: 'M-Pesa payment',
        paidAt: new Date(),
      });
      job.amountPaid = paid;
      job.paymentStatus = repairPaymentStatus(job.price, paid);
      await job.save();
    }
  }
  return NextResponse.json({
    success: true,
    scope: actor.role === 'superadmin' ? 'all' : 'mine',
    repairs: jobs.map(presentRepair),
    payouts: payouts.map(presentPayout),
  });
}

export async function POST(request: NextRequest) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;

  try {
    const form = await request.formData();
    const item = String(form.get('item') || '').trim();
    const selectedType = String(form.get('repairType') || '').trim();
    const otherDetail = String(form.get('otherDetail') || '').trim();
    const problem = String(form.get('problem') || '').trim();
    const workDone = String(form.get('workDone') || '').trim();
    const customerName = String(form.get('customerName') || '').trim();
    const customerPhone = String(form.get('customerPhone') || '').trim();
    const equipmentType = String(form.get('equipmentType') || '').trim();
    const brand = String(form.get('brand') || '').trim();
    const modelName = String(form.get('modelName') || '').trim();
    const serialNumber = String(form.get('serialNumber') || '').trim();
    const devicePassword = String(form.get('devicePassword') || '').trim();
    const accessories = String(form.get('accessories') || '').trim();
    const deleteFiles = String(form.get('deleteFiles') || '').trim();
    const warranty = String(form.get('warranty') || '').trim();
    const fixChoice = String(form.get('fixChoice') || '').trim();
    const notes = String(form.get('notes') || '').trim();
    let parts: ReturnType<typeof parseRepairParts> = [];
    try {
      parts = parseRepairParts(JSON.parse(String(form.get('parts') || '[]')));
    } catch {
      parts = [];
    }
    for (const part of parts) {
      if (part.source === 'outside') part.unitPrice = part.buyPrice || part.unitPrice;
    }
    const laborPrice = Math.max(0, Number(form.get('laborPrice') || form.get('price')) || 0);
    const price = laborPrice + partsTotalOf(parts);
    const amountPaid = Math.max(0, Number(form.get('amountPaid')) || 0);
    const image = form.get('image');

    if (!item || !selectedType || !customerName) {
      return NextResponse.json({ success: false, error: 'Item, repair type, and customer name are required' }, { status: 400 });
    }
    if (!REPAIR_TYPES.includes(selectedType as typeof REPAIR_TYPES[number])) {
      return NextResponse.json({ success: false, error: 'Choose a repair type' }, { status: 400 });
    }
    if (selectedType === 'Other' && !otherDetail) {
      return NextResponse.json({ success: false, error: 'Write exactly what the repair is' }, { status: 400 });
    }
    const repairType = selectedType === 'Other' ? otherDetail.slice(0, 80) : selectedType;
    if (!Number.isFinite(laborPrice) || laborPrice < 0 || price < 0) {
      return NextResponse.json({ success: false, error: 'Enter the repair charge' }, { status: 400 });
    }

    let imageUrl = '';
    if (image instanceof File && image.size > 0) {
      imageUrl = await uploadRepairImage(image);
    }

    const job = await RepairJob.create({
      repairNumber: nextRepairNumber(),
      item,
      repairType,
      problem,
      workDone,
      customerName,
      customerPhone,
      laborPrice,
      parts,
      equipmentType,
      brand,
      modelName,
      serialNumber,
      devicePassword,
      accessories,
      deleteFiles,
      warranty,
      fixChoice,
      price,
      amountPaid,
      payments: amountPaid > 0 ? [{ amount: amountPaid, method: 'cash', note: 'Paid when the repair was logged', paidAt: new Date() }] : [],
      paymentStatus: repairPaymentStatus(price, amountPaid),
      status: 'received',
      notes,
      imageUrl,
      technicianId: actor._id,
      technicianName: actor.name || 'Technician',
      technicianEmail: actor.email || '',
      loggedAt: new Date(),
    });

    if (customerPhone && (parts.length > 0 || price > 0)) {
      try {
        await sellRepairParts({ repair: job, actor });
        await job.save();
      } catch (saleError) {
        await RepairJob.deleteOne({ _id: job._id });
        const message = saleError instanceof Error ? saleError.message : 'Could not create the sale';
        return NextResponse.json({ success: false, error: message }, { status: 400 });
      }
    }

    return NextResponse.json({ success: true, repair: presentRepair(job) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the repair';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
