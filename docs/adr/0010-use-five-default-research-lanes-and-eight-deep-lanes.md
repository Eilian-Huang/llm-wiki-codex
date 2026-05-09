# Use Five Default Research Lanes and Eight Deep Lanes

We decided that multi-agent research should run five default lanes: academic, technical, applied, trends, and contrarian. The `--deep` flag adds historical, adjacent, and data lanes for a total of eight. The first version will not implement `--retardmax`.

## Consequences

- Research has predictable default cost and coverage.
- Deep research has a clear, bounded expansion path.
- If an aggressive mode is added later, it should use cleaner language such as `--aggressive` or `--max-agents`, not `--retardmax`.
