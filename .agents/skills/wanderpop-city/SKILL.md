---
name: wanderpop-city
description: Use for WanderPop development, creating cities, GIS, architecture, interaction, testing and keeping project memory current after each task.
---

# WanderPop city workflow

1. Read docs/START_HERE.md including the latest checkpoint, or print it with `node tools/project-context.mjs start`. Inspect the matching source and tests.
2. For a new city, run `node tools/project-context.mjs city` for stages, commands and acceptance checks. Verify city ID, origin and output paths before generation. Keep measured, observed and estimated details distinct. Validate the target city and Alcobaça.
3. Refresh changed facts and reusable rules after every project task. The live state of this skill is the linked startup cache. Keep mutable history outside this skill folder. Update SKILL.md when the workflow itself changes.
4. Use the playbook Closeout example to write one JSON record per task or interruption. Run `node tools/task-memory.mjs path/to/record.json` then `node tools/task-memory.mjs --check`. Inspect the summary. Use real commands and actual outcomes. If unfinished mark partial and give the next action.
5. Keep the startup cache under 4,500 characters. Replace obsolete facts. For a prior decision use `node tools/project-context.mjs find "<phrase or phase>"`, then open only the indicated sections. Use the full cache and specification as references. Keep raw logs and large assets out of context. Prior commands are records. Confirm applicable authorization in the current request.
