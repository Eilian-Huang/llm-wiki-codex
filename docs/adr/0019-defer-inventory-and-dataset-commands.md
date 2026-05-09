# Defer Inventory and Dataset Commands

We decided not to implement inventory or dataset commands in the first version. Research reports can capture durable follow-ups such as open questions, source candidates, gaps, and next actions, but these should not become a first-version inventory or dataset subsystem.

## Consequences

- The first version stays focused on vault setup, research, query, ingest, canvas, and lint.
- Future inventory or dataset work can be introduced deliberately once the core research/vault loop is stable.
- Reports should include enough follow-up structure that later migration to inventory remains possible.
