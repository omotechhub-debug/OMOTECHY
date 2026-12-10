import mongoose from 'mongoose';

export interface IOrder extends mongoose.Document {
  orderNumber: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
  };
  services: Array<{
    serviceId: string;
    serviceName: string;
    description?: string;
    quantity: number;
    price: string;
  }>;
  pickupDate?: string;
  pickupTime?: string;
  notes?: string;
  location: string;
  totalAmount: number;
  pickDropAmount: number;
  discount: number;
  partialAmount: number;
  remainingAmount: number;
  // Add remaining balance tracking
  remainingBalance: number;
  partialPayments: Array<{
    amount: number;
    date: Date;
    mpesaReceiptNumber: string;
    phoneNumber: string;
    method: 'mpesa_stk' | 'mpesa_c2b' | 'cash' | 'bank_transfer';
  }>;
  paymentStatus: 'unpaid' | 'paid' | 'partial' | 'pending' | 'failed';
  laundryStatus: 'to-be-picked' | 'picked' | 'in-progress' | 'ready' | 'delivered';
  status: 'pending' | 'confirmed' | 'in-progress' | 'ready' | 'delivered' | 'cancelled';
  promoCode?: string;
  promoDiscount?: number;
  promotionDetails?: {
    promotionId: string;
    promoCode: string;
    discount: number;
    discountType: 'percentage' | 'fixed';
    minOrderAmount: number;
    maxDiscount: number;
    appliedAt: Date;
    lockedIn: boolean;
  };
  // Store pending payment data for exact amount matching
  pendingMpesaPayment?: {
    checkoutRequestId: string;
    merchantRequestId: string;
    amount: number;
    previousAmountPaid?: number;
    phoneNumber: string;
    paymentType: 'full' | 'partial';
    accountReference?: string;
    initiatedAt: Date;
    status: 'pending' | 'completed' | 'failed';
  };
  // M-Pesa payment fields (top level)
  checkoutRequestId?: string;
  mpesaReceiptNumber?: string;
  transactionDate?: Date;
  phoneNumber?: string;
  amountPaid?: number;
  resultCode?: number;
  resultDescription?: string;
  paymentInitiatedAt?: Date;
  paymentCompletedAt?: Date;
  purchaseConfirmationSmsSentAt?: Date;
  paybillAccount?: string;
  // M-Pesa payment fields (nested - for backward compatibility)
  mpesaPayment?: {
    checkoutRequestId?: string;
    mpesaReceiptNumber?: string;
    transactionDate?: Date;
    phoneNumber?: string;
    amountPaid?: number;
    resultCode?: number;
    resultDescription?: string;
    paymentInitiatedAt?: Date;
    paymentCompletedAt?: Date;
  };
  // C2B payment fields
  c2bPayment?: {
    transactionId?: string;
    mpesaReceiptNumber?: string;
    transactionDate?: Date;
    phoneNumber?: string;
    amountPaid?: number;
    transactionType?: string;
    billRefNumber?: string;
    thirdPartyTransID?: string;
    orgAccountBalance?: string;
    customerName?: string;
    paymentCompletedAt?: Date;
  };
  paymentMethod?: 'mpesa_stk' | 'mpesa_c2b' | 'cash' | 'bank_transfer';
  // Required fields for order tracking
  createdBy: {
    userId: mongoose.Types.ObjectId;
    name: string;
    role: 'superadmin' | 'admin' | 'manager' | 'repairs' | 'user';
  };
  station: {
    stationId: mongoose.Types.ObjectId;
    name: string;
    location: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new mongoose.Schema<IOrder>({
  orderNumber: {
    type: String,
    required: true,
    unique: true,
  },
  customer: {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      required: [true, 'Customer phone is required'],
      trim: true,
    },
    email: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
    },
  },
  services: [{
    serviceId: {
      type: String,
      required: true,
    },
    serviceName: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: String,
      required: true,
    },
  }],
  pickupDate: {
    type: String,
  },
  pickupTime: {
    type: String,
  },
  notes: {
    type: String,
    trim: true,
  },
  location: {
    type: String,
    required: true,
    default: 'main-branch',
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0,
  },
  pickDropAmount: {
    type: Number,
    min: 0,
    default: 0,
  },
  discount: {
    type: Number,
    min: 0,
    default: 0,
  },
  partialAmount: {
    type: Number,
    min: 0,
    default: 0,
  },
  remainingAmount: {
    type: Number,
    min: 0,
    default: 0,
  },
  // Add remaining balance tracking
  remainingBalance: {
    type: Number,
    min: 0,
    default: function() {
      return this.totalAmount || 0;
    }
  },
  partialPayments: [{
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    mpesaReceiptNumber: {
      type: String,
      required: true,
    },
    phoneNumber: {
      type: String,
      required: true,
    },
    method: {
      type: String,
      enum: ['mpesa_stk', 'mpesa_c2b', 'cash', 'bank_transfer'],
      required: true,
    },
  }],
  paymentStatus: {
    type: String,
    enum: ['unpaid', 'paid', 'partial', 'pending', 'failed'],
    required: true,
  },
  laundryStatus: {
    type: String,
    enum: ['to-be-picked', 'picked', 'in-progress', 'ready', 'delivered'],
    default: 'to-be-picked',
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'in-progress', 'ready', 'delivered', 'cancelled'],
    default: 'pending',
  },
  promoCode: {
    type: String,
    trim: true,
  },
  promoDiscount: {
    type: Number,
    min: 0,
  },
  promotionDetails: {
    promotionId: String,
    promoCode: String,
    discount: Number,
    discountType: {
      type: String,
      enum: ['percentage', 'fixed']
    },
    minOrderAmount: Number,
    maxDiscount: Number,
    appliedAt: {
      type: Date,
      default: Date.now
    },
    lockedIn: {
      type: Boolean,
      default: false
    }
  },
  // Store pending payment data for exact amount matching
  pendingMpesaPayment: {
    checkoutRequestId: String,
    merchantRequestId: String,
    amount: Number,
    previousAmountPaid: Number,
    phoneNumber: String,
    paymentType: {
      type: String,
      enum: ['full', 'partial']
    },
    accountReference: String,
    initiatedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending'
    }
  },
  // M-Pesa payment fields (top level)
  checkoutRequestId: String,
  mpesaReceiptNumber: String,
  transactionDate: Date,
  phoneNumber: String,
  amountPaid: Number,
  resultCode: Number,
  resultDescription: String,
  paymentInitiatedAt: Date,
  paymentCompletedAt: Date,
  purchaseConfirmationSmsSentAt: Date,
  paybillAccount: {
    type: String,
    trim: true,
    index: true,
  },
  // M-Pesa payment fields (nested - for backward compatibility)
  mpesaPayment: {
    checkoutRequestId: String,
    mpesaReceiptNumber: String,
    transactionDate: Date,
    phoneNumber: String,
    amountPaid: Number,
    resultCode: Number,
    resultDescription: String,
    paymentInitiatedAt: Date,
    paymentCompletedAt: Date,
  },
  // C2B payment fields
  c2bPayment: {
    transactionId: String,
    mpesaReceiptNumber: String,
    transactionDate: Date,
    phoneNumber: String,
    amountPaid: Number,
    transactionType: String,
    billRefNumber: String,
    thirdPartyTransID: String,
    orgAccountBalance: String,
    customerName: String,
    paymentCompletedAt: Date,
  },
  paymentMethod: {
    type: String,
    enum: ['mpesa_stk', 'mpesa_c2b', 'cash', 'bank_transfer'],
    default: 'cash',
  },
  // Required fields for order tracking
  createdBy: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Creator name is required'],
    },
    role: {
      type: String,
      enum: ['superadmin', 'admin', 'manager', 'repairs', 'user'],
      required: [true, 'Creator role is required'],
    },
  },
  station: {
    stationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Station',
      required: [true, 'Station ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Station name is required'],
    },
    location: {
      type: String,
      required: [true, 'Station location is required'],
    },
  },
}, {
  timestamps: true,
});

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, status: 1 });
orderSchema.index({ 'station.stationId': 1, createdAt: -1 });
orderSchema.index({ 'customer.phone': 1 });
orderSchema.index({ 'customer.name': 1 });

// Pre-save middleware to ensure remainingBalance is calculated correctly
orderSchema.pre('save', function(next) {
  if (this.isNew && !this.remainingBalance) {
    this.remainingBalance = this.totalAmount;
  }
  if (this.paymentStatus === 'paid' && this.status === 'pending') {
    this.status = 'confirmed';
  }
  next();
});

function getUpdatePaymentStatus(update: Record<string, any> | null) {
  if (!update) return undefined;
  return update.paymentStatus ?? update.$set?.paymentStatus;
}

function setUpdateStatus(update: Record<string, any>, status: string) {
  const hasAtomic =
    update.$set !== undefined ||
    update.$push !== undefined ||
    update.$unset !== undefined ||
    update.$inc !== undefined ||
    update.$pull !== undefined;

  if (hasAtomic) {
    update.$set = { ...(update.$set || {}), status };
    if ('status' in update) delete update.status;
    return;
  }
  update.status = status;
}

async function autoConfirmPaidOnUpdate(this: mongoose.Query<any, any>) {
  const update = this.getUpdate() as Record<string, any> | null;
  if (!update) return;

  const paymentStatus = getUpdatePaymentStatus(update);
  if (paymentStatus !== 'paid') return;

  const explicitStatus = update.status ?? update.$set?.status;
  if (explicitStatus && explicitStatus !== 'pending' && explicitStatus !== 'confirmed') return;

  const current = await this.model.findOne(this.getQuery()).select('status').lean() as { status?: string } | null;
  if (!current || current.status === 'pending') {
    setUpdateStatus(update, 'confirmed');
    this.setUpdate(update);
  }
}

orderSchema.pre('findOneAndUpdate', autoConfirmPaidOnUpdate);
orderSchema.pre('updateOne', autoConfirmPaidOnUpdate);

export default mongoose.models.Order || mongoose.model<IOrder>('Order', orderSchema); 