# WanderPop — instructions for Claude

1. Read AGENTS.md, the wanderpop-city skill and docs/START_HERE.md first. Use the playbook closeout after each project task.
2. **ALWAYS update `docs/PROJECT_CACHE.md` — no exceptions, every turn that changes anything** (code, data, config, MCP/tools, docs, decisions, user requests). Do it before finishing the turn, even for small changes. After every task, update, creation or fix, update the docs:** edit the relevant sections of `docs/PROJECT_CACHE.md` (settings, data numbers, architecture, open items) and append a dated line to its History; extend `docs/PROJECT_COMPLETE_SPECIFICATION.md` (header status, tables, §10 change history). Keep numbers (tests, buildings, etc.) in sync with reality.
3. Never use Google Maps/Earth imagery or 3D views as a data source (terms of service); use OSM, Overture, DGT LiDAR/orthophotos.
4. Do not commit unless asked (not a git repo currently).
