import { createWriter, read } from '../storage/database.js';
export const mutateSport = createWriter('sport');
export const sportSnapshot = async () => (await read('sport')).data;
