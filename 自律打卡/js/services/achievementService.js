// ===== 成就解锁判定 =====

import { getAll, promisify, tx } from '../db/database.js';
import { getTotalCheckins } from '../db/recordStore.js';
import { getActiveHabits } from '../db/habitStore.js';
import { getRecordsByHabit } from '../db/recordStore.js';
import { calcDailyStreak, calcWeeklyProgress } from './streakService.js';
import { getToday, getWeekStart, getWeekEnd, formatDate } from '../utils/date.js';

/**
 * 检查所有未解锁成就，返回新解锁的成就列表
 */
export async function checkAllAchievements() {
  const achievements = await getAll('achievements');
  const locked = achievements.filter(a => !a.unlockedAt);
  if (locked.length === 0) return [];

  const newUnlocks = [];

  for (const achievement of locked) {
    const unlocked = await checkAchievement(achievement);
    if (unlocked) {
      await unlockAchievement(achievement.id);
      // 重新读取以获取 updated 数据
      const updated = await promisify(tx('achievements').get(achievement.id));
      newUnlocks.push(updated);
    }
  }

  return newUnlocks;
}

/**
 * 检查单个成就是否满足条件
 */
async function checkAchievement(achievement) {
  switch (achievement.conditionType) {
    case 'first':
      return await checkFirstCheckin();
    case 'streak':
      return await checkStreak(achievement.conditionThreshold);
    case 'total_checkins':
      return await checkTotalCheckins(achievement.conditionThreshold);
    case 'perfect_week':
      return await checkPerfectWeek();
    default:
      return false;
  }
}

/**
 * 首次打卡
 */
async function checkFirstCheckin() {
  const total = await getTotalCheckins();
  return total >= 1;
}

/**
 * 任意习惯连续 N 天
 */
async function checkStreak(threshold) {
  const habits = await getActiveHabits();
  const today = getToday();

  for (const habit of habits) {
    if (habit.frequencyType === 'weekly') continue; // 周频习惯不算 streak
    const records = await getRecordsByHabit(habit.id);
    const { currentStreak } = calcDailyStreak(records, today);
    if (currentStreak >= threshold) return true;
  }

  return false;
}

/**
 * 累计 N 次打卡
 */
async function checkTotalCheckins(threshold) {
  const total = await getTotalCheckins();
  return total >= threshold;
}

/**
 * 完美一周：本周所有每日习惯全部完成
 */
async function checkPerfectWeek() {
  const habits = await getActiveHabits();
  const dailyHabits = habits.filter(h => h.frequencyType === 'daily');
  if (dailyHabits.length === 0) return false;

  const today = getToday();
  const weekStart = getWeekStart(new Date(today + 'T00:00:00'));
  const weekEnd = getWeekEnd(new Date(today + 'T00:00:00'));
  const startStr = formatDate(weekStart);
  const endStr = formatDate(today); // 到今天为止

  for (const habit of dailyHabits) {
    const records = await getRecordsByHabit(habit.id);
    // 检查从周一到今天，每天是否都有打卡
    let currentDate = new Date(weekStart);
    const todayDate = new Date(today + 'T00:00:00');

    while (currentDate <= todayDate) {
      const dateStr = formatDate(currentDate);
      const hasRecord = records.some(r => r.date === dateStr && r.completed);
      if (!hasRecord) return false;
      currentDate.setDate(currentDate.getDate() + 1);
    }
  }

  return true;
}

/**
 * 解锁成就
 */
async function unlockAchievement(achievementId) {
  const store = tx('achievements', 'readwrite');
  const achievement = await promisify(store.get(achievementId));
  if (!achievement || achievement.unlockedAt) return;

  achievement.unlockedAt = new Date().toISOString();
  await promisify(store.put(achievement));
}
