import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Order from '@/lib/models/Order';
import MpesaTransaction from '@/lib/models/MpesaTransaction';
import PaymentAuditLog from '@/lib/models/PaymentAuditLog';
import {
  normalizeKenyaPhoneLocal,
} from '@/lib/phone-utils';
import { sendPurchaseConfirmationIfNeeded } from '@/lib/purchase-confirmation-sms';

// SMS notification function
const sendPaymentConfirmationSMS = async (order: any, amountPaid: number, isFullyPaid: boolean, mpesaReceiptNumber: string) => {
  try {
    if (!order.customer?.phone) {
      console.log('No phone number available for SMS notification');
      return;
    }

    const message = isFullyPaid 
      ? `*** Payment Confirmation - Econuru Services ***

Dear ${order.customer.name},

Thank you for your payment!

Order #${order.orderNumber}
Amount Paid: Ksh ${amountPaid.toLocaleString()}
M-Pesa Receipt: ${mpesaReceiptNumber}
Payment Status: PAID

Your order is now confirmed and will be processed.

We'll keep you updated on your order progress.

Thank you for choosing Econuru Services!

Need help? Call us at +254 757 883 799`
      : `*** Payment Received - Econuru Services ***

Dear ${order.customer.name},

Thank you for your partial payment!

Order #${order.orderNumber}
Amount Paid: Ksh ${amountPaid.toLocaleString()}
M-Pesa Receipt: ${mpesaReceiptNumber}
Remaining Balance: Ksh ${(order.remainingBalance || 0).toLocaleString()}

Your payment has been processed. Please complete the remaining balance to proceed.

Thank you for choosing Econuru Services!

Need help? Call us at +254 757 883 799`;

    const response = await fetch(process.env.NODE_ENV === 'production' 
      ? 'https://www.econuru.co.ke/api/sms' 
      : 'http://localhost:3000/api/sms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        mobile: order.customer.phone,
        message,
        type: 'payment_confirmation'
      }),
    });

    const data = await response.json();
    if (data.success) {
      console.log(`✅ Payment confirmation SMS sent to ${order.customer.phone} for order ${order.orderNumber}`);
    } else {
      console.error(`❌ Failed to send payment confirmation SMS: ${data.error}`);
    }
  } catch (error) {
    console.error('SMS sending error:', error);
  }
};

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const body = await request.json();
    console.log('M-Pesa Callback received:', JSON.stringify(body, null, 2));

    // Extract callback data from M-Pesa response
    const stkCallback = body.Body?.stkCallback;
    if (!stkCallback) {
      console.error('Invalid callback format');
      return NextResponse.json({ success: false, message: 'Invalid callback format' });
    }

    const {
      CheckoutRequestID: checkoutRequestId,
      ResultCode: resultCode,
      ResultDesc: resultDesc
    } = stkCallback;

    // Find the order by checkout request ID (check both top-level and nested fields)
    const order = await Order.findOne({
      $or: [
        { checkoutRequestId: checkoutRequestId },
        { 'mpesaPayment.checkoutRequestId': checkoutRequestId },
        { 'pendingMpesaPayment.checkoutRequestId': checkoutRequestId }
      ]
    });

    if (!order) {
      console.error('Order not found for checkout request ID:', checkoutRequestId);
      return NextResponse.json({ success: false, message: 'Order not found' });
    }

    console.log('Processing payment for order:', order.orderNumber);

    const currentCheckoutId =
      order.checkoutRequestId ||
      order.pendingMpesaPayment?.checkoutRequestId ||
      order.mpesaPayment?.checkoutRequestId;
    if (currentCheckoutId && currentCheckoutId !== checkoutRequestId) {
      console.log(`Ignoring stale STK callback ${checkoutRequestId} for order ${order.orderNumber} (current ${currentCheckoutId})`);
      return NextResponse.json({ success: true, message: 'Stale callback ignored' });
    }

    // Update payment status based on result code
    if (Number(resultCode) === 0) {
      // Payment successful — Safaricom sometimes sends Item as a single object
      const rawMetadata = stkCallback.CallbackMetadata?.Item;
      const callbackMetadata = Array.isArray(rawMetadata) ? rawMetadata : rawMetadata ? [rawMetadata] : [];
      
      // Extract payment details
      let mpesaReceiptNumber = '';
      let transactionDate = '';
      let phoneNumber = '';
      let amount = 0;

      callbackMetadata.forEach((item: any) => {
        const name = String(item?.Name || item?.name || '');
        const value = item?.Value ?? item?.value;
        switch (name) {
          case 'MpesaReceiptNumber':
            mpesaReceiptNumber = String(value || '');
            break;
          case 'TransactionDate':
            transactionDate = String(value || '');
            break;
          case 'PhoneNumber':
            phoneNumber = String(value || '');
            break;
          case 'Amount':
            amount = Number(value) || 0;
            break;
        }
      });

      // Convert M-Pesa date format to Date object
      let transactionDateObj = null;
      if (transactionDate) {
        // M-Pesa date format: YYYYMMDDHHMMSS
        const year = parseInt(transactionDate.substring(0, 4));
        const month = parseInt(transactionDate.substring(4, 6)) - 1; // Month is 0-indexed
        const day = parseInt(transactionDate.substring(6, 8));
        const hour = parseInt(transactionDate.substring(8, 10));
        const minute = parseInt(transactionDate.substring(10, 12));
        const second = parseInt(transactionDate.substring(12, 14));
        transactionDateObj = new Date(year, month, day, hour, minute, second);
      }

      // Get the requested payment amount and type from pending payment data
      const requestedAmount = order.pendingMpesaPayment?.amount || order.totalAmount || 0;
      const paymentType = order.pendingMpesaPayment?.paymentType || 'full';
      const orderTotal = order.totalAmount || 0;
      const currentRemainingBalance = order.remainingBalance || orderTotal;
      const amountPaid = parseFloat(amount) || 0;
      
      const matchesRequested = Math.round(amountPaid) === Math.round(Number(requestedAmount) || 0);
      const matchesTotal = Math.round(amountPaid) === Math.round(Number(orderTotal) || 0);
      const matchesRemaining = Math.round(amountPaid) === Math.round(Number(currentRemainingBalance) || 0);
      const isExactAmountMatch = matchesRequested || matchesTotal || matchesRemaining;
      
      console.log(`💰 Payment Analysis: Type=${paymentType}, Requested=${requestedAmount}, Paid=${amountPaid}, OrderTotal=${orderTotal}, RemainingBalance=${currentRemainingBalance}, match=${isExactAmountMatch}`);

      const receiptFields = mpesaReceiptNumber ? {
        mpesaReceiptNumber,
        'mpesaPayment.mpesaReceiptNumber': mpesaReceiptNumber,
        'mpesaPayment.transactionDate': transactionDateObj,
        'mpesaPayment.phoneNumber': phoneNumber || undefined,
        'mpesaPayment.amountPaid': amountPaid,
        transactionDate: transactionDateObj,
      } : {};

      // Check for duplicate transactions
      const existingTransaction = mpesaReceiptNumber
        ? await MpesaTransaction.findOne({ mpesaReceiptNumber })
        : null;

      if (existingTransaction) {
        console.log(`⚠️ Transaction ${mpesaReceiptNumber} already exists — attaching receipt and confirming order`);
        const previousPaid = (order.partialPayments || []).reduce(
          (sum: number, payment: { amount?: number }) => sum + (Number(payment.amount) || 0),
          0
        );
        const newAmountPaid = Math.max(previousPaid, amountPaid, Number(order.amountPaid) || 0);
        const newRemainingBalance = Math.max(0, orderTotal - newAmountPaid);
        const isFullyPaid = newRemainingBalance === 0 && newAmountPaid > 0;
        await Order.findByIdAndUpdate(order._id, {
          $set: {
            ...receiptFields,
            paymentStatus: isFullyPaid ? 'paid' : (newAmountPaid > 0 ? 'partial' : order.paymentStatus),
            amountPaid: newAmountPaid,
            remainingBalance: newRemainingBalance,
            remainingAmount: newRemainingBalance,
            paymentMethod: 'mpesa_stk',
            paymentCompletedAt: new Date(),
            'pendingMpesaPayment.status': 'completed',
            ...(isFullyPaid ? { status: order.status === 'pending' ? 'confirmed' : order.status } : {}),
          }
        });
        return NextResponse.json({ 
          success: true, 
          message: 'Duplicate transaction reconciled' 
        });
      }

      // ALWAYS create M-Pesa transaction record for successful STK payments
      let mpesaTransaction;
      
      // Get the requested phone number from pending payment data
      const requestedPhoneNumber = order.pendingMpesaPayment?.phoneNumber || 'Unknown';
      const actualPhoneNumber = phoneNumber || 'Unknown';

      const localFromPrompt = normalizeKenyaPhoneLocal(order.pendingMpesaPayment?.phoneNumber);
      const localFromExistingCustomer = normalizeKenyaPhoneLocal(order.customer?.phone);
      // Keep the POS/prompt number on the order. Never copy M-Pesa callback MSISDN/hash onto customer.phone.
      const promptedCustomerPhone = localFromPrompt || localFromExistingCustomer || undefined;
      const phoneForStorage = promptedCustomerPhone || 'Unknown';
      
      // Any successful STK (ResultCode 0) is a real payment. Apply it even if
      // the cart total changed after the first prompt, so POS can detect paid.
      if (amountPaid > 0 || mpesaReceiptNumber) {
        try {
          const checkoutKey = order.checkoutRequestId || order.pendingMpesaPayment?.checkoutRequestId || '';
          const placeholder = (order.partialPayments || []).find((payment: { mpesaReceiptNumber?: string }) =>
            checkoutKey && payment.mpesaReceiptNumber === checkoutKey
          );
          if (placeholder && mpesaReceiptNumber) {
            await Order.updateOne(
              { _id: order._id, 'partialPayments.mpesaReceiptNumber': checkoutKey },
              { $set: { 'partialPayments.$.mpesaReceiptNumber': mpesaReceiptNumber, 'partialPayments.$.phoneNumber': phoneForStorage } }
            );
          }
          const previousPaid = (order.partialPayments || []).reduce(
            (sum: number, payment: { amount?: number }) => sum + (Number(payment.amount) || 0),
            0
          );
          const newAmountPaid = placeholder ? Math.max(previousPaid, Number(order.amountPaid) || 0) : previousPaid + amountPaid;
          const newRemainingBalance = Math.max(0, orderTotal - newAmountPaid);
          const isFullyPaid = newRemainingBalance === 0 && newAmountPaid > 0;
          
          // Create confirmed transaction record
          mpesaTransaction = new MpesaTransaction({
            transactionId: mpesaReceiptNumber,
            mpesaReceiptNumber: mpesaReceiptNumber,
            transactionDate: transactionDateObj || new Date(),
            phoneNumber: phoneForStorage,
            amountPaid: amountPaid,
            transactionType: 'STK_PUSH',
            billRefNumber: order.paybillAccount || order.orderNumber,
            customerName: order.customer?.name || 'STK Push Customer',
            paymentCompletedAt: new Date(),
            // Auto-confirmed for exact matches
            confirmationStatus: 'confirmed',
            pendingOrderId: order._id,
            isConnectedToOrder: true,
            connectedOrderId: order._id,
            connectedAt: new Date(),
            connectedBy: 'SYSTEM',
            confirmedBy: 'SYSTEM',
            confirmedCustomerName: order.customer?.name || 'Auto-confirmed',
            confirmedAt: new Date(),
            notes: `AUTO-CONFIRMED: STK Push exact amount match for order ${order.orderNumber}. Requested: ${requestedPhoneNumber}, Paid: ${actualPhoneNumber}. Payment type: ${paymentType}. Amount: KES ${amountPaid}. ${isFullyPaid ? 'Order fully paid.' : `Remaining balance: KES ${newRemainingBalance}`}`
          });

          await mpesaTransaction.save();

          // Add to partial payments history
          const partialPayment = {
            amount: amountPaid,
            date: transactionDateObj || new Date(),
            mpesaReceiptNumber: mpesaReceiptNumber,
            phoneNumber: phoneForStorage,
            method: 'mpesa_stk' as const
          };

          // Update order with new balance and payment info
          const updateData: any = {
            ...(placeholder ? {} : { $push: { partialPayments: partialPayment } }),
            $set: {
              remainingBalance: newRemainingBalance,
              remainingAmount: newRemainingBalance,
              paymentStatus: isFullyPaid ? 'paid' : 'partial',
              paymentMethod: 'mpesa_stk',
              resultCode: resultCode,
              resultDescription: resultDesc,
              paymentCompletedAt: new Date(),
              'mpesaPayment.checkoutRequestId': checkoutRequestId,
              'mpesaPayment.mpesaReceiptNumber': mpesaReceiptNumber,
              'mpesaPayment.transactionDate': transactionDateObj,
              'mpesaPayment.phoneNumber': phoneForStorage,
              'mpesaPayment.amountPaid': amountPaid,
              'mpesaPayment.resultCode': resultCode,
              'mpesaPayment.resultDescription': resultDesc,
              'mpesaPayment.paymentCompletedAt': new Date(),
              'pendingMpesaPayment.status': 'completed',
              ...(promptedCustomerPhone ? { 'customer.phone': promptedCustomerPhone } : {}),
              amountPaid: newAmountPaid,
              mpesaReceiptNumber: mpesaReceiptNumber,
              transactionDate: transactionDateObj,
              phoneNumber: phoneForStorage,
              ...(isFullyPaid ? {
                remainingBalance: 0,
                remainingAmount: 0,
                status: 'confirmed',
              } : {}),
            }
          };

          await Order.findByIdAndUpdate(order._id, updateData);

          if (isFullyPaid) {
            await sendPurchaseConfirmationIfNeeded(order._id);
          }
          await PaymentAuditLog.create({
            action: 'auto_confirm_payment',
            transactionId: mpesaReceiptNumber,
            orderId: order.orderNumber,
            adminUserId: 'SYSTEM',
            adminUserName: 'SYSTEM',
            customerName: order.customer?.name || 'Auto-confirmed',
            amount: amountPaid,
            phoneNumber: actualPhoneNumber,
            notes: `STK Push payment confirmed. Requested: ${requestedPhoneNumber}, Paid: ${actualPhoneNumber}`,
            previousStatus: 'pending',
            newStatus: isFullyPaid ? 'paid' : 'partial',
            metadata: {
              expectedAmount: requestedAmount,
              actualAmount: amountPaid,
              paymentType: paymentType,
              source: 'stkpush'
            }
          });

          console.log(`✅ AUTO-CONFIRMED: STK Push payment for order ${order.orderNumber}: Receipt ${mpesaReceiptNumber} (KES ${amountPaid})`);
          console.log(`📱 Phone Tracking: Requested ${requestedPhoneNumber} → Paid ${actualPhoneNumber}`);
          console.log(`💰 Balance Updated: ${currentRemainingBalance} → ${newRemainingBalance} (${isFullyPaid ? 'FULLY PAID' : 'PARTIAL'})`);
          
        } catch (transactionError) {
          console.error('Error processing exact amount match:', transactionError);
          
          // Fallback: Create as unmatched if processing fails
          mpesaTransaction = new MpesaTransaction({
            transactionId: mpesaReceiptNumber,
            mpesaReceiptNumber: mpesaReceiptNumber,
            transactionDate: transactionDateObj || new Date(),
            phoneNumber: phoneForStorage,
            amountPaid: amountPaid,
            transactionType: 'STK_PUSH',
            billRefNumber: order.paybillAccount || order.orderNumber,
            customerName: order.customer?.name || 'STK Push Customer',
            paymentCompletedAt: new Date(),
            confirmationStatus: 'pending',
            pendingOrderId: null,
            isConnectedToOrder: false,
            notes: `PROCESSING ERROR: STK Push exact match failed to process for order ${order.orderNumber}. Requires manual connection. Error: ${transactionError}`
          });

          await mpesaTransaction.save();

          if (mpesaReceiptNumber) {
            await Order.findByIdAndUpdate(order._id, { $set: receiptFields });
          }
        }
      } else {
        // AMOUNT MISMATCH: Create unmatched transaction for manual review
        try {
          mpesaTransaction = new MpesaTransaction({
            transactionId: mpesaReceiptNumber,
            mpesaReceiptNumber: mpesaReceiptNumber,
            transactionDate: transactionDateObj || new Date(),
            phoneNumber: phoneForStorage,
            amountPaid: amountPaid,
            transactionType: 'STK_PUSH',
            billRefNumber: order.paybillAccount || order.orderNumber,
            customerName: order.customer?.name || 'STK Push Customer',
            paymentCompletedAt: new Date(),
            // Unmatched transaction - no automatic connection
            confirmationStatus: 'pending',
            pendingOrderId: null,
            isConnectedToOrder: false,
            notes: `STK Push AMOUNT MISMATCH for order ${order.orderNumber}. Requested: ${requestedPhoneNumber}, Paid: ${actualPhoneNumber}. Expected: KES ${requestedAmount}, Received: KES ${amountPaid}, Order Total: KES ${orderTotal}, Remaining: KES ${currentRemainingBalance}. Requires manual connection.`
          });

          await mpesaTransaction.save();

          // Keep payment status, but always store the receipt so staff can see it
          await Order.findByIdAndUpdate(order._id, {
            $set: {
              resultCode: resultCode,
              resultDescription: resultDesc,
              mpesaReceiptNumber: mpesaReceiptNumber || order.mpesaReceiptNumber,
              'mpesaPayment.mpesaReceiptNumber': mpesaReceiptNumber || order.mpesaPayment?.mpesaReceiptNumber,
              'mpesaPayment.amountPaid': amountPaid,
              'mpesaPayment.resultCode': resultCode,
              'mpesaPayment.resultDescription': resultDesc,
              'mpesaPayment.paymentCompletedAt': new Date(),
              'pendingMpesaPayment.status': 'failed',
              ...(promptedCustomerPhone ? { 'customer.phone': promptedCustomerPhone } : {}),
            }
          });

          console.log(`🔴 STK Push AMOUNT MISMATCH for order ${order.orderNumber}: Expected KES ${requestedAmount}, Received KES ${amountPaid} - Receipt: ${mpesaReceiptNumber}`);
          console.log(`📱 Phone Tracking: Requested ${requestedPhoneNumber} → Paid ${actualPhoneNumber}`);
          console.log(`🔗 Transaction created as unmatched. Requires manual admin connection.`);
        } catch (transactionError) {
          console.error('Error storing unmatched STK Push transaction:', transactionError);
        }
      }

      // Ensure transaction was created (fallback for any edge cases)
      if (!mpesaTransaction) {
        console.log(`📝 Creating fallback M-Pesa transaction for STK payment: ${mpesaReceiptNumber}`);
        mpesaTransaction = new MpesaTransaction({
          transactionId: mpesaReceiptNumber,
          mpesaReceiptNumber: mpesaReceiptNumber,
          transactionDate: transactionDateObj || new Date(),
          phoneNumber: phoneForStorage,
          amountPaid: amountPaid,
          transactionType: 'STK_PUSH',
          billRefNumber: order.paybillAccount || order.orderNumber,
          customerName: order.customer?.name || 'STK Push Customer',
          paymentCompletedAt: new Date(),
          confirmationStatus: 'pending',
          pendingOrderId: null,
          isConnectedToOrder: false,
                      notes: `STK Push payment for order ${order.orderNumber}. Requested: ${requestedPhoneNumber}, Paid: ${actualPhoneNumber}. Amount: KES ${amountPaid}. Requires manual review.`
        });
        await mpesaTransaction.save();
      }

    } else {
      // Payment failed or cancelled
      await Order.findByIdAndUpdate(order._id, {
        $set: {
          paymentStatus: 'failed',
          paymentMethod: 'mpesa_stk',
          resultCode: resultCode,
          resultDescription: resultDesc,
          paymentCompletedAt: new Date(),
          'mpesaPayment.resultCode': resultCode,
          'mpesaPayment.resultDescription': resultDesc,
          'mpesaPayment.paymentCompletedAt': new Date(),
          'pendingMpesaPayment.status': 'failed'
        }
      });

      console.log(`❌ Payment failed for order ${order.orderNumber}: ${resultDesc}`);
    }

    // Always return success to M-Pesa to acknowledge receipt
    return NextResponse.json({ 
      success: true, 
      message: 'Callback processed successfully' 
    });

  } catch (error) {
    console.error('M-Pesa callback error:', error);
    
    // Still return success to M-Pesa to avoid retries
    return NextResponse.json({ 
      success: true, 
      message: 'Callback received but processing failed' 
    });
  }
}

// Handle GET requests (for testing/verification)
export async function GET(request: NextRequest) {
  return NextResponse.json({ 
    message: 'M-Pesa callback endpoint is active',
    timestamp: new Date().toISOString()
  });
} 