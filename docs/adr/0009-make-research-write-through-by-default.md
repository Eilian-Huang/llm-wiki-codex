# Make Research Write Through by Default

We decided that `/wiki research` writes into the selected named vault by default. A research run should search, gather multi-agent findings, review credibility, write raw sources, compile wiki pages, update indexes, append logs, and refresh the hot cache instead of returning only a chat summary.

## Consequences

- The wiki remains the durable product; chat is only the control surface.
- `--dry-run` and `--plan` are the explicit non-writing or preview paths.
- Research workflows need reliable verification after writes, including source count, linked compiled pages, index freshness, and log/hot cache updates.
