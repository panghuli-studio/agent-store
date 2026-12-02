# Global Skills and MCP management for Claude Code and Codex

Agent Store manages user-level skills and MCP servers independently for Claude Code and Codex. The private-library and per-tool deployment model is approved in [#111](https://github.com/panghuli-studio/agent-store/issues/111); [#50](https://github.com/panghuli-studio/agent-store/issues/50) holds the original investigation and implementation discussion. This document states the current contract, not the retired shared-directory layout.

## Storage and ownership

- **Home.** Agent Store's own files live in `~/.agent-store/` (`AS_HOME` overrides it), not in `~/.agents/`, which is a convention directory other tools read (Codex reads `~/.agents/skills`). `registry.json`, `mcps/<slug>/`, `providers/<slug>/`, `relay-token`, `relay-state/`, `relay.pid`, `relay-configs.json`, `usage.db`, `budget.json`, `entitlement.json`, `exports/` and `backups/` are there.
- **Skill library.** `~/.agent-store/skills/<slug>/` holds the whole skill directory and the `.agent-store.json` marker (source repo, commit, path, content hash, runtime names). No tool reads it.
- **Deployments.** Each tool gets its own deployment, recorded in the registry entry (`deployments.<tool>`: path, mode, source hash): a symlink at `$CLAUDE_CONFIG_DIR/skills/<name>` and `$CODEX_HOME/skills/<name>`, a copy where symlinks fail (`AS_SKILL_DEPLOY_MODE=copy` forces it). `<name>` is the frontmatter `name` when it is a safe directory name, so both tools call the skill the same; skills moved from the old home keep their slug. Codex gets its own root, not `~/.agents/skills`, so enabling a skill for Codex does not leak to other tools. Enable and disable work per tool.
- **Ownership.** Before a deployment is written or removed, the target is classified without following links (absent, link to our library copy, foreign link, real directory, real file) and checked against the caller's authorization, ported from skills-manager's `TargetState` × `ReplacePolicy` (`apps/client-core/src/skills/deploy.ts`): without a record only provably ours is replaced; a record vouches only for an object of its recorded mode; `--force` replaces anything. A refusal is `SkillDeployRefusedError` with `reason`, `state` and `tool`.
- **Catalog.** The client reads `/api/resources` (#101). MCP launches are built on the client from the registry's packages (npm → `npx -y`, PyPI → `uvx`, OCI → `docker run -i --rm -e …`, else the runtime hint) or remotes (streamable-http before SSE); inputs the user fills become `configSchema` properties. Codex cannot run SSE servers or HTTP headers other than a bearer token; those are refused with `CodexMcpUnsupportedError` (`reason: sse | headers`) and reported as the `unsupported` blocker. Skills are fetched file by file at the catalog's pinned commit.
- **Imports.** The user's own skills and user-level MCP entries can be taken over with `aas import` (and the desktop first-run guide): a skill moves into the library and is deployed back where it was, an MCP entry stays in the config with an ownership record added, and an import can be undone (`docs/import-existing.md`, #193).
- **Migration.** The first `aas` command (and so the first desktop action) after the upgrade moves Agent Store's files from `~/.agents` to `~/.agent-store` (`apps/client-core/src/home-migrate.ts`): it copies them into a staging directory, backs up the tool configs it will rewrite, renames the staging directory into place, gives every marked skill per-tool deployments (Claude where it was enabled, Codex for all, since Codex read every installed skill), rewrites MCP entries whose command points into the old item directory, then removes the originals. Directories without our marker stay where they are. `aas migrate` still converts the pre-marker layout and adds deployments to skills that have none.

## Skill source and identity

`apps/client-core/src/skills/store.ts` installs complete directories from catalog files, hosted skill sources, or a repository source pinned to its resolved commit. Repository archives are limited to the selected directory; unsafe paths and escaping links are rejected. A single-file skill without a directory source still installs as `SKILL.md`.

The frontmatter is preserved. Claude uses a deployment directory name; Codex uses the frontmatter `name`. A safe frontmatter name determines the deployment directory, with the catalog slug as fallback. The marker records `runtimeNames`; the catalog slug always names the private library. The probe therefore has library slug `as-probe-skill` and deployment name `as-probe-codeword`.

Codex-visible name collisions are checked in both its dedicated skills root and the native shared `~/.agents/skills` root. Updating locally modified content requires explicit force. See `skills/store.ts`, `skills/deploy.ts` and `adapters/skill.ts` for the ownership checks.

## Skill lifecycle

The library is outside every tool's read path. Claude Code and Codex each use a recorded deployment under their own skills directory; the directory name resolves to the same runtime name in both tools. The marker records the per-tool runtime names, and the registry records deployment path, mode and content hash.

| Operation | Effect | State |
| --- | --- | --- |
| `install <slug>` | Stage the complete library directory, register it, then deploy to every compatible tool | Only successful deployments are enabled |
| `install <slug> --target <tool>` | Install the library and deploy only to the selected compatible tool | The other tool stays disabled and does not recognize it |
| `enable <slug> --for <tool>` | Create the selected tool's managed symlink, or recorded copy where links are unavailable | The other tool is unchanged |
| `disable <slug> --for <tool>` | Remove only that tool's matching deployment; keep the library and the other deployment | The selected tool no longer recognizes it |
| `uninstall <slug>` | Remove matching deployments, the unchanged owned library directory, then the registry entry | Neither tool recognizes it |
| `sync` | Reconcile enabled deployments under their ownership records | Foreign or modified targets are refused |

A skill's catalog slug names its library directory; its safe frontmatter name determines the deployment directory. For example, the probe library is `as-probe-skill`, while both tool deployments are named `as-probe-codeword`. Nothing is deployed to the native shared `~/.agents/skills` root.

A partial install tries every compatible tool and reports the first refusal after the attempts. The registry records only successful deployments. A user's pre-existing directory remains untouched; a refused Claude deployment does not prevent a valid Codex deployment. Missing registry flags mean disabled. Explicit force and recorded copy modes retain the ownership rules in the storage contract.

Acceptance re-reads both actual tools from fresh processes after every operation. It checks complete multi-file contents, both deployment links, independent disable/re-enable, one-tool installs, truthful partial-failure state, preserved user directories, and complete uninstall cleanup. A required failure or skipped check never counts as a pass.

## MCP CLI policy

MCP ownership is checked before invoking either tool. Writes prefer `claude mcp add-json/remove --scope user` and `codex mcp add/remove`. When a binary is missing or cannot be run safely, the file-edit path aborts on parse errors, writes atomically and backs up to `$AS_HOME/backups/<timestamp>/` (default `~/.agent-store/backups/`).

`AS_CLAUDE_BIN` and `AS_CODEX_BIN` override executable discovery. The desktop login-shell path setup is in `apps/cli-gui/src-tauri/src/login_path.rs`; Windows npm shims are resolved by `config/cli-runner.ts` without executing batch arguments through a shell.

Claude user MCP entries are in `${CLAUDE_CONFIG_DIR}/.claude.json` when overridden, otherwise `~/.claude.json`. Codex uses `${CODEX_HOME:-~/.codex}/config.toml`; `CODEX_CONFIG_DIR` remains a compatibility alias. Codex receives supported stdio or bearer-token HTTP fields, never SSE or unsupported custom headers.

## MCP ownership and conflicts

Each tool is independent: `enable <slug> <tool>` adds that tool's entry and `disable` removes it. Ownership is recorded per tool in `~/.agent-store/mcps/<slug>/targets.json`:

```json
{ "claude": { "name": "<slug>", "written": { ...exact entry we wrote... }, "previous": null },
  "codex":  { "name": "<slug>", "written": { ... }, "previous": null } }
```

- **Preflight before every write.** Read the current user-scope entry for the name from the file, read-only: `.claude.json` `mcpServers.<name>` and the `config.toml` table `mcp_servers.<name>`. `written` is the entry as read back right after our own write, so later comparisons see what the CLI actually stored. Then:
  - absent → add it and record `written`;
  - equal to our `written` → no-op;
  - different and not ours → **fail with a conflict** and write nothing. `--replace` is the explicit adopt flow: save the existing entry to `previous`, then write ours. Restoring `previous` must be lossless, so `--replace` only proceeds after the restorability check below.
- **Comparison rule (both tools).** Every "equal" in this section (preflight, disable, setConfig, post-restore) compares the **canonical form** of an entry: the parsed value with these keys removed when they are empty: `args: []`, `env: {}`, and (Claude only) `headers: {}`. Nothing else is normalized: key order is ignored as in any JSON/TOML parse, but types, values and every other key, unknown keys included, must match exactly. The rule exists because both CLIs write these empties differently from how a user may have written them, with no change in behavior:
  - codex-cli 0.163.0 drops `args = []` and `env = {}` on restore, and `codex mcp get --json` reports `args: []` for both the explicit and the absent form (`env` is `{}` vs `null`; both mean no extra variables);
  - Claude 2.1.80 `add-json` turns `{"command":"node"}` into `{"command":"node","args":[]}`.
  An empty value with any other key (for example `enabled_tools = []` or `headers = {}` in Codex) is not normalized: it is an unsupported key and is rejected below.
- **`--replace` restorability, checked before any write.** The same three steps apply to each tool, run with the installed CLI version:
  1. **Snapshot.** `previous` is the raw value read from the file, not from a CLI wrapper that fills in defaults: for Claude the JSON value of `.claude.json` `mcpServers.<name>`; for Codex the TOML table `mcp_servers.<name>` (sub-tables such as `.env` included) parsed read-only from `config.toml`. It is stored as JSON in `targets.json` together with the CLI version.
  2. **Restore command.** Build the exact command that would put `previous` back. Claude: `claude mcp add-json --scope user <name> '<previous as JSON>'`. Codex: `codex mcp add <name> -- <command> <args...>` with one `--env K=V` per entry, or `--url <url>` plus `--bearer-token-env-var` when set. For Codex the command can only carry `command`, `args` (array of strings), `env` (string map), `url` and `bearer_token_env_var` (and not both `command` and `url`); any other key (`http_headers`, `env_http_headers`, `startup_timeout_sec`, `tool_timeout_sec`, `enabled` even when `true`, `cwd`, `env_vars`, `enabled_tools`/`disabled_tools`, OAuth settings, unknown keys) means the entry is **not restorable** and step 3 is skipped.
  3. **Trial round-trip.** Run the restore command in a scratch root (fresh temp `HOME`, `CLAUDE_CONFIG_DIR` or `CODEX_HOME`, same timeout as the acceptance timeout), read the entry back from the scratch file, and compare its canonical form with that of `previous`. The scratch root is deleted afterwards. This catches what a static key list would miss, such as `add-json` silently dropping unknown keys (`timeout`, `unknown`; review case and the tool recognition probes-6), and it follows the CLI's real behavior if a later version changes it.
  If step 2 or 3 fails, `--replace` **fails before writing**: it names the keys that cannot be restored (the canonical diff), the real config file stays byte-identical, and the user can resolve it by hand (rename or remove their entry) and run enable again. Otherwise the takeover proceeds.
- **Restore** (on disable/uninstall/`--force`) runs the same restore command against the real config, reads the entry back, and requires it to equal `previous` under the comparison rule. If it doesn't, Agent Store exits non-zero, keeps `previous` in `targets.json`, and prints the saved value so nothing is lost.
- Agent Store does **not** edit `.claude.json` or `config.toml` itself to restore an entry while the binary is present. The file-edit path in the CLI policy stays limited to a binary that is missing or can't be run safely; in that case `--replace` is refused, because the trial needs the CLI. This keeps one write mechanism per tool and avoids a second writer that would have to preserve comments.
- **Disable/uninstall.** Read the entry again:
  - equal to `written` → remove it and, if `previous` is set, restore it;
  - edited externally (differs) or already gone → do not remove anything, exit non-zero with "changed outside Agent Store", and leave `enabledFor` unchanged. `--force` removes it anyway and still restores `previous`.
- **setConfig resync**: replace the entry only when it still equals `written`; otherwise fail the same way.
- **Shadowing**: a same-name Claude local/project-scope entry, or a Codex profile override, shadows the user entry. `as doctor` warns about it; Agent Store does not change those scopes.
- **Tests**:
  - Unit tests: user entry already exists → conflict and file byte-identical; `--replace` → previous restored on uninstall; external edit → uninstall refuses and keeps it; setConfig on a drifted entry → refused; the comparison rule (`args: []`/`env: {}`/Claude `headers: {}` equal their absence; `args: ["x"]`, `env: {K: ""}`, an empty unsupported key, a changed type, or any extra key are **not** equal); the restore command built from a snapshot; a trial whose read-back differs → rejection with the real file byte-identical; the post-restore check failing when the CLI output differs. The tests include the restorable/not-restorable matrix for every Codex key listed above.
  - Every `accept-global --isolated` case below seeds the config with an unrelated server next to the probe (Claude `mcpServers.other`; Codex `[mcp_servers.other]` plus a top-level key with a comment). "Restored" means: the probe entry equals the seed under the comparison rule, the unrelated server deep-equals its seed, and for Codex the comment outside `mcp_servers` is still in the file (comments inside `mcp_servers` are not checked, because the CLI drops them, the tool recognition probes-4). For Claude this is a comparison of the `mcpServers` subtree, not whole-file byte equality, because Claude rewrites its own runtime keys.
  - Claude:
    1. **Not restorable**: the review case, `mcpServers.<probe> = {"type":"http","url":"https://example.invalid/mcp","headers":{"X-Test":"preserve-me"},"unknown":"keep"}`. `enable --replace` exits non-zero and names `unknown`; `.claude.json` is byte-identical (sha256) before and after. A second seed, an http entry with `env` and an unknown key, is rejected the same way.
    2. **Restorable**: a stdio entry with an argument containing a space and an `env` value with a space; an http entry with `headers`; and `{"command":"node"}` with no `type` or `args` (accepted under the comparison rule although the CLI adds `args: []`). Each is restored after `enable --replace` then `disable`, and again with `uninstall` instead of `disable`.
    3. **Failing probe**: a restorable seed, then `enable --replace` with a probe whose server command exits immediately. Recognition reports FAIL, the `finally` cleanup still disables the probe and restores the seed, and the script exits 1, not 0.
  - Codex:
    1. **Not restorable**: the review case, `[mcp_servers.<probe>]` with `url`, `http_headers={"X-Test"="preserve-me"}`, `startup_timeout_sec=37`, `enabled=false`. `enable --replace` exits non-zero, lists those three keys, and `config.toml` is byte-identical (sha256) before and after.
    2. **Restorable**: a table with `command`, `args` (one with a space), and `env`; a `url` + `bearer_token_env_var` table; a command-only table; and the **explicit-empty** table `command="node"`, `args=[]`, `env={}`. Each is restored after `enable --replace` then `disable`, and again with `uninstall`. For the explicit-empty table the check also asserts that the raw restored table is `command="node"` only and that `codex mcp get --json` reports the same `command`/`args` as for the seed, so the accepted difference is exactly the documented one.
    3. **Failing probe**: as for Claude; the script exits 1.

## MCP arguments and configuration

**Arguments** (`config/mcp.ts`):

- When the manifest has `metadata.command` + `metadata.args[]`, use them as given.
- Otherwise tokenize `serverCommand` with POSIX shell-word rules: single and double quotes, backslash escapes, **no** expansion.
- Reject unbalanced quotes and shell operators (`|`, `&`, `;`, `>`, `<`, `$(`, backticks) with a clear error rather than guessing.
- The resulting `command`/`args` array is passed to `claude mcp add-json` as JSON and to `codex mcp add -- <cmd> <args...>` as separate argv elements, so no shell re-splitting happens.

**Config → environment/auth binding:**

- A `configSchema.properties.<key>` may declare `x-env: "<ENV_NAME>"` (default `<KEY>` upper-snake). Values from `as config` (`config.json`) are injected:
  - stdio → `env` (Claude `env`, Codex `--env K=V`);
  - http → `{key}` placeholders in `url` are substituted;
  - an `x-bearer: true` property → Claude `headers.Authorization: Bearer <v>`, and for Codex `bearer_token_env_var=<ENV_NAME>` (the value stays in the user's environment; `as config` prints the variable to export).
- **Required but missing values**: install succeeds with the item recorded but disabled, and reports `aas config` followed by the enable command. An explicit `enable` fails before writing either tool configuration. Acceptance checks that refusal for both tools, then supplies the required value and verifies both actual tool views.
- Unsupported (rejected with a clear error): http headers for Codex other than bearer, sse for Codex, and values containing newlines.
- **Secret handling**: values are written into the tool config in plaintext (the current behavior for env too). `.claude.json` stays 0600, and `config.toml` is set to 0600 when we create it. 
- **Verification**: a fixture MCP `as-probe-mcp-env` started as `node "<dir with space>/probe-env.mjs" --greeting "hello world"`, whose `probe` returns `$PROBE_TOKEN` + argv. `as config` sets `PROBE_TOKEN` (required). Checks:
  - before config, enable fails;
  - after config, both tools' recognition check lists `probe`;
  - `--use` checks that the returned text contains the token and `hello world` as one argument.

## Code layout

`apps/client-core/src/adapters/` holds one adapter per kind (`skill.ts`, `mcp.ts`, `provider.ts`; MCP and provider share `item-dir.ts`). An adapter owns the item's files and every write to a tool config: install, update with rollback, uninstall, enable/disable per tool, resync, readiness (`blocker`) and the installed manifest (interface in `adapters/types.ts`). `engine.ts` keeps what every kind shares: the registry entry (locked, atomic), compatibility, the install/enable policy, `config.json` and its rollback, and the error classes. A new kind is one adapter plus one line in `adapters/index.ts`. Every slug joined into a path goes through `assertSafeSlug` (`paths.ts`). The agent-package prototype (`agent-package-engine.ts`) is gone; `as migrate` retires what it left (`migrate-packages.ts`). `__tests__/round-trip.test.ts` checks that install → enable → disable → uninstall leaves every file byte-identical for each kind and tool.

Decided in #50: the code shared by both tools is `config/safe-file.ts`, `config/mcp-ownership.ts`, `config/mcp-compare.ts`, `config/mcp-targets.ts`, `config/mcp-errors.ts`, `config/cli-runner.ts` and `skills/store.ts`. The MCP file access, CLI contract and skill discovery stay per tool, because they differ in file format, CLI and discovery model; do not merge them into a shared helper.

## Acceptance

Run `bun scripts/accept-global.ts --isolated` in GitHub Actions. It uses temporary `HOME`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME` and private `AS_HOME`, plus fixture catalog/MCP servers. It never modifies the real global configuration or calls a paid model.

- Claude recognition reads the initialization event before a model call; Codex recognition uses `app-server` skill/server listings. Each operation reopens the actual tools in fresh processes.
- The skill checks cover complete directory contents, exact runtime identity and library path, no duplicate Codex discovery, independent disable/re-enable, target-only installation, truthful partial failure, foreign-directory protection and complete uninstall.
- MCP checks cover supported arguments and configuration, actual tool recognition, conflicts and lossless replacement, external edits, malformed configuration, unreachable stores and bounded child-process failure. Missing required configuration leaves installation recorded but disabled; explicit enable must fail without changing tool configuration.
- Every required check records `PASS`, `FAIL` or `SKIP`. Exit 0 requires all required checks to pass; any failure returns 1, and required skips return 2 (`INCOMPLETE`). Cleanup runs on failure as well as success.
- `--use` is manual and requires model credentials. U1/U3 require each model to return the skill reference token; U2/U4 require an actual MCP tool call with the expected environment/argument token. Missing credentials produce required skips, never accepted usage.

CI proves recognition and lifecycle. It does not prove paid model usage or acceptance against the user's real home.

### Run identity

The script prints the tool versions, `HOME`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, and `AS_HOME` it targets, and refuses `--real` when any of them points inside a temp or Paperclip agent-profile directory unless `--i-mean-this-home` is given.

### Real-environment acceptance and rollback

Close interactive Claude Code and Codex sessions first, because both rewrite their config files.

1. **Preflight**: `bun scripts/accept-global.ts --real --preflight`. It fails if any probe name already exists in:
   - the private `~/.agent-store/skills` library, `$CODEX_HOME/skills`, and the native shared `~/.agents/skills` read path
   - `${CLAUDE_CONFIG_DIR:-~/.claude}/skills`
   - `.claude.json` `mcpServers` / `codex mcp get --json`
   - `~/.agent-store/registry.json`
2. **Backup**: `bun scripts/accept-global.ts --real --backup --root ~/.agent-store/accept-backup/<ts>` (the root is explicit and printed; it must not exist yet). It stores:
   - `manifest.json`: whether each config file existed, its sha256, and the top-level entry lists of the private library and both deployment directories (name, type, symlink target, and a content hash for real directories, so restore can tell which ones changed);
   - copies of `.claude.json`'s `mcpServers` subtree, the whole `config.toml`, and `registry.json`;
   - `skills.tar` of the private library and both deployment directories with symlinks preserved.
3. **Run**: `bun scripts/accept-global.ts --real --use --root <same root>`. It installs the probes from the fixture API or the real store's test package, runs recognition, lifecycle and U1–U4, uninstalls, then runs the restore check (step 5).
4. **Real packages**: install one real registry package of each type (for example `context7` and one multi-file skill). Confirm by hand in a new interactive session of each tool (`/skills` and `/mcp` in both). Then uninstall them.
5. **Restore**: `bun scripts/accept-global.ts --real --restore --root <root>` (also run automatically by `finally`):
   - Remove top-level entries in the backed-up library and deployment directories that are **not** in the manifest. It removes only symlinks or marker directories; anything else is listed and the restore stops for a human decision.
   - Re-extract entries that are in the manifest but missing or whose hash changed, from `skills.tar`.
   - Write the saved `mcpServers` subtree back into `.claude.json` atomically (other keys untouched), and restore `config.toml` and `registry.json`. Any of the three files that did not exist before (per the manifest) is deleted instead, `.claude.json` included.
   - Re-list everything and diff against the manifest: skill entries by name, type, target and content hash; `config.toml` and `registry.json` by sha256; `.claude.json` by a deep-equal of `mcpServers` only, since Claude may have changed its own runtime keys. Exit 0 only if all of these match.
6. Restart both tools. If step 5 reports a difference, the backup root still has everything for a manual fix. The root is kept until the person responsible deletes it.

## Risks

- **Concurrent writes**: a running Claude Code also writes `.claude.json`. Going through `claude mcp` reduces conflicts and the fallback writes are atomic, but a concurrent overwrite can't be ruled out. Real acceptance closes interactive sessions first, and restore touches only the `mcpServers` subtree.
- **Unstable interfaces**: Codex `app-server` is marked experimental; the Claude init fields and the directory-vs-frontmatter naming are not contracts either. The script prints both versions on failure, and the naming behavior is re-checked in `--isolated`.
- **Per-tool isolation**: the private library must stay outside tool read paths. Dedicated deployment records control enable/disable independently; native shared-root name clashes remain conflicts.
- **Unpinned sources**: registry `ref` is a branch; we pin the resolved SHA in the marker, but a reinstall can pick up new upstream content. Updates require `--force` when local content changed.
- **Shared `~/.agents/skills`**: many skills there are maintained by hand or by other tools, so name and frontmatter-name clashes are possible. The marker, conflict and collision rules apply.
- **Codex drops comments inside `mcp_servers`**: any `codex mcp add/remove`, ours included, removes comments in `[mcp_servers.*]` tables. Values are kept and the real-acceptance restore puts back the whole `config.toml`; for normal use this is documented as a known CLI behavior, not worked around.
- **CLI write-back changes between versions**: what `add-json` and `codex mcp add` keep is observed behavior, not a contract. The `--replace` trial runs with the installed CLI each time and the post-restore check repeats it, so a change shows up as a refused takeover or a non-zero restore with `previous` kept, never as a silent loss. The comparison rule is the only normalization; widening it needs a plan change.
- **Secrets in plaintext config**: MCP env values end up in `.claude.json`/`config.toml` (0600). Bearer tokens for Codex stay in an environment variable instead.
- **Credentials for `--use`**: `auth.json` copies stay in the temp directory and are deleted in `finally`.
- **Agent machines**: Paperclip runs point `CLAUDE_CONFIG_DIR`/`CODEX_HOME` at agent profiles; The acceptance identity check refuses those for `--real`.

