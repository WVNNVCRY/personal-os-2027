import { moduleContract } from '../storage/contracts.js';
import { validate } from './core.js';

export function createFinance(repository, handlers) {
  return moduleContract('finance', 'finance', repository, handlers, validate);
}
