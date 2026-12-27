import { upgradeFinance } from './core.js';
import { createWriter, read, baseOf } from '../storage/database.js';
export { db } from '../storage/database.js';
export const mutate = createWriter('finance', upgradeFinance);
export const snapshot = async () => (await read('finance')).data;

export const generationOf = (source) => baseOf(source)?.resetId;

// The service owns the token and mode. The adapter checks both on the
// transaction's current row; unrelated journal edits remain eligible.
export async function writeRate(source, guard, change) {
  const generation = generationOf(source);
  if (generation === undefined) throw Error('Отсутствует версия запроса');
  try {
    return await mutate(change, undefined, { generation, guard });
  } catch (error) {
    if (error.code === 'expired') return snapshot();
    throw error;
  }
}
