// ===== 统计数据服务 =====

import { getAllRecords, getRecordsByDateRange } from '../db/recordStore.js';
import { getActiveHabits } from '../db/habitStore.js';
import { getToday, getWeekStart, getWeekEnd, getMonthStart, getMonthEnd, formatDate, getDateRange } from '../utils/date.js';

/**
 * 获取某段时间的完成率
 */
export async function getCompletionRate(startDate, endDate) {
  const habits = await getActiveHabits();
  const dailyHabits = habits.filter(h => h.frequencyType === 'daily');
  if (dailyHabits.length === 0) return { percent: 0, completed: 0, total: 0 };

  const records = await getRecordsByDateRange(startDate, endDate);
  const days = getDateRange(startDate, endDate);
  const totalSlots = dailyHabits.length * days.length;
  const completedSlots = records.filter(r => r.completed).length;

  return {
    percent: totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0,
    completed: completedSlots,
    total: totalSlots
  };
}

/**
 * 获取本周完成率
 */
export async function getWeeklyRate(today = getToday()) {
  const weekStart = getWeekStart(new Date(today + 'T00:00:00'));
  const weekEnd = getWeekEnd(new Date(today + 'T00:00:00'));
  return getCompletionRate(formatDate(weekStart), formatDate(weekEnd));
}

/**
 * 获取本月完成率
 */
export async function getMonthlyRate(today = getToday()) {
  const monthStart = getMonthStart(new Date(today + 'T00:00:00'));
  const monthEnd = getMonthEnd(new Date(today + 'T00:00:00'));
  return getCompletionRate(formatDate(monthStart), formatDate(monthEnd));
}

/**
 * 获取最长连续天数（所有习惯中）
 */
export async function getLongestStreak() {
  const habits = await getActiveHabits();
  let max = 0;

  for (const habit of habits) {
    if (habit.frequencyType === 'weekly') continue;
    const records = await import('../db/recordStore.js').then(m => m.getRecordsByHabit(habit.id));
    const { calcDailyStreak } = await import('./streakService.js');
    const { longestStreak } = calcDailyStreak(records, getToday());
    max = Math.max(max, longestStreak);
  }

  return max;
}

/**
 * 获取各习惯完成率排名（最近30天）
 */
export async function getHabitRanking(days = 30) {
  const today = getToday();
  const end = new Date(today + 'T00:00:00');
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);

  const habits = await getActiveHabits();
  const records = await getRecordsByDateRange(formatDate(start), formatDate(end));
  const dayCount = days;

  const ranking = habits.map(habit => {
    const habitRecords = records.filter(r => r.habitId === habit.id && r.completed);
    let rate = 0;

    if (habit.frequencyType === 'weekly') {
      // 周频习惯按实际次数算
      const weeks = Math.ceil(dayCount / 7);
      const target = habit.frequencyCount * weeks;
      rate = target > 0 ? Math.round((habitRecords.length / target) * 100) : 0;
    } else {
      rate = Math.round((habitRecords.length / dayCount) * 100);
    }

    return {
      habitId: habit.id,
      name: habit.name,
      icon: habit.icon,
      color: habit.color,
      rate: Math.min(100, rate),
      count: habitRecords.length
    };
  });

  return ranking.sort((a, b) => b.rate - a.rate);
}

/**
 * 获取热力图数据（某年某月每天的总打卡数）
 */
export async function getHeatmapData(year, month = null) {
  const records = await getAllRecords();
  const completed = records.filter(r => r.completed);

  // 按日期分组计数
  const countMap = {};
  for (const r of completed) {
    if (month !== null && !r.date.startsWith(`${year}-${String(month).padStart(2, '0')}`)) continue;
    if (month === null && !r.date.startsWith(`${year}-`)) continue;
    countMap[r.date] = (countMap[r.date] || 0) + 1;
  }

  return countMap;
}

/**
 * 获取趋势数据（每天的完成率）
 */
export async function getTrendData(days = 30) {
  const today = getToday();
  const end = new Date(today + 'T00:00:00');
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);

  const habits = await getActiveHabits();
  const dailyHabits = habits.filter(h => h.frequencyType === 'daily');
  const records = await getRecordsByDateRange(formatDate(start), formatDate(end));

  const trend = [];
  let current = new Date(start);

  while (current <= end) {
    const dateStr = formatDate(current);
    const dayRecords = records.filter(r => r.date === dateStr && r.completed);
    const rate = dailyHabits.length > 0
      ? Math.round((dayRecords.length / dailyHabits.length) * 100)
      : 0;

    trend.push({ date: dateStr, rate });
    current.setDate(current.getDate() + 1);
  }

  return trend;
}
