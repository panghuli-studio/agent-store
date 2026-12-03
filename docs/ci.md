# Continuous integration

Pull-request updates cancel obsolete validation runs. Runs on integration branches
and release operations finish normally. Existing test commands and required check
names are preserved. Public repository jobs use standard GitHub-hosted runners;
private jobs keep their organization runner configuration.

The required `e2e` check validates zero-model CLI recognition and lifecycle
acceptance through `accept.yml`. Classification errors, failed acceptance,
cancellation and unexpected skips fail the gate. Isolated acceptance is blocking;
its failures are not converted to successful CI results. This replaces automatic
paid model calls on every code PR, without claiming model behavior was tested.

Real Claude Code/Codex model acceptance remains available only through an explicit
`e2e.yml` dispatch with `run_real_models=true`, after deterministic acceptance
passes. The job is serialized, bounded to 20 minutes and still uses the existing
provider configuration. Provider billing is separate from GitHub runner costs.
