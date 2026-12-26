# Which variants appear together in selected orders?

Use the [dashboard order list action](../dashboard-actions-app/APP_ACTIONS_GUIDE.md#order-list-action) to spot items a picker often needs together. Each order contributes one vote per pair, even if it has repeated lines or multiple units. The report shows up to five pairs present in at least two orders. It describes the selection, including any cancelled or refunded orders you supply.

## Check the calculation

Run from this directory on Node 24.24+ on the 24.x line or 26.15.1+ on the 26.x line. The example uses synthetic orders. It needs no ikas account or API calls.

```sh
node --test pairs.test.mts
```

For a small selection, call `frequentPairs(basketsFor(idList, orderResponses))` directly. Keep your existing queue if you have one.

## Finish after the caller exits

If the report needs to survive an interrupted request, try the same function with a local SQLite worker. Use a private directory on one machine with persistent disk. The following command downloads the pinned CLI with npm 11 and creates `first-job/` once. Review the generated files before continuing.

```sh
npx --workspaces=false --ignore-scripts --yes @primitivesystemsdev/first-worker@0.35.0 --init --from './pairs.mts#frequentPairs'
```

Save the sample request, then close the terminal.

```sh
node demo.mts save
```

Return to the same directory and run `node demo.mts read`. This checks the original input and job definition even if you missed the save reply. If it prints `pending` and no worker is running, finish the request.

```sh
node first-job/worker.mjs work-next --id pairs-demo && node demo.mts read
```

If the result is already available, just read it. One order has two cup lines. Only one order contains coffee. Expect this saved result.

```json
[{"variants":["cup","tea"],"orders":2}]
```

On a conflict or an unknown outcome, stop and check the original directory, ID and input. Never submit another request to check the first.

## Adapt the order list action

Keep the [existing authorization and order lookups](../dashboard-actions-app/src/app/api/ikas/actions/order-list/route.ts). After checking access to every selected order, use `basketsFor(idList, orderResponses)` immediately after `Promise.all(orderPromises)`. The later `successfulOrders` summary drops the line items. Each response must contain exactly one order matching the requested ID. If any lookup fails or returns a partial result, a variant ID is missing or a quantity is nonpositive, return an action error without saving a partial report.

Only the distinct variant IDs in each order go to the worker. This moves the pair calculation off the request path. Fetching orders still takes time.

`basketsFor` limits each report to 500 orders, 256 distinct variants and 256 KiB of UTF-8 JSON. If it is too large, ask for a smaller selection. Combining the top five from separate batches can miss a frequent pair.

Keep the queue private. The demo ID is for one synthetic selection. In an app, persist the original bytes and a unique internal ID for each approved action, tied to its authorized merchant and caller. Recheck access on every read. Acknowledge a successful save as queued and show the result separately. The local worker provides no user or tenant isolation.
