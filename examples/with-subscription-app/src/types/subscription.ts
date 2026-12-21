import { GetMerchantLicenceQueryData } from '@/lib/ikas-client/generated/graphql';

export type MerchantAppSubscription = NonNullable<
  GetMerchantLicenceQueryData['appSubscriptions']
>[number];
