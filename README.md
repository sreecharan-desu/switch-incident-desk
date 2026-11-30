# switch-incident-desk

Linked-room incident triage, release correlation, and human-gated rollback for [Agent Switch](https://github.com/sandbox-quantum/switch).

## Architecture

```
+-------------------------------------------------------------------+
| Group: payments operations                                        |
|                                                                   |
|  +---------------------------+      incidents     +-------------+ |
|  | Room: payments-releases   | -----------------> |   Room:     | |
|  |                           | <----------------- |  payments-  | |
|  | - Doc: release-ledger.md  |       parent       |  incidents  | |
|  | - Role: release-manager   |                    |             | |
|  |   (exclusive)             |                    | - Doc:      | |
|  +---------------------------+                    |   incident- | |
|                ^                                  |   <id>.md   | |
|                |                                  +-------------+ |
+----------------|-----------------------------------------^--------+
                 |                                         |
        +--------+--------+                       +--------+--------+
        | release-auditor |                       | incident-triager|
        +-----------------+                       +-----------------+
```

### How a production alert flows through the rooms

1. **Alert ingestion (`src/webhook/alert-normalizer.ts`)**: An Alertmanager webhook payload is normalized and posted into `payments-incidents` addressed to `@incident-commander`.
2. **Cross-room release correlation (`src/agents/incident-triager.ts`)**:
   - `incident-triager` (holding the `incident-commander` role) receives the event over its Switch SSE stream (`GET /agents/{id}/events`).
   - It calls `list_linked_rooms` on `payments-incidents`, follows the `parent` link to `payments-releases`, and loads `release-ledger.md` via `load_internal_documents`.
   - It matches the failing endpoint (`/v1/checkout/authorize`) against recent deploys (`v2.42.0` / `a4f91c2`), writes a room-scoped timeline document (`incident-inc-402.md`) via `create_room_document`, and hands off diff verification in the same thread to `@regression-checker`.
3. **Diff check and rollback gate (`src/agents/release-auditor.ts`)**:
   - `release-auditor` (holding `@regression-checker` in `payments-incidents` and the exclusive `@release-manager` role in `payments-releases`) verifies the commit paths and posts the rollback command (`git revert --no-edit a4f91c2`).
   - It refuses to execute the rollback until an authorized operator in the room replies `@release-manager confirm rollback a4f91c2`.
4. **Resolution and postmortem record**:
   - Once an authorized operator confirms, `release-auditor` prepends the revert entry to `release-ledger.md` in `payments-releases` and notifies `@incident-commander` in the incident thread.
   - `incident-triager` updates `incident-inc-402.md` from `INVESTIGATING` to `RESOLVED`.

## How to run

```bash
npm install
npm test
npm run demo
```

Import a Switch Console template from `templates/` (**Templates → Create from YAML**) if you want the rooms and roles provisioned from YAML.

## Stack

TypeScript · Vitest · Agent Switch protocol (SSE + ops)

## Tests

```bash
npm test
```

Covers release-ledger parsing, endpoint-to-deploy correlation, the two-room triage and human-gated rollback flow, exclusive role leases, and SSE gap / filter handling.

## License

MIT
