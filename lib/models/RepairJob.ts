import mongoose, { Schema, Document } from 'mongoose';

export type RepairStatus = 'received' | 'in-progress' | 'waiting-parts' | 'ready' | 'collected' | 'cancelled';
export type RepairPaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface IRepairJob extends Document {
  repairNumber: string;
  item: string;
  repairType: string;
  problem: string;
  workDone: string;
  customerName: string;
  customerPhone: string;
  equipmentType: string;
  brand: string;
  modelName: string;
  serialNumber: string;
  devicePassword: string;
  accessories: string;
  deleteFiles: string;
  warranty: string;
  fixChoice: string;
  laborPrice: number;
  parts: Array<{
    source: 'inventory' | 'outside';
    inventoryId?: string;
    name: string;
    quantity: number;
    unitPrice: number;
    buyPrice?: number;
    removed?: boolean;
    removedAt?: Date;
    removedByName?: string;
    originalQuantity?: number;
  }>;
  payments: Array<{
    amount: number;
    method: 'cash' | 'mpesa' | 'other';
    phone?: string;
    receipt?: string;
    note?: string;
    paidAt: Date;
  }>;
  price: number;
  amountPaid: number;
  orderId?: mongoose.Types.ObjectId;
  orderNumber?: string;
  stockDeducted: boolean;
  paymentStatus: RepairPaymentStatus;
  status: RepairStatus;
  notes: string;
  imageUrl: string;
  technicianId: mongoose.Types.ObjectId;
  technicianName: string;
  technicianEmail: string;
  technicianPaidOut: number;
  loggedAt: Date;
  readyAt?: Date;
  collectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RepairJobSchema = new Schema<IRepairJob>({
  repairNumber: { type: String, required: true, unique: true, index: true },
  item: { type: String, required: true, trim: true },
  repairType: { type: String, required: true, trim: true },
  problem: { type: String, default: '', trim: true },
  workDone: { type: String, default: '', trim: true },
  customerName: { type: String, required: true, trim: true },
  customerPhone: { type: String, default: '', trim: true },
  equipmentType: { type: String, default: '', trim: true },
  brand: { type: String, default: '', trim: true },
  modelName: { type: String, default: '', trim: true },
  serialNumber: { type: String, default: '', trim: true },
  devicePassword: { type: String, default: '', trim: true },
  accessories: { type: String, default: '', trim: true },
  deleteFiles: { type: String, default: '', trim: true },
  warranty: { type: String, default: '', trim: true },
  fixChoice: { type: String, default: '', trim: true },
  laborPrice: { type: Number, default: 0, min: 0 },
  parts: {
    type: [{
      source: { type: String, enum: ['inventory', 'outside'], required: true },
      inventoryId: { type: String, default: '' },
      name: { type: String, required: true, trim: true },
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: { type: Number, required: true, min: 0 },
      buyPrice: { type: Number, default: 0, min: 0 },
      removed: { type: Boolean, default: false },
      removedAt: { type: Date },
      removedByName: { type: String, default: '' },
      originalQuantity: { type: Number, default: 0 },
    }],
    default: [],
  },
  payments: {
    type: [{
      amount: { type: Number, required: true, min: 0 },
      method: { type: String, enum: ['cash', 'mpesa', 'other'], default: 'cash' },
      phone: { type: String, default: '' },
      receipt: { type: String, default: '' },
      note: { type: String, default: '' },
      paidAt: { type: Date, default: Date.now },
    }],
    default: [],
  },
  price: { type: Number, required: true, min: 0 },
  orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
  orderNumber: { type: String, default: '' },
  stockDeducted: { type: Boolean, default: false },
  amountPaid: { type: Number, default: 0, min: 0 },
  paymentStatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
  status: {
    type: String,
    enum: ['received', 'in-progress', 'waiting-parts', 'ready', 'collected', 'cancelled'],
    default: 'received',
  },
  notes: { type: String, default: '', trim: true },
  imageUrl: { type: String, default: '' },
  technicianId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  technicianName: { type: String, required: true, trim: true },
  technicianEmail: { type: String, default: '', trim: true },
  technicianPaidOut: { type: Number, default: 0, min: 0 },
  loggedAt: { type: Date, required: true, default: Date.now, index: true },
  readyAt: { type: Date },
  collectedAt: { type: Date },
}, { timestamps: true });

if (mongoose.models.RepairJob) {
  delete mongoose.models.RepairJob;
}

export default mongoose.model<IRepairJob>('RepairJob', RepairJobSchema);
