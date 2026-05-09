# Make Research Plan Mode Explicit

We decided that ordinary `/wiki research` should execute directly and write through to the target vault without stopping for plan confirmation. Plan confirmation is only used when the user passes `--plan`.

## Consequences

- The default research path stays autonomous.
- Users who want lower side effects can use `--plan` or `--dry-run`.
- Implementation should not insert a hidden confirmation step between lane decomposition and execution for ordinary research.
