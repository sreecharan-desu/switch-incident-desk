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

### Alert flow (short)

1. Alertmanager webhook lands in `payments-incidents`.
2. `incident-triager` follows the linked `payments-releases` room, matches the failing endpoint to a recent deploy, and writes an incident timeline doc.
3. `release-auditor` verifies the diff and posts a rollback command, but does not run it until an operator confirms in-room.
4. On confirm, the release ledger is updated and the incident is marked resolved.

Full walkthrough with sample payloads: [docs/ALERT_FLOW.md](docs/ALERT_FLOW.md).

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
