// ===== 目标进度计算 =====

import { getAllGoals } from '../db/goalStore.js';
import { getRecordsByHabit, getRecordsByDateRange, getAllRecords } from '../db/recordStore.js';
import { getToday, getWeekStart, getWeekEnd, getMonthStart, getMonthEnd, formatDate } from '../utils/date.js';

/**
 * 获取所有目标的当前进度
 */
export async function getAllGoalProgress(today = getToday()) {
  const goals = await getAllGoals();
  const progressList = [];

  for (const goal of goals) {
    if (!goal.enabled) continue;
    const progress = await getGoalProgress(goal, today);
    progressList.push({ goal, ...progress });
  }

  return progressList;
}

/**
 * 计算单个目标的进度
 */
export async function getGoalProgress(goal, today = getToday()) {
  let startDate, endDate;

  if (goal.periodType === 'weekly') {
    const weekStart = getWeekStart(new Date(today + 'T00:00:00'));
    const weekEnd = getWeekEnd(new Date(today + 'T00:00:00'));
    startDate = formatDate(weekStart);
    endDate = formatDate(weekEnd);
  } else {
    const monthStart = getMonthStart(new Date(today + 'T00:00:00'));
    const monthEnd = getMonthEnd(new Date(today + 'T00:00:00'));
    startDate = formatDate(monthStart);
    endDate = formatDate(monthEnd);
  }

  let completedCount = 0;

  if (goal.habitId) {
    // 单习惯目标
    const records = await getRecordsByHabit(goal.habitId);
    completedCount = records.filter(r =>
      r.completed &&
      r.date >= startDate &&
      r.date <= endDate
    ).length;
  } else {
    // 全局总打卡目标
    const records = await getRecordsByDateRange(startDate, endDate);
    completedCount = records.filter(r => r.completed).length;
  }

  return {
    completed: completedCount,
    target: goal.targetCount,
    percent: Math.min(100, Math.round((completedCount / goal.targetCount) * 100)),
    isComplete: completedCount >= goal.targetCount,
    remaining: Math.max(0, goal.targetCount - completedCount)
  };
}
