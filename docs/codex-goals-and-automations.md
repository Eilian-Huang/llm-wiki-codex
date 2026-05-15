# Codex Goals And Optional Automations

This guide is optional. Goals and automations are product-adjacent Codex features for people who want repeatable maintenance prompts. They must not be created during install or init, and no helper in this repository creates them by default.

Use this document after the plugin is installed and a vault exists.

## Copy-Ready Goal Objectives

Paste one of these into Codex when you want a bounded goal run. Replace `<vault>` and `<wiki>` with your local values.

```text
Objective: Continue the Codex-native wiki implementation from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md. Preserve the /wiki command surface, run focused tests plus node tests/index.js and node --test tests, run git diff --check and the forbidden-surface scan, then report changed files and verification evidence.
```

```text
Objective: Audit <vault> against the current llm-wiki-codex contract in .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md. Run node scripts/wiki-operation.js --vault <vault> preflight, node scripts/wiki-dashboard.js --vault <vault> --json, node scripts/wiki-followups.js --vault <vault> --json, and node scripts/wiki-lint.js --vault <vault>. Report findings without mutating the vault.
```

```text
Objective: Prepare a research planning pass for <wiki> using .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md as the product boundary. Run /wiki research --wiki <wiki> --plan for the selected topic, preserve source-seeking follow-ups, and stop at the plan unless I explicitly approve write-through research.
```

## Optional Automation Recipes

These are prompts to ask Codex to create an automation only when you explicitly want one. They are not setup steps.

### Recurring Vault Lint Reminder

```text
Create an optional recurring reminder to run node scripts/wiki-lint.js --vault <vault> and summarize structural findings. Do not mutate the vault and do not run during install or init.
```

### Weekly Follow-Up Review

```text
Create an optional weekly follow-up review for <vault>. It should run node scripts/wiki-followups.js --vault <vault> --json, group open and blocked items, and suggest which items could become future /goal objectives. Do not write wiki/meta/followups.md unless I explicitly ask.
```

### Scheduled Research Planning Prompt

```text
Create an optional scheduled research planning prompt for <wiki>. It should ask me for a topic, then run /wiki research "<topic>" --wiki <wiki> --plan and stop at the plan for approval. Do not create write-through research runs by default.
```

## Guardrails

- Automations must be explicit user opt-in.
- Automations must not be created during plugin install, `wiki-setup.js`, or `wiki-init.js`.
- Keep automation prompts read-only by default unless the user explicitly asks for a write.
- Do not use automations to install community plugins, add multi-runtime packaging, or create hidden runtime hooks.
