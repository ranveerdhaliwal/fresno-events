# Schedule verification

## Local checks

Use the pinned pnpm version with a frozen lockfile. Run from this worktree with no production credentials.

~~~sh
pnpm install --frozen-lockfile
pnpm --filter @fresno-events/shared build
pnpm typecheck
pnpm lint
pnpm test
node --test scripts/*.test.mjs
pnpm build
~~~

If present, also run `node --test workers/ingest/scripts/*.test.mjs`. Main includes ESLint and workspace checks. On older branches verify the lint command before claiming ESLint ran. Never invoke promotion, collection or deployment for this check.

## Schedule contracts

- Use the app's public API client, cancellation signal and date-specific cache keys. Sample schedules are for missing local API configuration only. Reject failed requests and unusable section buckets before they enter the cache.
- Group occurrences by Pacific local date and start time. Keep live rows in their original period. Day windows include the start and exclude the next midnight. Check 23 and 25 hour days, leap dates, January rollover and a browser in another time zone.
- Today, the next seven days and weekend previews may overlap at the API. Render each occurrence once in the combined preview. The weekend filter independently covers Friday through Sunday. Exercise day and category filters, reset and a zero-match combination.
- An unknown day total stays out of the header and metadata. Show an explicit retry on a failed load, retain previously loaded rows on refresh failure and show zero only on a successful empty result. A failed date-strip query needs its own retry. Check featured picks and the main schedule independently.
- Use stable component and control test IDs together with accessible labels. Test desktop and compact viewports with isolated responses, including 503 followed by recovery. Verify visible content, equal content insets, no horizontal overflow, console errors and unexpected writes. On the coverage branch check venue search, tile/list switching and development-only drafts in a disposable browser profile.

Validate IDs, venue names and timestamps on each event-list page, including preview requests. A malformed response must reject the entire query before filters run. On first load show Retry. On a failed refresh keep cached rows and offer Retry. Never display invalid data as a verified empty day.
