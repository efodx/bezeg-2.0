# Phone workspace state (task 09)

Handler: phone prototypes side session, started 2026-11-29 by board workspace handler 16. Send updates to "Board workspace handler 17"; its task 10 slice F (phone CSS) waits for step 3.

## Where things are

- Spec `docs/specs/phone-graph-workspace.md`: accepted 2026-11-29. The owner chose B, the bottom sheet, and said "You decide the rest"; O2 to O5 are recorded in "Owner decisions".
- Task `docs/tasks/ux-picks-app-wide/09-phone-presenter.md`: step 3 is cut into slices 3a to 3g.
- Worktree `.claude/worktrees/phone-workspace`, branch `phone-workspace` from origin/master. node_modules is a junction: unlink it with PowerShell before removing the worktree.
- Prototype reference: worktree `.claude/worktrees/phone-proto`, local branch `phone-proto`, never pushed. Prototype B is in `src/workspace/phone-proto/b/`, the harness in `shared/` and the switch in `src/graphs/base/GraphHost.tsx`. Report in `docs/reviews/phone-proto/REPORT.md` there.
- Prototype preview: Vite dev server from `phone-proto` on tailnet port 4490 (`tailscale serve --http=4490 off` to remove). Keep it until step 3 has its own preview.

## Next

- Slice 3a is running (brief `briefs/3a.md`). The phone presenter is gated by `?phone=1` until 3d makes it the default and removes `PlaybackSlot` and `useGraphAdjacentPlayback`.
- Real-phone use of the prototype logged `UntaggedWriteError` ("view" changed outside any write source; `viewAdapter.ts:29` via `setBoundingBox`). Step 3 must tag view writes caused by board resize, refit and pan; the 3a worker was told. Prototype log: `phone-proto/.command-logs/dev-4490.log`. The 4490 server was restarted with `npm --prefix <phone-proto> run start -- --port 4490 --strictPort --host 127.0.0.1`.
- Task 10 slice F (dead phone CSS) belongs to this stream at 3g; handler 17 handed it over on 2026-11-29. Handler 17 does not touch GraphHost, the playback slot or `src/workspace/phone/`.

## For the owner

Nothing pending.
