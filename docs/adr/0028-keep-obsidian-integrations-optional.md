# Keep Obsidian Integrations Optional

We decided that Obsidian REST API plugins, MCP servers, CLI helpers, and GUI automation may be documented as user-managed workflow aids, but they are not part of the required product runtime.

The product remains Codex-only and filesystem-first. `wiki init` creates vault-local files only, and operation helpers must be correct without a live Obsidian process.

## Consequences

- Required install and init paths must not install Obsidian community plugins.
- Optional integration notes must stay separate from required setup instructions.
- Runtime correctness must be testable through tracked files and Node helpers.
- Global Obsidian settings remain out of scope.
- Optional integration references must not become a backdoor multi-runtime packaging surface.
