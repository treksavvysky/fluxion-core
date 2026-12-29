# Recover a change log receipt

When a caller loses the reply to `create_change_log`, a second ordinary
call can append a second entry. A caller that needs to retry can give
the first call a stable `requestKey`. This is optional on HTTP and SSE.

1. Check that `tools/list` includes
   `create_change_log.inputSchema.properties.requestKey`. An older server
   may silently ignore an extra argument. On a mixed fleet, confirm that
   every writer supports the field before relying on retries.
2. Save one key for the event before sending. For an outcome recorded
   once per task, `dct-outcome-v1:<task-uuid>` is one possible convention.
   Use 1–128 ASCII letters, digits, dots, underscores, colons or hyphens,
   starting with a letter or digit. Keys are case sensitive.
3. If the reply is lost, retry with the same actor, same key, same fields
   and same scope. The server returns the original receipt even across
   processes. Handle its ID as an opaque string.
4. On a conflict, inspect the original event and reconcile the difference.
   Never change keys just to get past a conflict. A genuinely new event,
   including a correction, needs its own key.

The existing checks on the caller and the log type run on every request.
For per-agent calls the namespace belongs to the identity on the key.
Attribution suffixes on `implementedBy` still have to match the original
event. Legacy shared-key callers use a separate namespace under their
declared `implementedBy`. Changing from one identity or namespace to another
starts a new request.

Entries use the same stored fields as an ordinary append. Optional fields
that normalize to null are equivalent. The receipt stays valid while the
row exists. Concurrent inserts arbitrate on the existing primary key.
Neither retries nor conflicts update the row. Requests without a key
continue to append each time. A key supplied later cannot recover an
earlier unkeyed write.

See [the registry](../src/lib/mcp-tools.ts),
[the write path](../src/lib/change-log.ts) and
[the disposable database checks](../scripts/ci-e2e.sh). Run those checks
only in an isolated environment with a fresh local scratch database.
