import { GetMerchantLicenceQueryData } from '@/lib/ikas-client/generated/graphql';
import { getIkas } from '@/helpers/api-helpers';
import { getUserFromRequest } from '@/lib/auth-helpers';
import { findActiveSubscription } from '@/lib/subscription';
import { AuthTokenManager } from '@/models/auth-token/manager';
import { MerchantAppSubscription } from '@/types/subscription';
import { NextRequest, NextResponse } from 'next/server';

export type GetMerchantLicenceApiResponse = {
  licence: GetMerchantLicenceQueryData;
  activeSubscription: MerchantAppSubscription | null;
};

/**
 * Handles GET requests to fetch the merchant licence including appSubscriptions.
 * - Validates JWT token via getUserFromRequest()
 * - Calls getMerchantLicence query
 * - Returns the licence and the subscription that currently grants access, if any
 */
export async function GET(request: NextRequest) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const authToken = await AuthTokenManager.get(user.authorizedAppId);
    if (!authToken) {
      return NextResponse.json(
        { error: { statusCode: 404, message: 'Auth token not found' } },
        { status: 404 }
      );
    }

    const ikasClient = getIkas(authToken);

    const licenceResponse = await ikasClient.queries.getMerchantLicence();

    if (licenceResponse.isSuccess && licenceResponse.data?.getMerchantLicence) {
      const licence = licenceResponse.data.getMerchantLicence;
      return NextResponse.json({
        data: { licence, activeSubscription: findActiveSubscription(licence.appSubscriptions) },
      });
    }

    return NextResponse.json(
      { error: { statusCode: 500, message: 'Failed to fetch merchant licence' } },
      { status: 500 }
    );
  } catch (error) {
    console.error('Error fetching merchant licence:', error);
    return NextResponse.json(
      { error: { statusCode: 500, message: 'Failed to fetch merchant licence' } },
      { status: 500 }
    );
  }
}
