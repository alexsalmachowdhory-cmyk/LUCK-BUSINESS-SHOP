import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import * as crypto from 'crypto';
import { z } from 'zod';

admin.initializeApp({
  databaseURL: 'https://luck-business-shop-default-rtdb.firebaseio.com',
  storageBucket: 'luck-business-shop.firebasestorage.app',
});

const ADMIN_UID = 'oDePkDBIg5SpVeR4NeHixjEQkLP2';
const whatsappTokenSecret = defineSecret('WHATSAPP_CLOUD_API_TOKEN');
const whatsappPhoneIdSecret = defineSecret('WHATSAPP_PHONE_NUMBER_ID');

const OrderInputSchema = z.object({
  customerName: z.string().min(2).max(100),
  phone: z.string().min(10).max(16),
  district: z.string().min(2).max(60),
  upazila: z.string().min(2).max(80),
  fullAddress: z.string().min(5).max(300),
  instructions: z.string().max(300).optional().default(''),
  paymentMethodId: z.string().min(1).max(60),
  transactionId: z.string().max(80).optional().default(''),
  couponCode: z.string().max(40).optional().default(''),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1).max(50) })).min(1),
});

async function requireFirebaseAdmin(authHeader?: string): Promise<string> {
  if (!authHeader?.startsWith('Bearer ')) {
    throw new Error('Unauthorized');
  }
  const token = authHeader.slice(7);
  const decoded = await admin.auth().verifyIdToken(token);
  if (decoded.uid !== ADMIN_UID) {
    throw new Error('Forbidden: Admin UID mismatch');
  }
  return decoded.email || decoded.uid;
}

export const api = onRequest(
  {
    region: 'asia-southeast1',
    cors: true,
    secrets: [whatsappTokenSecret, whatsappPhoneIdSecret],
  },
  async (req, res) => {
    const db = admin.database();
    const path = req.path;

    // 1. Create Order with RTDB Transaction for Atomic Stock Updates
    if (req.method === 'POST' && path === '/api/orders') {
      const parsed = OrderInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid checkout data.' });
        return;
      }
      const input = parsed.data;
      const settingsSnap = await db.ref('settings/public').get();
      const settings = settingsSnap.val() || {
        deliveryPolicy: { outsideDhakaFee: 160, insideDhakaFee: 160, codFee: 30 },
        whatsappNumber: '8801871112798',
      };

      const orderItems: Array<Record<string, unknown>> = [];
      let subtotal = 0;
      let hasPhysical = false;

      for (const item of input.items) {
        const prodRef = db.ref(`products/${item.productId}`);
        const txResult = await prodRef.transaction((current) => {
          if (!current || current.status === 'draft') return;
          if (current.stock < item.quantity) return;
          current.stock -= item.quantity;
          if (current.stock === 0) current.status = 'sold_out';
          current.updatedAt = Date.now();
          return current;
        });

        if (!txResult.committed || !txResult.snapshot.exists()) {
          res.status(400).json({ error: `Insufficient stock for item ${item.productId}` });
          return;
        }

        const prod = txResult.snapshot.val();
        const unitPrice =
          prod.discountPrice && prod.discountPrice > 0 && prod.discountPrice < prod.price
            ? prod.discountPrice
            : prod.price;
        const lineTotal = unitPrice * item.quantity;
        subtotal += lineTotal;
        if (prod.productType === 'physical') hasPhysical = true;

        orderItems.push({
          productId: prod.id,
          name: prod.name,
          productType: prod.productType,
          quantity: item.quantity,
          unitPrice,
          lineTotal,
        });
      }

      const policy = settings.deliveryPolicy || { outsideDhakaFee: 160, insideDhakaFee: 160, codFee: 30 };
      const isDhaka = input.district.trim().toLowerCase() === 'dhaka';
      const deliveryFee = hasPhysical ? (isDhaka ? policy.insideDhakaFee : policy.outsideDhakaFee) : 0;
      const codFee = hasPhysical ? policy.codFee : 0;
      const totalCost = subtotal + deliveryFee + codFee;
      const advancePaymentRequired = hasPhysical ? deliveryFee + codFee : subtotal;
      const remainingCodAmount = Math.max(0, totalCost - advancePaymentRequired);

      const orderId = `LBS-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const now = Date.now();

      const orderRecord = {
        orderId,
        customerName: input.customerName.trim(),
        phone: input.phone.trim(),
        district: input.district.trim(),
        upazila: input.upazila.trim(),
        fullAddress: input.fullAddress.trim(),
        instructions: input.instructions.trim(),
        paymentMethodId: input.paymentMethodId,
        items: orderItems,
        subtotal,
        deliveryFee,
        codFee,
        advancePaymentRequired,
        remainingCodAmount,
        totalCost,
        status: 'Pending',
        paymentStatus: input.transactionId ? 'Payment Submitted' : 'Advance Unpaid',
        transactionId: input.transactionId || null,
        createdAt: now,
        updatedAt: now,
      };

      await db.ref(`orders/${orderId}`).set(orderRecord);
      res.status(201).json(orderRecord);
      return;
    }

    // 2. Verify Admin Payment Status
    if (req.method === 'POST' && path.startsWith('/api/admin/transactions/')) {
      try {
        const actor = await requireFirebaseAdmin(req.headers.authorization);
        const trxId = path.split('/')[4];
        const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Verified';
        const trxSnap = await db.ref(`transactions/${trxId}`).get();
        if (!trxSnap.exists()) {
          res.status(404).json({ error: 'Transaction not found' });
          return;
        }
        const trx = trxSnap.val();
        await db.ref(`transactions/${trxId}`).update({
          status: decision,
          verifiedBy: actor,
          verifiedAt: Date.now(),
        });
        await db.ref(`orders/${trx.orderId}`).update({
          paymentStatus: decision === 'Verified' ? 'Advance Verified' : 'Advance Unpaid',
          status: decision === 'Verified' ? 'Confirmed' : 'Pending',
          updatedAt: Date.now(),
        });
        res.json({ ok: true, decision });
      } catch {
        res.status(401).json({ error: 'Unauthorized' });
      }
      return;
    }

    res.status(404).json({ error: 'Endpoint not found' });
  }
);
