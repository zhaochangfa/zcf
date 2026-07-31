// ===== 日期工具函数 =====

/**
 * 格式化日期为 YYYY-MM-DD
 */
export function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 获取今天的日期字符串
 */
export function getToday() {
  return formatDate(new Date());
}

/**
 * 获取昨天的日期字符串
 */
export function yesterday(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  return formatDate(d);
}

/**
 * 获取明天的日期字符串
 */
export function tomorrow(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + 1);
  return formatDate(d);
}

/**
 * 获取本周开始的日期 (默认周一)
 */
export function getWeekStart(date, firstDayOfWeek = 1) {
  const d = new Date(date);
  const day = d.getDay(); // 0=周日
  const diff = (day < firstDayOfWeek ? 7 : 0) + day - firstDayOfWeek;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 获取本周结束的日期
 */
export function getWeekEnd(date, firstDayOfWeek = 1) {
  const start = getWeekStart(date, firstDayOfWeek);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return end;
}

/**
 * 获取本月开始的日期
 */
export function getMonthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * 获取本月结束的日期
 */
export function getMonthEnd(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

/**
 * 获取某年第一天
 */
export function getYearStart(year) {
  return new Date(year, 0, 1);
}

/**
 * 日期加减天数
 */
export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * 判断两个日期字符串是否相同
 */
export function isSameDate(d1, d2) {
  return d1 === d2;
}

/**
 * 获取两个日期之间的所有日期字符串
 */
export function getDateRange(startDate, endDate) {
  const dates = [];
  const current = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');
  while (current <= end) {
    dates.push(formatDate(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

/**
 * 格式化中文日期显示
 */
export function formatDateCN(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const weekDay = weekDays[d.getDay()];
  return `${month}月${day}日 ${weekDay}`;
}

/**
 * 获取当前时间字符串 HH:MM
 */
export function getCurrentTime() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * 比较两个 HH:MM 时间
 * 返回: -1 (t1<t2), 0 (相等), 1 (t1>t2)
 */
export function compareTime(t1, t2) {
  const [h1, m1] = t1.split(':').map(Number);
  const [h2, m2] = t2.split(':').map(Number);
  if (h1 !== h2) return h1 > h2 ? 1 : -1;
  if (m1 !== m2) return m1 > m2 ? 1 : -1;
  return 0;
}
