# Use Fixture Structural Tests for First-version Verification

We decided that first-version tests should focus on deterministic fixture-based structural behavior. Tests should cover init, lint, index generation, registry resolution, and canvas JSON/link validity using golden and broken vault fixtures.

## Consequences

- Tests do not need to mock web research agents or assert live research content quality.
- Research workflows are verified through deterministic postconditions such as valid sources, provenance links, indexes, hot cache, and lint results.
- Fixture coverage should include both a golden vault and intentionally broken vaults.
