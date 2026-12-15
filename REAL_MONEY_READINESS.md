# Real-money readiness

## Current status

The platform is a **simulation**. `REAL_MONEY_ENABLED=false` and live trading returns 403. The demo wallet is virtual, prices are simulated, and payments are not connected.

Even with the flag on, the current code would not safely process real money. Missing or incomplete for real-money operations:

- Cashier: deposit/withdrawal endpoints, provider integration, webhooks, idempotency, reconciliation, fees, limits, statements.
- KYC/AML: document capture/upload, verification provider integration, status gating, rejection reasons, expiry/refresh, admin review, audit.
- Admin: RBAC, user/trade/ledger review, balance adjustments with reason, freeze/close, payout approval, audit log viewer.
- Settlement durability: in-process sweeper and polling. Real money needs a durable queue (BullMQ/Redis), idempotent workers, multi-instance safety, retries, dead-letter handling and monitoring.
- Payments: crypto gateway account, addresses/HTLC or charge flow, confirmation thresholds, sweeps/custody, refunds, reconciliation, chargebacks/fraud rules.
- Compliance: licensing/legal sign-off (reported ready), KYC provider, terms/risk/AML documentation, age/geo checks, limits, cool-off/self-exclusion, reporting.
- Operations: backups/restore drills, monitoring/alerting, rate limiting/WAF, secret rotation, incident response, penetration test.

## Staged enablement plan

1. **Demo/staging deploy** (no real money): deploy web/API/Postgres with `REAL_MONEY_ENABLED=false`, SMTP configured, and run the smoke tests.
2. **Cashier sandbox**: implement a provider interface and sandbox deposit/withdrawal flows; test credits/debits, duplicates, webhooks, failures, reconciliation. No real funds.
3. **KYC sandbox**: connect a verification provider or build a manual review workflow; gate LIVE accounts/deposits on approved status.
4. **Admin**: roles, approval queues, audit log, balance adjustment controls.
5. **Durable settlement**: move settlement to BullMQ/Redis with idempotent jobs and monitoring; test crash/restart/duplicate delivery.
6. **Test money**: enable real-money mode only with test credentials and test accounts; verify deposits, trades, payouts, withdrawals, fees, limits, KYC blocks, refunds.
7. **Limited live**: small caps, monitored jurisdiction/segment, manual review, kill switch, daily reconciliation. Scale only after incident-free runs and legal/compliance sign-off.
8. **Full live**: automate review, monitoring, backups, disaster recovery, and audits.

## Crypto gateway requirements

When you connect the gateway, I will need (via the platform secret manager or dashboard, not chat):

- Provider name and account/test credentials; API keys restricted to the required scopes.
- Webhook signing secret and a public HTTPS webhook URL.
- Deposit/withdrawal permissions, settlement/sweeping ability, fee schedule, confirmation policy, minimum/maximum amounts.
- Whether the provider is custodial or non-custodial; address/asset handling and refund/chargeback behavior.
- KYC/verification requirements and compliance terms.

Until those are connected and tested, no real deposits or withdrawals can be enabled.

## Legal/compliance

You indicated licensing/legal sign-off is ready. Before enabling live funds, confirm the target jurisdiction(s), entity, license scope, KYC/AML provider, tax/reporting, and that the product's risk/terms disclosures match the license. This guide is engineering documentation, not legal advice.