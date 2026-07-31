// ===== 提醒调度 + Notification API =====

import { getActiveHabits } from '../db/habitStore.js';
import { getRecordByHabitAndDate } from '../db/recordStore.js';
import { getToday, getCurrentTime, compareTime } from '../utils/date.js';

let intervalId = null;
let permissionGranted = false;
// 记录今天已触发的提醒，避免重复
const triggeredToday = new Set();

/**
 * 请求通知权限
 */
export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.warn('浏览器不支持 Notification');
    return false;
  }

  if (Notification.permission === 'granted') {
    permissionGranted = true;
    return true;
  }

  const result = await Notification.requestPermission();
  permissionGranted = result === 'granted';
  return permissionGranted;
}

/**
 * 检查权限状态
 */
export function hasNotificationPermission() {
  return 'Notification' in window && Notification.permission === 'granted';
}

/**
 * 启动提醒检查定时器
 */
export function startReminderChecker() {
  if (intervalId) return;

  // 每 30 秒检查一次
  intervalId = setInterval(checkReminders, 30000);

  // 立即检查一次
  checkReminders();

  console.log('⏰ Reminder checker started');
}

/**
 * 停止提醒检查
 */
export function stopReminderChecker() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/**
 * 检查所有习惯的提醒时间
 */
async function checkReminders() {
  if (!hasNotificationPermission()) return;

  const habits = await getActiveHabits();
  const today = getToday();
  const now = getCurrentTime();

  for (const habit of habits) {
    if (!habit.reminderEnabled || !habit.reminderTime) continue;

    // 检查是否已触发过
    const triggerKey = `${habit.id}_${today}_${habit.reminderTime}`;
    if (triggeredToday.has(triggerKey)) continue;

    // 今天是否已打卡
    const record = await getRecordByHabitAndDate(habit.id, today);
    if (record?.completed) continue; // 已打卡，不提醒

    // 时间匹配（±1 分钟内）
    if (isTimeMatch(now, habit.reminderTime)) {
      triggeredToday.add(triggerKey);
      sendNotification(habit);
    }
  }
}

/**
 * 判断当前时间是否匹配提醒时间（±1 分钟）
 */
function isTimeMatch(now, target) {
  const cmp = compareTime(now, target);
  // 简单匹配：当前时间 >= 目标时间，且差距在 1 分钟内
  if (cmp < 0) return false;

  const [nowH, nowM] = now.split(':').map(Number);
  const [tgtH, tgtM] = target.split(':').map(Number);
  const nowMinutes = nowH * 60 + nowM;
  const tgtMinutes = tgtH * 60 + tgtM;

  return (nowMinutes - tgtMinutes) >= 0 && (nowMinutes - tgtMinutes) <= 1;
}

/**
 * 发送浏览器通知
 */
function sendNotification(habit) {
  if (!hasNotificationPermission()) return;

  const title = '🔔 自律打卡';
  const body = `${habit.icon} ${habit.name}${habit.targetValue ? ' — ' + habit.targetValue : ''}\n该打卡了！坚持就是胜利`;

  const notification = new Notification(title, {
    body,
    icon: '/assets/icons/icon-192.png',
    badge: '/assets/icons/icon-96.png',
    tag: `habit_${habit.id}`,
    requireInteraction: true,
    vibrate: [200, 100, 200]
  });

  notification.onclick = () => {
    window.focus();
    // 切换到今日页面
    window.location.hash = '#/';
    notification.close();
  };

  // 5 秒后自动关闭
  setTimeout(() => notification.close(), 5000);
}

/**
 * 为特定习惯发送测试提醒
 */
export function sendTestReminder(habit) {
  const triggerKey = `test_${habit.id}_${Date.now()}`;
  triggeredToday.add(triggerKey);
  sendNotification(habit);
}
