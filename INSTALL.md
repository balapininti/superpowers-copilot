# Install

## Prerequisites

- GitHub Copilot CLI, installed and signed in (`copilot --version`).
- Node.js 18 or newer.
- Microsoft Edge (used headless for web search and page reads).
- Git. On Windows, Git for Windows also provides the `bash` that the session
  hook and the helper scripts need.

## macOS / Linux / WSL

```bash
git clone https://github.com/balapininti/superpowers-copilot.git \
  ~/.copilot/installed-plugins/_direct/superpowers
cd ~/.copilot/installed-plugins/_direct/superpowers/skills/using-superpowers/scripts/web
npm install
```

## Windows (PowerShell)

```powershell
$dest = "$HOME\.copilot\installed-plugins\_direct\superpowers"
git clone https://github.com/balapininti/superpowers-copilot.git $dest
cd "$dest\skills\using-superpowers\scripts\web"
npm install
```

`npm install` fetches `playwright-core` only. It does not download a browser.

Restart Copilot CLI afterwards so it picks up the plugin.

### Without git on the target machine

Copy the folder instead, then run the same `npm install`:

```bash
mkdir -p ~/.copilot/installed-plugins/_direct
cp -R /path/to/superpowers-copilot/. ~/.copilot/installed-plugins/_direct/superpowers/
```

```powershell
Copy-Item -Path "C:\path\to\superpowers-copilot\*" -Destination "$HOME\.copilot\installed-plugins\_direct\superpowers" -Recurse -Force
```

## Verify

1. Web helper, from the `scripts/web` directory:

   ```bash
   node web.mjs search "github copilot cli" --max 3
   ```

   Expect JSON with three results. An error naming Microsoft Edge means Edge is
   not installed or cannot be launched.

2. In a new Copilot CLI session, ask:

   ```
   What are your superpowers?
   ```

   The agent should describe its skills, and should know that MCP is off and
   that web lookups go through the Edge helper.

3. Then, in a fresh session:

   ```
   Let's make a react todo list
   ```

   The agent should start the `brainstorming` skill and ask a question before
   writing any code.

If step 2 fails, the session hook is not being loaded. Check that
`hooks/hooks.json` exists in the installed folder and that `bash` is on the
machine. The skills still work when invoked by name
(`Use the superpowers:brainstorming skill ...`), and the rules in
`skills/using-superpowers/references/copilot-tools.md` can be pasted into your
Copilot instructions as a fallback.

## Update

```bash
cd ~/.copilot/installed-plugins/_direct/superpowers
git pull
```

Then restart Copilot CLI.

## Uninstall

```bash
rm -rf ~/.copilot/installed-plugins/_direct/superpowers
```

```powershell
Remove-Item -Recurse -Force "$HOME\.copilot\installed-plugins\_direct\superpowers"
```

## Visual companion on Windows

The brainstorming skill's optional browser companion is started by bash
scripts. From PowerShell, Copilot calls Git Bash's `bash.exe` to run them, so
Git for Windows must be installed. Brainstorming works without the companion.
