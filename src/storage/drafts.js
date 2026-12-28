import { db, assertActive, getPlatform } from './database.js';
import { version, matchesBase } from './contracts.js';
import { withDraftLock } from './protocol.js';

const text = (value) => typeof value === 'string' && value.trim().length > 0;

function check(row) {
  const base = version(row.base.resetId, row.base.revisions);
  if (
    !Object.hasOwn(base.revisions, row.area) ||
    ![row.id, row.owner, row.token, row.type].every(text) ||
    !Object.hasOwn(row, 'payload') ||
    !(row.operationId === null || text(row.operationId))
  )
    throw Error('Повреждён черновик');
  return row;
}

// The same test applies after a lost reply and after a cold start. A newer
// writer can hide an earlier commit. Never infer failure from a different ID.
async function outcome(lock, row) {
  if (row.base.resetId !== lock.resetId) return 'isolated';
  const decision = await lock.inspect(row.area, row);
  if (decision) return decision;
  return row.operationId ? 'retryable' : 'editing';
}

async function remove(row) {
  assertActive();
  await db.drafts.delete(row.id);
}

async function persist(row) {
  assertActive();
  await db.drafts.put(row);
}

function view(row, status, storage = 'durable') {
  return { status, storage, draft: structuredClone(row) };
}

async function reconcile(lock, row) {
  const status = await outcome(lock, row);
  if (status === 'committed') {
    await remove(row);
    return { status, operationId: row.operationId };
  }
  if (status === 'isolated') return { status, id: row.id };
  return view(row, status);
}

// Bind a form to its R01 factory (e.g. repo => createHabits(repo, handlers)).
// The factory supplies synchronous domain handlers and never owns a lock.
export function draftOwner(owner, area, createModule) {
  if (!text(owner) || !['app', 'finance', 'sport'].includes(area))
    throw TypeError('Неверный владелец');
  async function load(id) {
    const row = await db.drafts.get(id);
    return row && row.owner === owner && row.area === area
      ? check(row)
      : undefined;
  }
  function restore(id) {
    return withDraftLock(async (lock) => {
      const row = await load(id);
      return row ? reconcile(lock, row) : { status: 'missing' };
    });
  }
  // A new document does not have the previous session's form IDs.
  // Return only references. Opening each one rechecks the live base.
  function list() {
    return withDraftLock(async (lock) => {
      const rows = await db.drafts
        .filter(
          (row) =>
            row.owner === owner &&
            row.area === area &&
            row.base?.resetId === lock.resetId,
        )
        .toArray();
      const ids = [];
      for (const row of rows) {
        const result = await reconcile(lock, check(row));
        if (result.draft) ids.push(row.id);
      }
      return ids;
    });
  }
  function save({
    id = crypto.randomUUID(),
    token,
    previousToken,
    base,
    type,
    payload,
  }) {
    const row = check(
      structuredClone({
        id,
        owner,
        area,
        token: crypto.randomUUID(),
        base,
        type,
        payload,
        operationId: null,
      }),
    );
    // A memory-only edit must not authorize dispatch of an older durable payload.
    const expected = token ?? previousToken;
    const memory = (status = 'editing') =>
      view({ ...row, token: null, previousToken: expected }, status, 'memory');
    if (!getPlatform().locks?.request) return Promise.resolve(memory());
    return withDraftLock(async (lock) => {
      if (row.base.resetId !== lock.resetId) return { status: 'isolated', id };
      let previous;
      try {
        previous = await db.drafts.get(id);
      } catch {
        return memory();
      }
      if (
        previous?.token !== expected ||
        (previous &&
          (previous.owner !== owner ||
            previous.area !== area ||
            previous.operationId ||
            !matchesBase(previous.base, row.base) ||
            !matchesBase(row.base, previous.base)))
      )
        return memory('conflict');
      const status = await outcome(lock, row);
      try {
        await persist(row);
        return view(row, status);
      } catch {
        return memory(status);
      }
    });
  }
  function discard({ id, token }) {
    return withDraftLock(async () => {
      const row = await load(id);
      if (!row || row.token !== token) return { status: 'conflict' };
      await remove(row);
      return { status: 'discarded' };
    });
  }
  function submit({ id, token }) {
    return withDraftLock(async (lock) => {
      const row = await load(id);
      if (!row || row.token !== token) return { status: 'conflict' };
      const before = await reconcile(lock, row);
      if (!['editing', 'retryable'].includes(before.status)) return before;
      if (!row.operationId) {
        row.operationId = crypto.randomUUID();
        try {
          await persist(row);
        } catch {
          return view({ ...row, operationId: null }, 'failed', 'memory');
        }
      }
      const { operationId, base, type, payload } = row;
      let result;
      try {
        result = await createModule({ execute: lock.execute }).execute({
          operationId,
          base,
          type,
          payload,
        });
      } catch {
        result = { status: 'unknown' };
      }
      if (result.status === 'committed') {
        try {
          await remove(row);
        } catch {
          // A surviving receipt will be checked against the row on open.
          return { ...result, cleanupPending: true };
        }
        return result;
      }
      if (result.status === 'unknown') {
        try {
          return await reconcile(lock, row);
        } catch {
          return view(row, 'unknown');
        }
      }
      const editable = {
        ...row,
        operationId: null,
        token: crypto.randomUUID(),
      };
      try {
        await persist(editable);
        return { ...view(editable, result.status), code: result.code };
      } catch {
        return view(row, result.status, 'memory');
      }
    });
  }
  return { save, list, restore, discard, submit };
}
