import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import RepairJob from '@/lib/models/RepairJob';
import { formatKenyaDateTime } from '@/lib/kenya-time';
import {
  isRepairActor,
  loadRepairActor,
  nextRepairNumber,
  repairPaymentStatus,
  REPAIR_TYPES,
} from '@/lib/repairs';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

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
  const jobs = await RepairJob.find(query).sort({ loggedAt: -1 }).limit(500).lean();
  return NextResponse.json({
    success: true,
    scope: actor.role === 'superadmin' ? 'all' : 'mine',
    repairs: jobs.map(present),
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
    const notes = String(form.get('notes') || '').trim();
    const price = Number(form.get('price'));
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
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ success: false, error: 'Enter the price to be paid' }, { status: 400 });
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
      price,
      amountPaid,
      paymentStatus: repairPaymentStatus(price, amountPaid),
      status: 'received',
      notes,
      imageUrl,
      technicianId: actor._id,
      technicianName: actor.name || 'Technician',
      technicianEmail: actor.email || '',
      loggedAt: new Date(),
    });

    return NextResponse.json({ success: true, repair: present(job) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the repair';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
