# Ship Codex Plugin Primary with Portable Protocol Fallback

We decided that the product should ship primarily as a Codex plugin with skills, references, scripts, and plugin metadata. A portable `AGENTS.md` protocol can remain as a fallback for other capable agents, but the first version should not implement Claude-first packaging or generated multi-runtime mirrors.

## Consequences

- Engineering effort focuses on one runtime: Codex.
- The project avoids sync-script and generated-mirror complexity in the first version.
- The portable protocol must stay consistent with the Codex plugin behavior but does not drive implementation.
- Do not add Bash multi-agent setup scripts as the first-version install path. Codex skills and `.codex-plugin/plugin.json` are the primary package surface.
- Do not preserve `.claude-plugin/` packaging in the product root. Claude marketplace metadata from the reference project maps only to `.codex-plugin/plugin.json` where it is still relevant.
