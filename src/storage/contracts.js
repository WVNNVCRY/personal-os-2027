// A4. Revisions identify storage rows, independently of domain schema versions.
export function version(resetId, revisions) {
  if (
    typeof resetId !== 'string' ||
    !revisions ||
    Object.getPrototypeOf(revisions) !== Object.prototype ||
    !Object.keys(revisions).length ||
    !Object.entries(revisions).every(
      ([key, value]) =>
        ['finance', 'app', 'sport'].includes(key) &&
        Number.isSafeInteger(value) &&
        value >= 0,
    )
  )
    throw new TypeError('Invalid data version');
  return Object.freeze({ resetId, revisions: Object.freeze({ ...revisions }) });
}

export function matchesBase(base, current) {
  return (
    base.resetId === current.resetId &&
    Object.entries(base.revisions).every(
      ([key, value]) => current.revisions[key] === value,
    )
  );
}

function immutable(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) immutable(child);
    Object.freeze(value);
  }
  return value;
}

/**
 * A2 repository port. Data and projections are plain JSON records or arrays.
 * read(area, query) -> {data, version}
 * subscribe(area, query, notifyVersion) -> unsubscribe
 * execute(area, command, change) -> {status, version?, code?}
 * The adapter checks matchesBase inside the write, calls synchronous change
 * on fresh data, aborts on {code}, and publishes the version after commit.
 * Only the module supplies the query and command handlers.
 */
export function moduleContract(
  scope,
  area,
  repository,
  { queries, commands },
  validate,
  field,
) {
  function checked(input) {
    const result = version(input?.resetId, input?.revisions);
    if (!Object.hasOwn(result.revisions, area))
      throw new TypeError('Missing revision');
    return result;
  }

  function queryKey(query) {
    if (typeof query?.type !== 'string' || !Object.hasOwn(queries, query.type))
      throw new TypeError('Unknown query');
    return structuredClone(query);
  }

  async function read(query) {
    const key = queryKey(query);
    const snapshot = await repository.read(area, key);
    const current = checked(snapshot.version);
    const data = field ? snapshot.data[field] : snapshot.data;
    const value = queries[key.type](immutable(structuredClone(data)), key);
    return Object.freeze({
      value: immutable(structuredClone(value)),
      version: current,
    });
  }

  function subscribe(query, listener) {
    const key = queryKey(query);
    let active = true;
    const stop = repository.subscribe(area, key, (next) => {
      if (active) listener(Object.freeze({ scope, version: checked(next) }));
    });
    return () => {
      if (!active) return;
      active = false;
      stop();
    };
  }

  async function execute(command) {
    const { operationId, type, payload, base } = command ?? {};
    const result = (status, extra) =>
      Object.freeze({ status, operationId, scope, ...extra });
    let request;
    try {
      if (
        typeof operationId !== 'string' ||
        !operationId.trim() ||
        typeof type !== 'string' ||
        !Object.hasOwn(commands, type) ||
        !Object.hasOwn(command, 'payload')
      )
        return result('invalid', { code: 'invalid_command' });
      request = {
        operationId,
        base: checked(base),
        type,
        payload: structuredClone(payload),
      };
    } catch {
      return result('invalid', { code: 'invalid_command' });
    }
    try {
      const outcome = await repository.execute(area, request, (data) => {
        try {
          const source = field ? data[field] : data;
          const next = validate(
            commands[type](structuredClone(source), request.payload),
          );
          return { data: field ? { ...data, [field]: next } : next };
        } catch {
          return { code: 'invalid_data' };
        }
      });
      const { status, code } = outcome;
      if (
        !['committed', 'invalid', 'conflict', 'failed', 'unknown'].includes(
          status,
        )
      )
        throw new TypeError('Invalid status');
      const fields = {};
      if (status === 'committed' || status === 'conflict' || outcome.version)
        fields.version = checked(outcome.version);
      if (typeof code === 'string') fields.code = code;
      return result(status, fields);
    } catch {
      return result('unknown', { code: 'unconfirmed' });
    }
  }

  return Object.freeze({ read, subscribe, execute });
}
