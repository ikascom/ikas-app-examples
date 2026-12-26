import type { ListOrderQueryData } from '../dashboard-actions-app/src/lib/ikas-client/generated/graphql.ts';

type Order = Pick<ListOrderQueryData['data'][number], 'id' | 'orderLineItems'>;

// Only the fields read from each listOrder response in the dashboard action.
type OrderResponse = {
  isSuccess: boolean;
  partial?: boolean;
  data?: { listOrder?: { data: Order[] } } | null;
};

export function basketsFor(idList: string[], orderResponses: OrderResponse[]): string[][] {
  if (!idList.length || idList.length > 500 || new Set(idList).size !== idList.length) {
    throw new Error('Select 1 to 500 distinct orders.');
  }
  if (orderResponses.length !== idList.length) {
    throw new Error('Expected one result per order.');
  }

  // Promise.all preserves request order. Check each response against its requested ID.
  const byId = new Map(idList.map((id, i) => [id, orderResponses[i]]));
  const baskets = [...idList].sort().map((id) => {
    const response = byId.get(id);
    const rows = response?.isSuccess && !response.partial ? response.data?.listOrder?.data : undefined;
    if (!id?.trim() || rows?.length !== 1 || rows[0]?.id !== id) {
      throw new Error('Expected one matching order for each selected ID.');
    }
    const variants = rows[0].orderLineItems.map(({ quantity, variant }) => {
      if (!variant?.id?.trim() || !Number.isFinite(quantity) || quantity <= 0) {
        throw new Error('Check the variant IDs and quantities.');
      }
      return variant.id;
    });
    return [...new Set(variants)].sort();
  });

  // Bound the number of possible pairs before queueing.
  if (new Set(baskets.flat()).size > 256) throw new Error('Select fewer variants.');
  if (Buffer.byteLength(JSON.stringify(baskets)) > 256 * 1024) {
    throw new Error('Select fewer orders. Report input exceeds 256 KiB.');
  }
  return baskets;
}

// The worker receives one sorted set of variant IDs per order.
export function frequentPairs(baskets: string[][]) {
  const pairs = new Map<string, { variants: string[]; orders: number }>();
  for (const basket of baskets) {
    for (let i = 0; i < basket.length; i++) {
      for (let j = i + 1; j < basket.length; j++) {
        const variants = [basket[i], basket[j]];
        const key = JSON.stringify(variants);
        const pair = pairs.get(key);
        if (pair) pair.orders++;
        else pairs.set(key, { variants, orders: 1 });
      }
    }
  }

  return [...pairs.values()]
    .filter((pair) => pair.orders >= 2)
    .sort((a, b) => b.orders - a.orders)
    .slice(0, 5);
}
