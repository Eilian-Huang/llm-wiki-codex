# Optional Obsidian Integrations

This product is Codex-only and filesystem-first. The baseline workflows write vault files directly and do not require live Obsidian automation.

Optional Obsidian integrations may be useful for a user's personal workflow, but they are outside the product runtime:

- Local REST API plugins can expose live vault operations, but `/wiki` helpers must not depend on them.
- MCP servers can inspect an open Obsidian vault, but setup is user-managed and not part of `wiki init`.
- Obsidian CLI or GUI automation can open a vault, but Codex helpers should not require it for correctness.

When documenting optional integrations:

- Label them optional.
- Keep setup instructions separate from required install steps.
- Do not install community plugins or mutate global Obsidian settings.
- Keep generated files vault-local.
