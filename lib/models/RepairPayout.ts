import mongoose, { Schema, Document } from 'mongoose';

export interface IRepairPayoutJob {
  repairId: string;
  repairNumber: string;
  customerName: string;
  amountPaid: number;
  shareCleared: number;
}

export interface IRepairPayout extends Document {
  technicianId: mongoose.Types.ObjectId;
  technicianName: string;
  amount: number;
  clearedAt: Date;
  clearedByName: string;
  jobs: IRepairPayoutJob[];
  createdAt: Date;
  updatedAt: Date;
}

const RepairPayoutSchema = new Schema<IRepairPayout>({
  technicianId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  technicianName: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  clearedAt: { type: Date, required: true, default: Date.now, index: true },
  clearedByName: { type: String, default: '', trim: true },
  jobs: {
    type: [{
      repairId: { type: String, required: true },
      repairNumber: { type: String, required: true },
      customerName: { type: String, default: '' },
      amountPaid: { type: Number, default: 0 },
      shareCleared: { type: Number, default: 0 },
    }],
    default: [],
  },
}, { timestamps: true });

if (mongoose.models.RepairPayout) {
  delete mongoose.models.RepairPayout;
}

export default mongoose.model<IRepairPayout>('RepairPayout', RepairPayoutSchema);
