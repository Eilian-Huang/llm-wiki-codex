# Use Save Offers for Query Write-back

We decided that `/wiki query` should answer in chat and proactively ask whether durable, high-value answers should be filed into `wiki/questions/`. Query should not silently write every answer back, and the first version should not add `--save` or `--no-save` flags.

## Considered Options

- Automatically save every query answer.
- Add explicit `--save` and `--no-save` flags.
- Answer first and ask whether good answers should be saved.

## Consequences

- The wiki compounds from valuable explorations without accumulating every transient lookup.
- The user remains the gatekeeper for what becomes durable wiki content.
- Query command language stays compact in the first version.
