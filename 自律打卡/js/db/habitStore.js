// ===== 习惯 Store =====

import { tx, promisify, getAll, getByKey, add, remove } from './database.js';

const STORE = 'habits';

/**
 * 获取所有未归档的习惯，按 sortOrder 排序
 */
export async function getActiveHabits() {
  const habits = await getAll(STORE);
  return habits
    .filter(h => !h.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * 获取所有习惯（含归档）
 */
export async function getAllHabits() {
  const habits = await getAll(STORE);
  return habits.sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * 按 ID 获取习惯
 */
export async function getHabitById(id) {
  return getByKey(STORE, id);
}

/**
 * 按分类获取习惯
 */
export async function getHabitsByCategory(categoryId) {
  const store = tx(STORE);
  const index = store.index('categoryId');
  const results = await promisify(index.getAll(categoryId));
  return results.filter(h => !h.archived).sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * 获取未分类的习惯
 */
export async function getUncategorizedHabits() {
  const habits = await getActiveHabits();
  return habits.filter(h => !h.categoryId);
}

/**
 * 创建习惯
 */
export async function createHabit(habit) {
  const now = new Date().toISOString();
  const all = await getAll(STORE);
  const maxOrder = all.reduce((max, h) => Math.max(max, h.sortOrder || 0), 0);

  const newHabit = {
    name: habit.name,
    icon: habit.icon || '📌',
    color: habit.color || '#4f46e5',
    frequencyType: habit.frequencyType || 'daily',
    frequencyCount: habit.frequencyCount || 1,
    weeklyDays: habit.weeklyDays || null,
    targetValue: habit.targetValue || null,
    reminderTime: habit.reminderTime || null,
    reminderEnabled: habit.reminderEnabled !== false,
    categoryId: habit.categoryId || null,
    sortOrder: maxOrder + 1,
    archived: false,
    createdAt: now
  };

  const id = await add(STORE, newHabit);
  return id;
}

/**
 * 更新习惯
 */
export async function updateHabit(id, changes) {
  const store = tx(STORE, 'readwrite');
  const existing = await promisify(store.get(id));
  if (!existing) throw new Error(`Habit ${id} not found`);

  const updated = { ...existing, ...changes };
  await promisify(store.put(updated));
  return updated;
}

/**
 * 归档习惯（软删除）
 */
export async function archiveHabit(id) {
  return updateHabit(id, { archived: true });
}

/**
 * 恢复归档习惯
 */
export async function unarchiveHabit(id) {
  return updateHabit(id, { archived: false });
}

/**
 * 永久删除习惯
 */
export async function deleteHabit(id) {
  return remove(STORE, id);
}

/**
 * 更新习惯排序
 */
export async function reorderHabits(orderedIds) {
  const store = tx(STORE, 'readwrite');
  for (let i = 0; i < orderedIds.length; i++) {
    const habit = await promisify(store.get(orderedIds[i]));
    if (habit) {
      habit.sortOrder = i;
      await promisify(store.put(habit));
    }
  }
}
