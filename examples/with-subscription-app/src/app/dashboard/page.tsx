'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { TokenHelpers } from '@/helpers/token-helpers';
import { ApiRequests } from '@/lib/api-requests';
import { MerchantAppSubscription } from '@/types/subscription';
import { AppBridgeHelper } from '@ikas/app-helpers';
import HomePage from '../../components/home-page';
import Loading from '@/components/Loading';
import { Page } from '@/components/ikas/page';
import { EmptyState } from '@/components/ikas/empty-state';

export default function DashboardPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [storeName, setStoreName] = useState('');
  const [activeSubscription, setActiveSubscription] =
    useState<MerchantAppSubscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  /**
   * Fetches and sets the store name using the provided token.
   */
  const fetchStoreName = useCallback(async (currentToken: string) => {
    try {
      const res = await ApiRequests.ikas.getMerchant(currentToken);
      if (res.status === 200 && res.data?.data?.merchantInfo?.storeName) {
        setStoreName(res.data.data.merchantInfo.storeName);
      }
    } catch (error) {
      console.error('Error fetching store name:', error);
    }
  }, []);

  // Close loader on mount
  useEffect(() => {
    AppBridgeHelper.closeLoader();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      const fetchedToken = await TokenHelpers.getTokenForIframeApp();
      if (cancelled) return;
      setToken(fetchedToken || null);

      if (fetchedToken) {
        const res = await ApiRequests.ikas.getMerchantLicence(fetchedToken);
        if (cancelled) return;

        const subscription = res.data?.data?.activeSubscription;
        if (!subscription) {
          // Keep the loading state until the navigation completes
          router.push('/subscription');
          return;
        }
        setActiveSubscription(subscription);
        await fetchStoreName(fetchedToken);
      }
      if (!cancelled) setIsLoading(false);
    };

    initialize().catch((error) => {
      console.error('Error initializing dashboard:', error);
      if (cancelled) return;
      // Do not grant access when the subscription could not be verified
      setHasError(true);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [fetchStoreName, router, attempt]);

  const retry = useCallback(() => {
    setHasError(false);
    setIsLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  if (isLoading) {
    return <Loading />;
  }

  if (hasError) {
    return (
      <Page>
        <EmptyState
          size="page"
          status="danger"
          title="Abonelik bilgisi alınamadı"
          description="Bağlantınızı kontrol edip tekrar deneyin."
          onRetry={retry}
        />
      </Page>
    );
  }

  return <HomePage token={token} storeName={storeName} activeSubscription={activeSubscription} />;
}
