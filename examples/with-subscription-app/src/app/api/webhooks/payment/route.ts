import { validateCodeSignature } from '@/helpers/signature-helpers';
import { WebhookScope, type IkasWebhook, type IWebhookStoreAppPaymentData } from '@ikas/admin-api-client';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Handles POST requests for payment webhook callbacks from ikas.
 * - Verifies the signature: HMAC-SHA256 of the `data` field with the app secret
 * - Parses the payment from the `data` field
 * - Logs payment status updates for debugging
 * - Returns 200 OK to acknowledge receipt
 *
 * Note: This endpoint is public (no JWT required) as it receives callbacks from ikas.
 * Use the webhook as a trigger only; `getMerchantLicence` is the source of truth for access.
 */
export async function POST(request: NextRequest) {
  try {
    const clientSecret = process.env.CLIENT_SECRET;
    if (!clientSecret) {
      console.error('[Webhook] CLIENT_SECRET not configured');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    let webhook: Partial<IkasWebhook> | null;
    try {
      webhook = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    if (typeof webhook?.data !== 'string' || typeof webhook.signature !== 'string') {
      return NextResponse.json({ error: 'Missing data or signature' }, { status: 400 });
    }

    if (!validateCodeSignature(webhook.data, webhook.signature, clientSecret)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // The same address also receives other scopes, such as store/app/deleted
    if (webhook.scope !== WebhookScope.APP_PAYMENT) {
      console.log('[Webhook] Ignored scope:', webhook.scope);
      return NextResponse.json({ success: true });
    }

    const { merchantAppPayment: payment } = JSON.parse(webhook.data) as IWebhookStoreAppPaymentData;
    if (!payment) {
      return NextResponse.json({ error: 'Invalid payment data' }, { status: 400 });
    }

    const details = {
      merchantId: webhook.merchantId,
      authorizedAppId: webhook.authorizedAppId,
      paymentId: payment.id,
      subscriptionKey: payment.storeAppListingSubscriptionKey,
    };

    // Handle different payment statuses
    switch (payment.status) {
      case 'PAID':
        console.log('[Webhook] Payment successful:', details);
        break;
      case 'PAYMENT_FAILED':
        console.log('[Webhook] Payment failed:', details);
        break;
      case 'WAITING_FOR_PAYMENT':
        console.log('[Webhook] Payment pending:', details);
        break;
      default:
        console.log('[Webhook] Unknown payment status:', payment.status, details);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Webhook] Error processing payment webhook:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
