// ===== 习惯打卡卡片（核心 UI 组件）=====

import { toggleCheckin } from '../services/checkinService.js';
import { showToast } from './Toast.js';
import { eventBus } from '../utils/eventBus.js';
import { getToday } from '../utils/date.js';

/**
 * 创建 HabitCard DOM 元素
 * @param {Object} params
 * @param {Object} params.habit - 习惯数据
 * @param {Object} params.streakInfo - streak 信息
 * @returns {HTMLElement}
 */
export function createHabitCard({ habit, streakInfo }) {
  const card = document.createElement('div');
  card.className = 'habit-card';

  // 断签警告（每日习惯）或今日目标日未打卡（每周习惯）
  if (streakInfo.isAtRisk || (streakInfo.type === 'weekly' && streakInfo.todayIsTarget && !streakInfo.todayDone)) {
    card.classList.add('at-risk');
  }

  // ---- 图标 ----
  const iconEl = document.createElement('div');
  iconEl.className = 'habit-icon';
  iconEl.textContent = habit.icon || '📌';
  card.appendChild(iconEl);

  // ---- 信息区 ----
  const infoEl = document.createElement('div');
  infoEl.className = 'habit-info';

  // 名称
  const nameEl = document.createElement('div');
  nameEl.className = 'habit-name';
  nameEl.textContent = habit.name;
  infoEl.appendChild(nameEl);

  // 描述行
  const metaEl = document.createElement('div');
  metaEl.className = 'habit-meta';

  // 频率描述
  if (habit.frequencyType === 'weekly') {
    const days = habit.weeklyDays || [];
    if (days.length > 0) {
      // 可选周几：显示周几标签
      const DAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'];
      const dayTags = days.map(d => DAY_SHORT[d]).join('·');
      metaEl.innerHTML = `每周${dayTags}`;
    } else {
      metaEl.innerHTML = `每周 ${habit.frequencyCount} 次`;
    }
    if (habit.targetValue) {
      metaEl.innerHTML += ` <span class="dot"></span> 每次 ${habit.targetValue}`;
    }
  } else {
    metaEl.textContent = '每天';
    if (habit.targetValue) {
      metaEl.innerHTML += ` <span class="dot"></span> ${habit.targetValue}`;
    }
  }
  infoEl.appendChild(metaEl);

  // 周几小圆点指示器（仅每周习惯有具体天数时显示）
  if (habit.frequencyType === 'weekly' && habit.weeklyDays?.length > 0 && streakInfo.dayStatuses) {
    const dotsEl = document.createElement('div');
    dotsEl.className = 'habit-meta';
    dotsEl.style.cssText = 'gap:4px;margin-top:2px;';

    const DAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'];
    for (const ds of streakInfo.dayStatuses) {
      const dot = document.createElement('span');
      dot.style.cssText = `
        display:inline-flex;align-items:center;justify-content:center;
        width:20px;height:20px;border-radius:50%;font-size:10px;font-weight:600;
        transition:all 0.2s;
        ${ds.done
          ? 'background:var(--success);color:#fff;'
          : 'background:var(--bg);color:var(--text-tertiary);'}
      `;
      dot.textContent = DAY_SHORT[ds.dayNumber];
      if (ds.date === getToday()) {
        dot.style.cssText += 'border:2px solid var(--primary);';
      }
      dotsEl.appendChild(dot);
    }
    infoEl.appendChild(dotsEl);
  }

  // 提醒标签
  if (habit.reminderEnabled && habit.reminderTime) {
    const reminderEl = document.createElement('div');
    reminderEl.className = 'reminder-tag';
    reminderEl.textContent = `⏰ ${habit.reminderTime}`;
    infoEl.appendChild(reminderEl);
  }

  card.appendChild(infoEl);

  // ---- 右侧：Streak / 进度 + 打卡按钮 ----
  const rightEl = document.createElement('div');
  rightEl.style.cssText = 'display:flex;align-items:center;gap:8px;flex-shrink:0;';

  if (streakInfo.type === 'weekly') {
    // 周频：显示本周进度
    const progressEl = document.createElement('div');
    progressEl.className = `weekly-progress${streakInfo.isComplete ? ' done' : ''}`;
    progressEl.textContent = streakInfo.isComplete
      ? `${streakInfo.weeklyCompleted}/${streakInfo.weeklyTotal} ✓`
      : `${streakInfo.weeklyCompleted}/${streakInfo.weeklyTotal}`;
    rightEl.appendChild(progressEl);
  } else {
    // 每日：显示 streak 徽章
    if (streakInfo.currentStreak > 0) {
      const streakEl = document.createElement('div');
      streakEl.className = 'streak-badge';
      streakEl.textContent = `🔥 ${streakInfo.currentStreak}`;
      if (streakInfo.isAtRisk) {
        streakEl.style.color = 'var(--warning)';
      }
      rightEl.appendChild(streakEl);
    }
  }

  // 打卡按钮
  const checkBtn = document.createElement('button');
  checkBtn.className = 'check-btn';
  checkBtn.setAttribute('aria-label', streakInfo.todayDone ? '取消打卡' : '打卡');

  if (streakInfo.todayDone) {
    checkBtn.classList.add('done');
    checkBtn.textContent = '✓';
  } else if (streakInfo.isAtRisk || (streakInfo.type === 'weekly' && streakInfo.todayIsTarget && !streakInfo.todayDone)) {
    checkBtn.classList.add('at-risk');
    checkBtn.textContent = '○';
  } else {
    checkBtn.classList.add('pending');
    checkBtn.textContent = '○';
  }

  // 点击打卡按钮 → 打卡
  checkBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    handleCheckin(habit.id, checkBtn, card, streakInfo);
  });

  rightEl.appendChild(checkBtn);
  card.appendChild(rightEl);

  // 点击卡片 → 编辑习惯
  card.addEventListener('click', (e) => {
    // 如果点击的是打卡按钮，不处理（按钮已有自己的处理器）
    if (e.target === checkBtn || checkBtn.contains(e.target)) return;
    eventBus.emit('habit:edit', { habit });
  });

  // 长按卡片 → 也打开编辑
  let longPressTimer;
  card.addEventListener('touchstart', () => {
    longPressTimer = setTimeout(() => {
      eventBus.emit('habit:edit', { habit });
    }, 600);
  });
  card.addEventListener('touchend', () => clearTimeout(longPressTimer));
  card.addEventListener('touchmove', () => clearTimeout(longPressTimer));
  card.addEventListener('touchcancel', () => clearTimeout(longPressTimer));

  return card;
}

/**
 * 处理打卡交互
 */
async function handleCheckin(habitId, checkBtn, card, currentInfo) {
  // 防止重复点击
  if (checkBtn.dataset.loading === 'true') return;
  checkBtn.dataset.loading = 'true';

  // 通知 todayView 暂停渲染，防止 DOM 被销毁
  eventBus.emit('checkin:start');

  try {
    const result = await toggleCheckin(habitId, getToday());

    // 更新按钮动画（此时 DOM 未被销毁，元素仍然有效）
    checkBtn.classList.add('pop');

    if (result.record.completed) {
      checkBtn.classList.add('done');
      checkBtn.classList.remove('pending', 'at-risk');
      checkBtn.textContent = '✓';
      card.classList.remove('at-risk');

      card.classList.add('flash');
      setTimeout(() => card.classList.remove('flash'), 600);

      showToast('已打卡 ✓', 'success', 1500);
    } else {
      checkBtn.classList.remove('done');
      checkBtn.classList.add('pending');
      checkBtn.textContent = '○';
      showToast('已取消', '', 1500);
    }

    setTimeout(() => checkBtn.classList.remove('pop'), 400);

    if (result.newAchievements?.length > 0) {
      for (const achievement of result.newAchievements) {
        showToast(`${achievement.icon} 解锁成就：${achievement.name}`, 'achievement', 3000);
      }
    }

  } catch (err) {
    console.error('Checkin failed:', err);
    showToast('打卡失败，请重试', 'warning', 2000);
  } finally {
    checkBtn.dataset.loading = 'false';
    // 打卡完成，允许 todayView 重新渲染刷新数据
    eventBus.emit('checkin:end');
  }
}
