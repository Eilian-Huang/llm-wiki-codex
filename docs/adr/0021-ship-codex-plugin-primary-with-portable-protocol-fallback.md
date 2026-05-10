# Ship Codex Plugin Primary with Portable Protocol Fallback

We decided that the product should ship as a Codex plugin with skills, references, scripts, and plugin metadata. A portable `AGENTS.md` protocol can remain as a fallback for other capable agents, but the product will not implement Claude-first packaging, generated multi-runtime mirrors, or editor-specific compatibility bundles.

This is a product boundary, not just a first-version deferral. Future versions should stay Codex-only unless this ADR is explicitly superseded.

## Consequences

- Engineering effort focuses on one runtime: Codex.
- The project avoids sync-script and generated-mirror complexity across versions.
- The portable protocol must stay consistent with the Codex plugin behavior but does not drive implementation.
- Do not add Bash multi-agent setup scripts as an install path. Codex skills and `.codex-plugin/plugin.json` are the primary package surface.
- Do not preserve `.claude-plugin/` packaging in the product root. Claude marketplace metadata from the reference project maps only to `.codex-plugin/plugin.json` where it is still relevant.
- Do not add `.windsurf/`, `CLAUDE.md`, `GEMINI.md`, generated prompt mirrors, or cross-runtime packaging generators as V2 work.
