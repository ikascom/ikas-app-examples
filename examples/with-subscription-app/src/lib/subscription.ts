import { MerchantSubscriptionStatusEnum } from '@/lib/ikas-client/generated/graphql';
import { MerchantAppSubscription } from '@/types/subscription';

/**
 * Returns the subscription that grants access to the app, if any.
 * `WILL_BE_REMOVED` (cancelled) subscriptions keep access until they become `REMOVED`.
 * `getMerchantLicence` only returns subscriptions that belong to this app.
 */
export function findActiveSubscription(subscriptions: MerchantAppSubscription[] | null | undefined): MerchantAppSubscription | null {
  return subscriptions?.find((s) => s.status !== MerchantSubscriptionStatusEnum.REMOVED && !s.deleted) ?? null;
}
