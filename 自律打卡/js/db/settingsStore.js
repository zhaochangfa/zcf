// ===== 设置 Store =====

import { tx, promisify } from './database.js';

const STORE = 'settings';

export async function getSetting(key) {
  try {
    const result = await promisify(tx(STORE).get(key));
    return result ? result.value : null;
  } catch {
    return null;
  }
}

export async function setSetting(key, value) {
  const store = tx(STORE, 'readwrite');
  return promisify(store.put({ key, value }));
}

export async function getAllSettings() {
  const all = await promisify(tx(STORE).getAll());
  const result = {};
  for (const item of all) {
    result[item.key] = item.value;
  }
  return result;
}
