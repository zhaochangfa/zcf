// ===== IndexedDB 连接 + Schema 定义 =====

const DB_NAME = 'ZilvDakaDB';
const DB_VERSION = 1;

let db = null;

/**
 * 打开数据库并初始化 Schema
 */
export function openDB() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);

    request.onsuccess = () => {
      db = request.result;
      db.onerror = (e) => console.error('DB error:', e.target.error);
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // === habits 表 ===
      if (!database.objectStoreNames.contains('habits')) {
        const habitStore = database.createObjectStore('habits', {
          keyPath: 'id',
          autoIncrement: true
        });
        habitStore.createIndex('categoryId', 'categoryId', { unique: false });
        habitStore.createIndex('sortOrder', 'sortOrder', { unique: false });
        habitStore.createIndex('archived', 'archived', { unique: false });
      }

      // === records 表 ===
      if (!database.objectStoreNames.contains('records')) {
        const recordStore = database.createObjectStore('records', {
          keyPath: 'id',
          autoIncrement: true
        });
        recordStore.createIndex('habitId', 'habitId', { unique: false });
        recordStore.createIndex('date', 'date', { unique: false });
        // 复合唯一索引：每条习惯每天只能一条记录
        recordStore.createIndex('habitId_date', ['habitId', 'date'], { unique: true });
      }

      // === goals 表 ===
      if (!database.objectStoreNames.contains('goals')) {
        const goalStore = database.createObjectStore('goals', {
          keyPath: 'id',
          autoIncrement: true
        });
        goalStore.createIndex('habitId', 'habitId', { unique: false });
      }

      // === achievements 表 ===
      if (!database.objectStoreNames.contains('achievements')) {
        const achievementStore = database.createObjectStore('achievements', {
          keyPath: 'id',
          autoIncrement: true
        });
        achievementStore.createIndex('code', 'code', { unique: true });
      }

      // === settings 表 ===
      if (!database.objectStoreNames.contains('settings')) {
        database.createObjectStore('settings', { keyPath: 'key' });
      }
    };
  });
}

/**
 * 获取数据库实例
 */
export function getDB() {
  if (!db) throw new Error('Database not opened. Call openDB() first.');
  return db;
}

/**
 * 通用事务助手
 */
export function tx(storeName, mode = 'readonly') {
  const database = getDB();
  const transaction = database.transaction(storeName, mode);
  return transaction.objectStore(storeName);
}

/**
 * Promise 化 IDBRequest
 */
export function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * 获取所有记录
 */
export function getAll(storeName) {
  return promisify(tx(storeName).getAll());
}

/**
 * 按主键获取
 */
export function getByKey(storeName, key) {
  return promisify(tx(storeName).get(key));
}

/**
 * 保存（add 或 put）
 */
export function save(storeName, data, key = null) {
  const store = tx(storeName, 'readwrite');
  if (key !== null) {
    return promisify(store.put(data, key));
  }
  return promisify(store.put(data));
}

/**
 * 添加新记录
 */
export function add(storeName, data) {
  return promisify(tx(storeName, 'readwrite').add(data));
}

/**
 * 删除记录
 */
export function remove(storeName, key) {
  return promisify(tx(storeName, 'readwrite').delete(key));
}

/**
 * 清空表
 */
export function clearStore(storeName) {
  return promisify(tx(storeName, 'readwrite').clear());
}
