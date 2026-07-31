// ===== 打卡记录 Store =====

import { tx, promisify, getAll, getByKey, add, remove } from './database.js';

const STORE = 'records';

/**
 * 获取某条习惯的所有打卡记录
 */
export async function getRecordsByHabit(habitId) {
  const store = tx(STORE);
  const index = store.index('habitId');
  return promisify(index.getAll(habitId));
}

/**
 * 获取某条习惯在某天的记录
 */
export async function getRecordByHabitAndDate(habitId, date) {
  const store = tx(STORE);
  const index = store.index('habitId_date');
  return promisify(index.get([habitId, date]));
}

/**
 * 获取某天的所有打卡记录
 */
export async function getRecordsByDate(date) {
  const store = tx(STORE);
  const index = store.index('date');
  return promisify(index.getAll(date));
}

/**
 * 获取日期范围内的所有记录
 */
export async function getRecordsByDateRange(startDate, endDate) {
  const store = tx(STORE);
  const index = store.index('date');
  const range = IDBKeyRange.bound(startDate, endDate);
  return promisify(index.getAll(range));
}

/**
 * 获取所有打卡记录
 */
export async function getAllRecords() {
  return getAll(STORE);
}

/**
 * 打卡（或更新打卡状态）
 */
export async function toggleRecord(habitId, date) {
  const store = tx(STORE, 'readwrite');
  const index = store.index('habitId_date');
  const existing = await promisify(index.get([habitId, date]));

  if (existing) {
    // 切换完成状态
    existing.completed = !existing.completed;
    existing.completedAt = existing.completed ? new Date().toISOString() : null;
    await promisify(store.put(existing));
    return existing;
  } else {
    // 新建记录
    const record = {
      habitId,
      date,
      completed: true,
      completedAt: new Date().toISOString(),
      note: null
    };
    const id = await promisify(store.add(record));
    record.id = id;
    return record;
  }
}

/**
 * 直接设置打卡状态（不切换）
 */
export async function setRecord(habitId, date, completed) {
  const store = tx(STORE, 'readwrite');
  const index = store.index('habitId_date');
  const existing = await promisify(index.get([habitId, date]));

  if (existing) {
    existing.completed = completed;
    existing.completedAt = completed ? new Date().toISOString() : null;
    await promisify(store.put(existing));
    return existing;
  } else {
    const record = {
      habitId,
      date,
      completed,
      completedAt: completed ? new Date().toISOString() : null,
      note: null
    };
    const id = await promisify(store.add(record));
    record.id = id;
    return record;
  }
}

/**
 * 获取总打卡次数
 */
export async function getTotalCheckins() {
  const all = await getAll(STORE);
  return all.filter(r => r.completed).length;
}

/**
 * 获取某习惯的总打卡次数
 */
export async function getHabitTotalCheckins(habitId) {
  const records = await getRecordsByHabit(habitId);
  return records.filter(r => r.completed).length;
}
