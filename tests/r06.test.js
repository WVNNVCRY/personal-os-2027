import 'fake-indexeddb/auto';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { db, gateStartup } from '../src/storage/database.js';
import { read, execute } from '../src/storage/protocol.js';
import { resetLocalData } from '../src/storage/reset.js';

import { prepare, form, facts, initial } from './fixtures/r06.js';
import { startup } from '../src/storage/startup.js';

let raw = null,
  fail;
let queue = Promise.resolve();
const locks = {
  request(name, options, run) {
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  },
};
const storage = {
  getItem: () => raw,
  setItem(_, value) {
    if (fail) throw new DOMException('Denied', fail);
    raw = value;
  },
};
const environment = { locks, storage };
afterEach(async () => {
  raw = null;
  fail = null;
  gateStartup(false);
  await db.delete();
});
async function reopen() {
  db.close();
  await startup({ initial, ...environment });
}
async function advance() {
  const { version: base } = await read('app');
  return execute('app', { operationId: 'later', base }, (data) => ({
    data: { ...data, theme: 'dark' },
  }));
}

for (const type of ['mark', 'payment', 'restart']) {
  test('A-06 lost reply after commit: ' + type, async () => {
    const input = await prepare(type, environment);
    const api = form(type, async (send) => {
      assert.ok((await db.drafts.toCollection().first()).operationId);
      assert.equal((await send()).status, 'committed');
      throw Error('reply lost');
    });
    const { draft } = await api.save(input);
    const result = await api.submit(draft);
    assert.equal(result.status, 'committed');
    assert.equal((await facts(type)).operationId, result.operationId);
    await reopen();
    assert.equal((await form(type).restore(draft.id)).status, 'missing');
    assert.equal((await facts(type)).count, 1);
  });
  test('A-06 interrupted before commit: ' + type, async () => {
    const input = await prepare(type, environment);
    const api = form(type, () => {
      throw Error('interrupted');
    });
    const { draft } = await api.save(input);
    const first = await api.submit(draft);
    assert.equal(first.status, 'retryable');
    await reopen();
    const next = form(type);
    const restored = await next.restore(draft.id);
    assert.deepEqual(restored, first);
    const replies = await Promise.all([
      next.submit(restored.draft),
      next.submit(restored.draft),
    ]);
    assert.equal(replies.filter((x) => x.status === 'committed').length, 1);
    assert.equal((await facts(type)).operationId, first.draft.operationId);
    assert.equal((await facts(type)).count, 1);
  });
}
test('A-06 newer writer hides ID, preserve input and prohibit replay', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark', async (send) => {
    const result = await send();
    assert.equal(result.status, 'committed');
    return { status: 'unknown' };
  });
  const { draft } = await api.save(input);
  const del = db.drafts.delete;
  db.drafts.delete = async () => {
    throw Error('cleanup');
  };
  try {
    assert.equal((await api.submit(draft)).status, 'unknown');
  } finally {
    db.drafts.delete = del;
  }
  await advance();
  await reopen();
  const next = form('mark');
  const recovered = await next.restore(draft.id);
  assert.equal(recovered.status, 'conflict');
  assert.deepEqual(recovered.draft.payload, input.payload);
  assert.equal((await next.submit(draft)).status, 'conflict');
  assert.equal((await facts('mark')).count, 1);
  assert.equal((await next.discard(draft)).status, 'discarded');
});
test('A-05 quota keeps memory input and prevents untracked dispatch', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark');
  const put = db.drafts.put;
  db.drafts.put = async () => {
    throw new DOMException('Full', 'QuotaExceededError');
  };
  try {
    const saved = await api.save(input);
    assert.equal(saved.storage, 'memory');
    assert.deepEqual(saved.draft.payload, input.payload);
    assert.equal(await db.drafts.count(), 0);
    db.drafts.put = put;
    const durable = await api.save(saved.draft);
    db.drafts.put = async () => {
      throw Error('full');
    };
    assert.equal((await api.submit(durable.draft)).storage, 'memory');
    assert.equal((await facts('mark')).count, 0);
  } finally {
    db.drafts.put = put;
  }
});
test('A-05 known failure retains editable input, correction uses another ID', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark');
  const { draft } = await api.save(input);
  fail = 'QuotaExceededError';
  const refused = await api.submit(draft);
  assert.equal(refused.status, 'failed');
  assert.deepEqual(refused.draft.payload, input.payload);
  fail = null;
  const bad = await api.save({ ...refused.draft, payload: { id: 'gone' } });
  const invalid = await api.submit(bad.draft);
  assert.equal(invalid.status, 'invalid');
  const corrected = await api.save({
    ...invalid.draft,
    payload: input.payload,
  });
  assert.equal((await api.submit(corrected.draft)).status, 'committed');
  assert.equal((await facts('mark')).count, 1);
});
test('A-06 isolate older generation and reject stale edits across owners', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark');
  const { draft } = await api.save(input);
  assert.equal((await form('restart').restore(draft.id)).status, 'missing');
  const edited = await api.save(draft);
  assert.equal((await api.save(draft)).status, 'conflict');
  assert.equal((await api.submit(draft)).status, 'conflict');
  await resetLocalData(initial, storage, { locks });
  assert.equal(await db.drafts.count(), 0);
  assert.equal((await api.save(edited.draft)).status, 'isolated');
  await db.drafts.put(edited.draft);
  assert.deepEqual(await api.restore(draft.id), {
    status: 'isolated',
    id: draft.id,
  });
  assert.equal((await api.submit(edited.draft)).status, 'isolated');
});
test('A-05 domain transaction abort preserves draft and confirmed cleanup survives UI failure', async () => {
  const input = await prepare('payment', environment);
  const api = form('payment');
  const { draft } = await api.save(input);
  const put = db.state.put;
  db.state.put = async () => {
    throw new DOMException('abort', 'AbortError');
  };
  let refused;
  try {
    refused = await api.submit(draft);
    assert.equal(refused.status, 'failed');
    assert.equal((await facts('payment')).count, 0);
  } finally {
    db.state.put = put;
  }
  const del = db.drafts.delete;
  db.drafts.delete = async () => {
    throw Error('cleanup');
  };
  try {
    const result = await api.submit(refused.draft);
    assert.equal(result.status, 'committed');
    assert.equal(result.cleanupPending, true);
  } finally {
    db.drafts.delete = del;
  }
  await reopen();
  assert.deepEqual(await api.list(), []);
  assert.equal(await db.drafts.count(), 0);
  assert.equal((await facts('payment')).count, 1);
});
test('A-06 hidden dependency changes block the same ID even when target revision is unchanged', async () => {
  const input = await prepare('payment', environment);
  const app = await read('app');
  const base = {
    resetId: input.base.resetId,
    revisions: { ...input.base.revisions, ...app.version.revisions },
  };
  const api = form('payment', () => ({ status: 'unknown' }));
  const { draft } = await api.save({ ...input, base });
  assert.equal((await api.submit(draft)).status, 'retryable');
  await advance();
  await reopen();
  const next = form('payment');
  assert.deepEqual(await next.list(), [draft.id]);
  assert.equal((await next.submit(draft)).status, 'conflict');
  assert.equal((await facts('payment')).count, 0);
});
test('A-05 memory edit after quota cannot dispatch the older saved value', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark');
  const { draft } = await api.save(input);
  const put = db.drafts.put;
  db.drafts.put = async () => {
    throw Error('quota');
  };
  let edit;
  try {
    edit = await api.save({ ...draft, payload: { id: 'changed' } });
    assert.equal(edit.storage, 'memory');
  } finally {
    db.drafts.put = put;
  }
  assert.equal((await api.submit(edit.draft)).status, 'conflict');
  assert.equal((await facts('mark')).count, 0);
  const next = await api.save(edit.draft);
  assert.equal(next.storage, 'durable');
  assert.equal((await api.restore(draft.id)).draft.payload.id, 'changed');
});
test('A-06 reload finds the original receipt before any form is opened', async () => {
  const input = await prepare('restart', environment);
  const api = form('restart');
  const { draft } = await api.save(input);
  const receipt = { ...draft, operationId: crypto.randomUUID() };
  await db.drafts.put(receipt);
  const result = await api.submit(receipt);
  assert.equal(result.status, 'committed');
  // Simulate process death between domain commit and deletion.
  await db.drafts.put(receipt);
  await reopen();
  const next = form('restart');
  assert.deepEqual(await next.restore(draft.id), {
    status: 'committed',
    operationId: receipt.operationId,
  });
  assert.equal((await facts('restart')).count, 1);
  assert.equal(await db.drafts.count(), 0);
});

test('Checkpoint 04: R05 rollback restores R21 input, theme conflict requires explicit rebase', async () => {
  const input = await prepare('mark', environment);
  const api = form('mark');
  const { draft } = await api.save(input);
  let interrupted = false;
  const offline = {
    getItem() {
      if (interrupted) throw Error('offline');
      return raw;
    },
    setItem(key, value) {
      storage.setItem(key, value);
      interrupted = true;
    },
  };
  await assert.rejects(
    resetLocalData(initial, offline, { locks }),
    (error) => error.cause?.message === 'offline',
  );
  assert.ok((await db.meta.get('control')).pending);
  await reopen();
  assert.equal((await db.meta.get('control')).pending, null);
  const next = form('mark');
  assert.deepEqual((await next.restore(draft.id)).draft, draft);
  assert.equal((await advance()).status, 'committed');
  const conflict = await next.submit(draft);
  assert.equal(conflict.status, 'conflict');
  assert.deepEqual(conflict.draft.payload, input.payload);
  assert.equal((await facts('mark')).count, 0);
  const fresh = await read('app');
  const updated = await next.save({
    ...input,
    payload: conflict.draft.payload,
    base: fresh.version,
  });
  assert.equal(updated.storage, 'durable');
  assert.equal((await next.discard(conflict.draft)).status, 'discarded');
  assert.equal((await next.submit(updated.draft)).status, 'committed');
  const after = await read('app');
  assert.equal(after.data.theme, 'dark');
  assert.deepEqual(after.data.habitTrackers[1], fresh.data.habitTrackers[1]);
  assert.equal((await facts('mark')).count, 1);
});

test('Checkpoint 04: a delayed restart response cannot resurrect input across reset', async () => {
  const input = await prepare('restart', environment);
  let release;
  const delayed = new Promise((resolve) => {
    release = resolve;
  });
  let signal;
  const written = new Promise((resolve) => {
    signal = resolve;
  });
  const api = form('restart', async (send) => {
    const result = await send();
    signal(result);
    await delayed;
    return result;
  });
  const { draft } = await api.save(input);
  const pending = api.submit(draft);
  const reset = written.then((result) => {
    release();
    assert.equal(result.status, 'committed');
    return resetLocalData(initial, storage, { locks });
  });
  await Promise.all([pending, reset]);
  await reopen();
  assert.deepEqual(await api.list(), []);
  assert.equal((await api.submit(draft)).status, 'conflict');
  assert.equal((await api.save(draft)).status, 'isolated');
  assert.equal((await facts('restart')).count, 0);
});

for (const type of ['payment', 'restart', 'mark']) {
  test(
    'Checkpoint 04: later writer hides interrupted receipt for ' + type,
    async () => {
      const input = await prepare(type, environment);
      const api = form(type, async (send) => {
        assert.equal((await send()).status, 'committed');
        return { status: 'unknown' };
      });
      const { draft } = await api.save(input);
      const remove = db.drafts.delete;
      try {
        db.drafts.delete = async () => {
          throw Error('interrupted cleanup');
        };
        assert.equal((await api.submit(draft)).status, 'unknown');
      } finally {
        db.drafts.delete = remove;
      }
      const receipt = await db.drafts.get(draft.id);
      assert.equal(receipt.operationId, (await facts(type)).operationId);
      const area = type === 'payment' ? 'finance' : 'app';
      const { version: base } = await read(area);
      const later = await execute(
        area,
        { operationId: 'competing', base },
        (data) => ({ data }),
      );
      assert.equal(later.status, 'committed');
      await reopen();
      const recovered = await api.restore(draft.id);
      assert.equal(recovered.status, 'conflict');
      assert.deepEqual(recovered.draft, receipt);
      assert.equal((await api.submit(recovered.draft)).status, 'conflict');
      assert.equal((await facts(type)).count, 1);
      assert.equal((await facts(type)).operationId, 'competing');
    },
  );
}
