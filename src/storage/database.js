import Dexie from 'dexie';
import { validate, upgradeFinance } from '../finance/data.js';
export const db = new Dexie('personal-os-finance-v2');
db.version(1).stores({ state: 'id' });
// Schema bump closes old-bundle connections before migrating the shared row.
db.version(2)
  .stores({ state: 'id' })
  .upgrade(async (transaction) => {
    const row = await transaction.table('state').get('main');
    if (row)
      await transaction
        .table('state')
        .put({ ...row, data: validate(upgradeFinance(row.data)) });
  });
// Dedicated sports store shares the database for atomic backup/reset operations.
db.version(3).stores({ state: 'id', sport: 'id' });
