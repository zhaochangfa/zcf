// ===== 目标 Store =====

import { tx, promisify, getAll, getByKey, add, remove } from './database.js';

const STORE = 'goals';

export async function getAllGoals() {
  return getAll(STORE);
}

export async function getGoalById(id) {
  return getByKey(STORE, id);
}

export async function getGoalsByHabit(habitId) {
  const store = tx(STORE);
  const index = store.index('habitId');
  return promisify(index.getAll(habitId));
}

export async function createGoal(goal) {
  return add(STORE, {
    habitId: goal.habitId || null,
    periodType: goal.periodType || 'weekly',
    targetCount: goal.targetCount || 5,
    enabled: true
  });
}

export async function updateGoal(id, changes) {
  const store = tx(STORE, 'readwrite');
  const existing = await promisify(store.get(id));
  if (!existing) throw new Error(`Goal ${id} not found`);
  const updated = { ...existing, ...changes };
  await promisify(store.put(updated));
  return updated;
}

export async function deleteGoal(id) {
  return remove(STORE, id);
}
