# Superpowers for GitHub Copilot CLI

A port of the [Superpowers](https://github.com/obra/superpowers) skills library
(by Jesse Vincent, MIT) for GitHub Copilot CLI, tracking upstream **7.0.2**.

Two things differ from upstream:

- **No MCP.** The session bootstrap tells the agent never to use or ask for an
  MCP server.
- **Web access goes through headless Microsoft Edge.** Searches and page reads
  use a bundled Playwright script (`channel: "msedge"`, `headless: true`)
  instead of a built-in web tool.

Everything else under `skills/` is upstream content, unmodified apart from one
pointer line in `skills/using-superpowers/SKILL.md`.

See [INSTALL.md](INSTALL.md) to install, update and verify.

## Skills

`brainstorming`, `writing-plans`, `executing-plans`,
`subagent-driven-development`, `dispatching-parallel-agents`,
`test-driven-development`, `systematic-debugging`,
`verification-before-completion`, `requesting-code-review`,
`receiving-code-review`, `using-git-worktrees`,
`finishing-a-development-branch`, `writing-skills`,
`diagnosing-superpowers`, `using-superpowers`.

## What this port adds

| Path | Purpose |
|------|---------|
| `plugin.json` | Copilot CLI plugin manifest |
| `hooks/session-start` | Upstream hook, extended to inject the Copilot tool notes with the bootstrap |
| `skills/using-superpowers/references/copilot-tools.md` | The no-MCP and web-access rules |
| `skills/using-superpowers/scripts/web/web.mjs` | Web search and page reader (headless Edge) |

## Web helper

```bash
cd skills/using-superpowers/scripts/web
npm install                      # once; installs playwright-core only
node web.mjs search "your query" --max 8
node web.mjs fetch https://example.com/page --max-chars 20000
```

Both commands print JSON. The script uses the Edge already installed on the
machine, so no Playwright browser download is needed.

## Updating from upstream

1. Replace `skills/` with the new upstream `skills/` directory, and copy
   upstream `hooks/hooks.json` and `hooks/run-hook.cmd`.
2. Restore the port's own files from git: `copilot-tools.md`, `scripts/web/`,
   the "GitHub Copilot CLI" line under Platform Adaptation in
   `skills/using-superpowers/SKILL.md`, and the marked block in
   `hooks/session-start`.
3. Set `version` in `plugin.json` to the upstream version.

## License

MIT, same as upstream. See [LICENSE](LICENSE).
