import mongoose from 'mongoose';
import Order from '@/lib/models/Order';
import Inventory from '@/lib/models/Inventory';
import InventoryMovement from '@/lib/models/InventoryMovement';
import Station from '@/lib/models/Station';
import { generateOrderIds } from '@/lib/order-number';
import { partsTotalOf } from '@/lib/repairs';

export type RepairPartInput = {
  source: 'inventory' | 'outside';
  inventoryId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  buyPrice?: number;
};

export function mergeRepairParts(existing: Array<RepairPartInput & { removed?: boolean; removedAt?: Date; removedByName?: string; originalQuantity?: number; toObject?: () => RepairPartInput }>, incoming: RepairPartInput[], actorName: string) {
  const keyOf = (part: { source?: string; inventoryId?: string; name?: string }) => `${part.source}|${part.inventoryId || ''}|${part.name}`
  const plain = (part: RepairPartInput & { toObject?: () => RepairPartInput }) => (typeof part.toObject === 'function' ? part.toObject() : { ...part })
  const unused = [...incoming]
  const next: Array<Record<string, unknown>> = []
  for (const old of existing || []) {
    const current = plain(old) as RepairPartInput & { removed?: boolean; originalQuantity?: number }
    if (current.removed) {
      next.push(current)
      continue
    }
    const index = unused.findIndex((part) => keyOf(part) === keyOf(current))
    if (index === -1) {
      next.push({
        ...current,
        removed: true,
        removedAt: new Date(),
        removedByName: actorName,
        originalQuantity: current.originalQuantity || current.quantity,
      })
      continue
    }
    const match = unused.splice(index, 1)[0]
    if (match.quantity < current.quantity) {
      next.push({
        ...current,
        removed: true,
        removedAt: new Date(),
        removedByName: actorName,
        originalQuantity: current.originalQuantity || current.quantity,
      })
      next.push({ ...match, removed: false, originalQuantity: match.quantity, addedAt: new Date() })
    } else {
      next.push({
        ...current,
        quantity: match.quantity,
        unitPrice: match.unitPrice,
        buyPrice: match.buyPrice,
        originalQuantity: current.originalQuantity || current.quantity,
        removed: false,
      })
    }
  }
  for (const part of unused) {
    next.push({ ...part, removed: false, originalQuantity: part.quantity, addedAt: new Date() })
  }
  return next
}

export function parseRepairParts(raw: unknown): RepairPartInput[] {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((part) => {
    const source = part?.source === 'outside' ? 'outside' : 'inventory';
    const quantity = Math.max(1, Math.round(Number(part?.quantity) || 1));
    const unitPrice = Math.max(0, Number(part?.unitPrice) || 0);
    return {
      source,
      inventoryId: source === 'inventory' ? String(part?.inventoryId || '') : '',
      name: String(part?.name || '').trim(),
      quantity,
      unitPrice,
      buyPrice: source === 'outside' ? Math.max(0, Number(part?.buyPrice ?? part?.unitPrice) || 0) : 0,
    };
  }).filter((part) => part.name && (part.source === 'outside' || part.inventoryId));
}

export async function sellRepairParts(params: {
  repair: {
    repairNumber: string;
    customerName: string;
    customerPhone?: string;
    laborPrice?: number;
    price: number;
    parts?: RepairPartInput[];
    stockDeducted?: boolean;
    orderId?: unknown;
    orderNumber?: string;
  };
  actor: { _id: unknown; name?: string; role?: string };
}) {
  const repair = params.repair;
  if (repair.orderId) {
    return { orderId: String(repair.orderId), orderNumber: repair.orderNumber || '' };
  }

  const parts = (repair.parts || []).filter((part) => !(part as { removed?: boolean }).removed);
  const phone = String(repair.customerPhone || '').trim();
  if (!phone) {
    throw new Error('Add the customer phone before selling parts or prompting M-Pesa');
  }

  for (const part of parts.filter((item) => item.source === 'inventory')) {
    const inventory = await Inventory.findById(part.inventoryId);
    if (!inventory) throw new Error(`${part.name} is no longer in inventory`);
    if (inventory.stock < part.quantity) {
      throw new Error(`${inventory.name} has only ${inventory.stock} in stock`);
    }
  }

  const station = await Station.findOne().sort({ createdAt: 1 }).select('name location');
  if (!station) throw new Error('Add a station before repair sales can create orders');

  const services = [
    {
      serviceId: 'repair-labour',
      serviceName: `Repair labour`,
      quantity: 1,
      price: String(repair.laborPrice || 0),
    },
    ...parts.map((part) => ({
      serviceId: part.source === 'inventory' ? String(part.inventoryId) : `outside-${part.name.slice(0, 20)}`,
      serviceName: part.source === 'outside' ? `${part.name} (bought outside)` : part.name,
      quantity: part.quantity,
      price: String(part.unitPrice),
    })),
  ].filter((line) => Number(line.price) > 0 || line.serviceId !== 'repair-labour');

  if (services.length === 0) {
    services.push({
      serviceId: 'repair-labour',
      serviceName: 'Repair labour',
      quantity: 1,
      price: String(repair.price || 0),
    });
  }

  const ids = generateOrderIds();
  const order = await Order.create({
    customer: { name: repair.customerName || 'Customer', phone },
    services,
    location: 'main-branch',
    totalAmount: repair.price,
    paymentStatus: 'unpaid',
    remainingBalance: repair.price,
    remainingAmount: repair.price,
    amountPaid: 0,
    status: 'pending',
    orderNumber: ids.orderNumber,
    paybillAccount: ids.orderId,
    notes: `Repair ${repair.repairNumber}`,
    createdBy: {
      userId: params.actor._id,
      name: params.actor.name || 'Repair desk',
      role: params.actor.role === 'repairs' ? 'repairs' : (params.actor.role || 'admin'),
    },
    station: {
      stationId: station._id,
      name: station.name,
      location: station.location || '',
    },
  });

  if (!repair.stockDeducted) {
    for (const part of parts.filter((item) => item.source === 'inventory')) {
      const inventory = await Inventory.findById(part.inventoryId);
      if (!inventory) continue;
      const previousStock = inventory.stock;
      inventory.stock = Math.max(0, previousStock - part.quantity);
      await inventory.save();
      await InventoryMovement.create({
        inventoryItem: inventory._id,
        movementType: 'sale',
        quantity: -part.quantity,
        previousStock,
        newStock: inventory.stock,
        reason: `Repair ${repair.repairNumber}`,
        reference: ids.orderNumber,
        referenceType: 'order',
        performedBy: params.actor._id,
        notes: `Repair sale ${repair.repairNumber}`,
      });
    }
    repair.stockDeducted = true;
  }

  repair.orderId = order._id;
  repair.orderNumber = order.orderNumber;
  return { orderId: String(order._id), orderNumber: order.orderNumber, partsTotal: partsTotalOf(parts) };
}

void mongoose;
