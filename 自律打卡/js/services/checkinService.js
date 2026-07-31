// ===== 打卡/取消打卡 + Streak 重算 + 成就检查 =====

import { toggleRecord, setRecord, getRecordsByHabit, getAllRecords } from '../db/recordStore.js';
import { getStreakInfo } from './streakService.js';
import { checkAllAchievements } from './achievementService.js';
import { getHabitById } from '../db/habitStore.js';
import { eventBus } from '../utils/eventBus.js';
import { getToday } from '../utils/date.js';

/**
 * 切换打卡状态
 * @returns {Promise<{record, streakInfo, newAchievements}>}
 */
export async function toggleCheckin(habitId, date = getToday()) {
  // 1. 执行打卡/取消
  const record = await toggleRecord(habitId, date);

  // 2. 获取习惯信息
  const habit = await getHabitById(habitId);
  if (!habit) throw new Error(`Habit ${habitId} not found`);

  // 3. 获取该习惯全部记录并计算 streak
  const records = await getRecordsByHabit(habitId);
  const streakInfo = getStreakInfo(habit, records, date);

  // 4. 检查成就
  const newAchievements = await checkAllAchievements();

  // 5. 广播事件
  eventBus.emit('checkin:changed', {
    habitId,
    date,
    completed: record.completed,
    streakInfo,
    habit
  });

  if (newAchievements.length > 0) {
    eventBus.emit('achievement:unlocked', newAchievements);
  }

  return { record, streakInfo, newAchievements };
}

/**
 * 获取习惯今天的打卡状态 + streak
 */
export async function getCheckinStatus(habitId, date = getToday()) {
  const habit = await getHabitById(habitId);
  if (!habit) return null;

  const records = await getRecordsByHabit(habitId);
  const streakInfo = getStreakInfo(habit, records, date);

  return { habit, streakInfo };
}

/**
 * 获取所有习惯的今天打卡状态
 */
export async function getAllCheckinStatus(date = getToday()) {
  const { getActiveHabits } = await import('../db/habitStore.js');
  const habits = await getActiveHabits();

  const statuses = [];
  for (const habit of habits) {
    const records = await getRecordsByHabit(habit.id);
    const streakInfo = getStreakInfo(habit, records, date);
    statuses.push({ habit, streakInfo });
  }

  return statuses;
}
