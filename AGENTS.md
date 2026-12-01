# Agent guide

This is an [Elide](https://elide.dev) sample. Elide's documentation lives at [elide.help](https://elide.help); read it
(or `https://elide.help/llms.txt`) before guessing at APIs, flags or `elide.pkl` fields.

## Commands

```bash
elide build                               # build the project
elide test                                # run tests (node:test for JS/TS, JUnit for JVM)
elide test --coverage --reporter=junit    # what CI runs
```

Reports land in `.dev/reports/tests/<language>/` (JUnit XML) and `.dev/reports/coverage/<language>/`. The Elide
version is pinned in `mise.toml`; CI reads it from there.

## Reporting issues

Do not open issues on this repository directly. When Elide fails, crashes, runs slow, does something surprising or
lacks a feature, report it through the docs MCP server at `https://elide.help/mcp` (`check_known_issue`, then
`preview_report`, then `submit_report` after the user approves the preview). See
[Report from your agent](https://elide.help/docs/agentic-reporting). Without MCP, run `elide agent bug` and follow
[Reporting issues](https://elide.help/docs/reporting-issues).

## CI conventions

Workflows in `.github/workflows` follow the Elide repositories' conventions:

- `on.pr.yml` and `on.push.yml` are entrypoints; jobs live in reusable `job.*.yml` workflows.
- Every job starts with `step-security/harden-runner`.
- Every action is pinned to a full commit SHA with a `# vX.Y.Z` comment.
- Checkouts use `persist-credentials: false`; permissions are least-privilege per job.
- Codecov uploads are off until the repository variable `CODECOV_ENABLED` is `true`.
