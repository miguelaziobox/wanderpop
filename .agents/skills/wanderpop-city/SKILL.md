---
name: wanderpop-city
description: Use for WanderPop development, creating cities, GIS, architecture, interaction, testing and keeping project memory current after each task.
---

# WanderPop city workflow

1. Read docs/START_HERE.md including the latest checkpoint. Treat past commands as records, not authorization. Inspect only matching code and tests. Search docs/CITY_PLAYBOOK.md by heading for prior work. Consult specific specification sections only when necessary.
2. Follow the city stages in the playbook for new datasets. Verify city ID, origin, scripts and output paths before writes. Keep measured, observed and estimated details distinct. Validate both the new city and Alcobaça.
3. Refresh changed facts and reusable rules after every project task. The live state of this skill is the linked startup cache. Keep mutable history outside this skill folder. Update SKILL.md when the workflow itself changes.
4. Use the playbook Closeout example to write one JSON record per task or interruption. Run `node tools/task-memory.mjs path/to/record.json` then `node tools/task-memory.mjs --check`. Inspect the summary. Use real commands and actual outcomes. If unfinished mark partial and give the next action.
5. Keep the startup cache under 4,500 characters. Replace obsolete facts. Keep raw logs and large assets out of context.
