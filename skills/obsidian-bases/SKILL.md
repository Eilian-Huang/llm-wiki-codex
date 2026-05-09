---
name: obsidian-bases
description: >
  Quick reference for creating and editing Obsidian Bases .base files: filters,
  formulas, properties, and views for vault dashboards.
---

# Obsidian Bases

Use this helper for `.base` files such as `wiki/meta/dashboard.base`. Bases is
the native Obsidian database layer. Keep `/wiki` as the command surface; this
skill is only about `.base` syntax.

## File shape

`.base` files are YAML. The common root keys are:

- `filters`
- `formulas`
- `properties`
- `views`

Example:

```yaml
filters:
  and:
    - file.inFolder("wiki")
    - file.ext == "md"

formulas:
  age_days: (now() - file.mtime).days

properties:
  formula.age_days:
    displayName: Days Since Edit

views:
  - type: table
    name: Recent Activity
    order:
      - file.name
      - type
      - updated
      - formula.age_days
```

## Filters

Common patterns:

- Folder filter: `file.inFolder("wiki/sources")`
- Tag filter: `file.hasTag("research")`
- Equality: `status == "seed"`
- Nested groups:

```yaml
filters:
  and:
    - file.inFolder("wiki/questions")
    - or:
        - status == "seed"
        - status == "developing"
```

## Views

Supported view types commonly used here:

- `table`
- `list`
- `cards`

Per-view keys usually include:

- `type`
- `name`
- `filters`
- `order`
- `groupBy`
- `limit`

Embed a base in Markdown with `![[dashboard.base]]`.

## Guardrails

- Do not use Dataview syntax such as `from:` or `where:` in `.base` files.
- Do not put view ordering at the root; keep `order` inside each view.
- Do not reference `formula.name` until that formula exists under `formulas:`.
- Prefer narrow folder filters so dashboards stay readable and fast.
