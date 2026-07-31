// ===== Streak 计算（纯函数）=====

import { yesterday, tomorrow, getWeekStart, getWeekEnd, formatDate, getToday } from '../utils/date.js';

/**
 * 计算每日习惯的连续天数
 * @param {Array} records - 该习惯全部打卡记录 [{date, completed}, ...]
 * @param {string} today - 今天日期
 * @returns {{ currentStreak, longestStreak, isAtRisk, todayDone }}
 */
export function calcDailyStreak(records, today = getToday()) {
  // 只取已完成的记录
  const completedRecords = records
    .filter(r => r.completed)
    .map(r => r.date);

  if (completedRecords.length === 0) {
    return { currentStreak: 0, longestStreak: 0, isAtRisk: false, todayDone: false };
  }

  // 今天是否已打卡
  const todayDone = completedRecords.includes(today);

  // 去重排序（按日期降序）
  const sorted = [...new Set(completedRecords)].sort((a, b) => b.localeCompare(a));

  // 计算当前连续天数
  let currentStreak = 0;
  let checkDate = todayDone ? today : yesterday(today);

  for (const date of sorted) {
    if (date === checkDate) {
      currentStreak++;
      checkDate = yesterday(checkDate);
    } else if (date < checkDate) {
      break; // 断了
    }
    // date > checkDate 说明同一天有多条记录，跳过
  }

  // 计算历史最长连续
  let longestStreak = 0;
  let tempStreak = 0;
  let expectedDate = '';

  const chrono = [...new Set(completedRecords)].sort((a, b) => a.localeCompare(b));

  for (const date of chrono) {
    if (expectedDate === '' || date === expectedDate) {
      tempStreak++;
    } else {
      tempStreak = 1; // 中断
    }
    // 计算下一天
    expectedDate = tomorrow(date);
    longestStreak = Math.max(longestStreak, tempStreak);
  }

  // 断签：有连续但今天还没打
  const isAtRisk = currentStreak >= 1 && !todayDone;

  return { currentStreak, longestStreak, isAtRisk, todayDone };
}

// 星期几的中文名
const DAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/**
 * 获取某天是周几 (0=周日, 1=周一, ..., 6=周六)
 */
export function getDayOfWeek(dateStr) {
  return new Date(dateStr + 'T00:00:00').getDay();
}

/**
 * 获取日期对应的周几编号（1=周一, 2=周二, ..., 0=周日）
 */
export function getDayNumber(dateStr) {
  return getDayOfWeek(dateStr);
}

/**
 * 计算每周习惯的本周进度
 * @param {Array} records - 该习惯全部打卡记录
 * @param {number} frequencyCount - 每周目标次数（没有 weeklyDays 时使用）
 * @param {Array<number>} weeklyDays - 选中的星期几 [1,3,5] = 周一三五（优先使用）
 * @param {string} today - 今天日期
 * @returns {{ completed, total, percent, isComplete, todayDone, dayStatuses }}
 */
export function calcWeeklyProgress(records, frequencyCount, weeklyDays = null, today = getToday()) {
  const weekStart = getWeekStart(new Date(today + 'T00:00:00'));
  const weekEnd = getWeekEnd(new Date(today + 'T00:00:00'));
  const startStr = formatDate(weekStart);
  const endStr = formatDate(weekEnd);

  if (weeklyDays && weeklyDays.length > 0) {
    // 新模式：按具体周几计算
    const total = weeklyDays.length;
    let completed = 0;
    const dayStatuses = []; // [{ dayNumber, dayName, date, done }]

    // 遍历本周每一天
    let current = new Date(weekStart);
    while (current <= weekEnd) {
      const dateStr = formatDate(current);
      const dayNum = current.getDay(); // 0=Sun, 1=Mon, ...

      if (weeklyDays.includes(dayNum)) {
        const done = records.some(r => r.date === dateStr && r.completed);
        if (done) completed++;
        dayStatuses.push({
          dayNumber: dayNum,
          dayName: DAY_NAMES[dayNum],
          date: dateStr,
          done
        });
      }

      current.setDate(current.getDate() + 1);
    }

    const todayDayNum = getDayOfWeek(today);
    const todayIsTarget = weeklyDays.includes(todayDayNum);
    const todayDone = todayIsTarget && records.some(r => r.date === today && r.completed);
    const percent = Math.min(100, Math.round((completed / total) * 100));
    const isComplete = completed >= total;

    return { completed, total, percent, isComplete, todayDone, dayStatuses, todayIsTarget };
  }

  // 旧模式：本周任意 N 天完成即可
  const thisWeekCompleted = records.filter(r =>
    r.completed &&
    r.date >= startStr &&
    r.date <= endStr
  );

  const completed = thisWeekCompleted.length;
  const total = frequencyCount;
  const percent = Math.min(100, Math.round((completed / total) * 100));
  const isComplete = completed >= total;
  const todayDone = records.some(r => r.date === today && r.completed);

  return { completed, total, percent, isComplete, todayDone };
}

/**
 * 获取习惯的统计摘要（统一接口）
 */
export function getStreakInfo(habit, records, today = getToday()) {
  if (habit.frequencyType === 'weekly') {
    const weeklyDays = habit.weeklyDays || null;
    const progress = calcWeeklyProgress(records, habit.frequencyCount, weeklyDays, today);
    return {
      type: 'weekly',
      todayDone: progress.todayDone,
      weeklyCompleted: progress.completed,
      weeklyTotal: progress.total,
      weeklyPercent: progress.percent,
      isComplete: progress.isComplete,
      isAtRisk: false,
      dayStatuses: progress.dayStatuses || null,
      todayIsTarget: progress.todayIsTarget !== false
    };
  } else {
    const streak = calcDailyStreak(records, today);
    return {
      type: 'daily',
      todayDone: streak.todayDone,
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      isAtRisk: streak.isAtRisk
    };
  }
}
