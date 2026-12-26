import { moduleContract } from '../storage/contracts.js';
import { validateHabits } from './core.js';

// Habits owns only habitTrackers in the shared app snapshot.
export function createHabits(repository, handlers) {
  return moduleContract(
    'habits',
    'app',
    repository,
    handlers,
    validateHabits,
    'habitTrackers',
  );
}
