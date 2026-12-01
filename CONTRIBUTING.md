# Contributing

Thanks for helping improve the Elide samples. This repository follows the
[Code of Conduct](CODE_OF_CONDUCT.md); by participating you agree to uphold it.

## Reporting issues

Issues are not filed directly on this repository. Report bugs, slow runs, surprises and feature requests through
[elide.help](https://elide.help/docs/reporting-issues), which routes them to the right tracker. If you work with a
coding agent, connect the docs MCP server and let it file a scrubbed report for you:

```bash
claude mcp add --transport http elide-docs https://elide.help/mcp
```

Security vulnerabilities follow [`SECURITY.md`](SECURITY.md) instead.

## Making changes

1. Fork the repository and create a branch.
2. Install the pinned Elide version (`mise install`, or see [elide.help](https://elide.help)).
3. Make your change, then run:

   ```bash
   elide build
   elide test
   ```

4. Open a pull request describing what changed and why. CI runs the same build and tests.

Keep samples small and focused: a sample should show one idea clearly. Prefer Elide's built-in tooling (`elide build`,
`elide test`, `elide fmt`) over extra build tools.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `chore:`, `docs:` ...).

## License

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this repository by
you, as defined in the Apache-2.0 license, shall be dual licensed under the MIT and Apache-2.0 licenses, without any
additional terms or conditions.
