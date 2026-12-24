# Disposable CI isolation test

No secrets or self-hosted runners. Never publish. The public prerelease source comes from glitchwerks/vscode-claude-workspaces at dbde80323f9877568a0495a3cb988c59886e2ae4 under MIT.

Run `node --test test.mjs` on main. Only the maintainer can dispatch the publisher on main. Supply a full SHA from codex/work-317 whose sole parent is the current prerelease/0.15.x target. Only package.json may differ, including untrusted npm scripts. The publisher uses workload federation and SANDBOX_CLIENT_ID. It inspects Git objects and never installs dependencies. Hold mode requires a target update and should fail before opening a draft.

Only the isolated PR runners should run candidate code. Close the publisher drafts unmerged. Keep Publish blocked and disable Actions after the experiment.

## One-shot automatic delivery for #317

Run `node --test test.mjs relay.test.mjs publisher.test.mjs` from a trusted checkout of main with Node 22 or newer. With the prerelease history fetched, run `node fixture.mjs` locally to reproduce the pinned objects in `delivery.mjs`. The builder only writes local Git objects.

The maintainer seeds `codex/work-317` at the pinned prerelease commit plus the exact notification workflow from main. The current pins cover the scheduled Cloud test via Gitolite Smart HTTPS. The previous gateway-only commit is rejected. Only the fixed manifest commit can pass. A push starts `.github/workflows/delivery.yml`, which requests no permissions and executes no repository code. The seed alone must never publish.

The completed notification starts `.github/workflows/relay.yml` on protected main. Its read-only job validates the triggering run, seed, unchanged refs and approved manifest. Only after success can a separate job request an App token. Restrict temporary federation to this repository, relay path, main, exact control SHA, maintainer actor ID and `workflow_run`. Keep manual dispatch outside that policy.

The publisher applies just the pinned manifest blob to the original prerelease tree. It checks the resulting tree ID and reserves one immutable review ref per worker commit. A duplicate, moved ref or unexpected rule result stops publication. Inspect any partial result manually. The notification workflow must never enter the review diff.

Keep the deploy key isolated on the gateway and revoke it immediately after replication. Close the draft without merging. Revoke temporary App access and federation, disable Actions and restore the work ref by exact lease. Leave protected review refs untouched.
