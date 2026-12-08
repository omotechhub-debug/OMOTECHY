import { NextRequest, NextResponse } from 'next/server';
import RepairJob from '@/lib/models/RepairJob';
import RepairPayout from '@/lib/models/RepairPayout';
import { formatKenyaDateTime } from '@/lib/kenya-time';
import { isRepairActor, loadRepairActor, partsTotalOf, technicianShareKes } from '@/lib/repairs';

export async function POST(request: NextRequest) {
  const actor = await loadRepairActor(request);
  if (!isRepairActor(actor)) return actor;
  if (actor.role !== 'superadmin') {
    return NextResponse.json({ success: false, error: 'Only a superadmin can clear a repair payment' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const technicianId = String(body.technicianId || '').trim();
  if (!technicianId) {
    return NextResponse.json({ success: false, error: 'Choose the repair person to pay' }, { status: 400 });
  }

  const jobs = await RepairJob.find({ technicianId }).sort({ loggedAt: 1 });
  const lines = jobs.flatMap((job) => {
    const amountPaid = Number(job.amountPaid) || 0;
    const share = technicianShareKes(amountPaid, partsTotalOf(job.parts));
    const already = Math.max(0, Number(job.technicianPaidOut) || 0);
    const due = Math.max(0, share - already);
    if (due <= 0) return [];
    return [{
      job,
      already,
      due,
      amountPaid,
      repairId: String(job._id),
      repairNumber: job.repairNumber,
      customerName: job.customerName,
      shareCleared: due,
    }];
  });

  const amount = lines.reduce((sum, line) => sum + line.due, 0);
  if (amount <= 0) {
    return NextResponse.json({ success: false, error: 'Nothing to send. Their 40% is already cleared.' }, { status: 400 });
  }

  const technicianName = lines[0]?.job.technicianName || jobs[0]?.technicianName || 'Repair person';
  const payout = await RepairPayout.create({
    technicianId,
    technicianName,
    amount,
    clearedAt: new Date(),
    clearedByName: actor.name || 'Superadmin',
    jobs: lines.map((line) => ({
      repairId: line.repairId,
      repairNumber: line.repairNumber,
      customerName: line.customerName,
      amountPaid: line.amountPaid,
      shareCleared: line.shareCleared,
    })),
  });

  try {
    for (const line of lines) {
      const match = line.already === 0
        ? {
            _id: line.job._id,
            $or: [
              { technicianPaidOut: 0 },
              { technicianPaidOut: null },
              { technicianPaidOut: { $exists: false } },
            ],
          }
        : { _id: line.job._id, technicianPaidOut: line.already };
      const updated = await RepairJob.updateOne(match, { $inc: { technicianPaidOut: line.due } });
      if (updated.modifiedCount !== 1) {
        throw new Error('This payment changed while it was being cleared. Refresh and try again.');
      }
    }
  } catch (error) {
    await RepairPayout.deleteOne({ _id: payout._id });
    const message = error instanceof Error ? error.message : 'Could not clear the payment';
    return NextResponse.json({ success: false, error: message }, { status: 409 });
  }

  return NextResponse.json({
    success: true,
    payout: {
      id: String(payout._id),
      technicianId: String(payout.technicianId),
      technicianName: payout.technicianName,
      amount: payout.amount,
      clearedAtLabel: formatKenyaDateTime(payout.clearedAt),
      clearedByName: payout.clearedByName,
      jobs: payout.jobs,
    },
  });
}
