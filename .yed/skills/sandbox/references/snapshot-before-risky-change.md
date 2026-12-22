# Save a restore point before a risky change

Use before any change that could break the Computer or lose work, such as installing software or changing system settings.

1. `computerSnapshotCreate` before the change, and name it for what it protects.
2. Make the change, then test that the desktop and the work still function.
3. If something breaks, `computerSnapshotRestore` to the snapshot, then check it again.
4. Use `computerSnapshotList` to see the restore points that exist. Remove none unless the owner asks.

Pitfall: a snapshot protects only what it captured. Tell the owner what it does and does not cover.
