# STI Quad load test

Measured on December 2, 2026, from one test machine. The local run used the campus-enabled schema on PostgreSQL 17.4 on Apple silicon. Each stage started from the same seed with 500 confirmed student profiles, 5,000 posts, 20,000 reactions, 10,000 follows, 3,000 replies and 5,000 messages.

## Database workload

Each simulated client used its own student identity and waited for its current transaction to finish before starting another. The weighted mix was 40% For You, 30% Following, 10% profile timelines, 10% new posts and 10% direct messages. Each stage ran for 15 seconds with row-level security active. Read transactions returned the full application snapshot. Write transactions ended at commit. The test checked the number of posts and messages persisted against the transaction logs.

| Concurrent database sessions | Completed transactions | Transactions/sec | Median | 95th percentile | 99th percentile |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,080 | 72.0 | 12.3 ms | 20.7 ms | 35.3 ms |
| 8 | 4,674 | 311.1 | 25.8 ms | 48.8 ms | 66.0 ms |
| 32 | 4,198 | 278.6 | 120.5 ms | 233.6 ms | 292.0 ms |
| 64 | 3,799 | 251.1 | 264.7 ms | 502.0 ms | 574.9 ms |

All 13,751 transactions completed without errors. At 64 concurrent sessions, the For You read took 548 ms at the 95th percentile, versus 28 ms for a post insert and 34 ms for a message insert. The first feed response was 145,799 bytes of uncompressed JSON for 50 posts. The current RPC also returns the student directory and the viewer’s accessible message history, so payload size grows with both.

Run `python3 tests/load/benchmark.py` from a checkout with PostgreSQL 17 tools on PATH. It creates and removes an isolated local cluster. Supabase Auth, Storage and Realtime service boundaries are stubbed in that cluster. Local timings cover SQL execution, result transfer to pgbench and commit.

## Hosted Supabase

The hosted run used one disposable verified identity and the real timeline RPC over HTTPS. The project contained one profile and zero posts at measurement time. Each level ran eight waves separated by 350 ms.

| Simultaneous feed requests per wave | Successful requests | Median | 95th percentile |
| ---: | ---: | ---: | ---: |
| 1 | 8 | 283 ms | 662 ms |
| 8 | 64 | 271 ms | 424 ms |
| 16 | 128 | 296 ms | 524 ms |

All 200 timed requests returned the expected account and a valid timeline. Sixteen independent WebSocket connections also subscribed to the two private channels used by the app. All 16 received one test profile update. The 95th-percentile delay from issuing the write was 484 ms to receive the notification and 829 ms to finish an immediate authenticated feed refresh. Browser debouncing and rendering add time. The test account was removed afterward.

Vercel Hobby served one ordinary visit. Vercel reserves hosted load testing for Enterprise, so concurrent requests were sent directly to Supabase. These short runs establish a baseline. They do not establish the number of simultaneous students a populated Free project can sustain, large-photo transfer capacity, mass login capacity or long-duration behavior. [Vercel load-testing policy](https://vercel.com/kb/guide/what-s-vercel-s-policy-regarding-load-testing-deployments) · [Supabase production testing guidance](https://supabase.com/docs/guides/deployment/going-into-prod)
