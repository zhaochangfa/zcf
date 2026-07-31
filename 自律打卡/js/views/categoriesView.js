// ===== 分类管理 + 时间线 =====

import { getActiveHabits, getHabitsByCategory, getUncategorizedHabits, updateHabit } from '../db/habitStore.js';
import { getAllCheckinStatus } from '../services/checkinService.js';
import { createHabitCard } from '../components/HabitCard.js';
import { showToast } from '../components/Toast.js';
import { eventBus } from '../utils/eventBus.js';
import { getToday } from '../utils/date.js';

const DEFAULT_CATEGORIES = [
  { id: 1, name: '☀️ 晨间习惯', timeSlot: 'morning', icon: '☀️', color: '#f97316' },
  { id: 2, name: '🌤 午间习惯', timeSlot: 'afternoon', icon: '🌤', color: '#0ea5e9' },
  { id: 3, name: '🌙 晚间习惯', timeSlot: 'evening', icon: '🌙', color: '#7c3aed' },
  { id: 4, name: '📌 其他', timeSlot: 'custom', icon: '📌', color: '#64748b' },
];

let container = null;
let checkinActive = false;

function onCheckinStart() { checkinActive = true; }
function onCheckinEnd() { checkinActive = false; render(); }
function safeRender() { if (!checkinActive) render(); }

export async function initCategoriesView(el) {
  container = el;
  eventBus.on('checkin:start', onCheckinStart);
  eventBus.on('checkin:end', onCheckinEnd);
  eventBus.on('checkin:changed', safeRender);
  eventBus.on('habit:edit', onHabitEdit);
  await render();
}

function onHabitEdit({ habit }) {
  // 切换到今日页面（编辑弹窗在那里）
  window.location.hash = '#/';
  setTimeout(() => eventBus.emit('habit:edit', { habit }), 300);
}

export function destroy() {
  eventBus.off('checkin:changed', safeRender);
  eventBus.off('checkin:start', onCheckinStart);
  eventBus.off('checkin:end', onCheckinEnd);
  eventBus.off('habit:edit', onHabitEdit);
  container = null;
}

async function render() {
  if (!container) return;

  const statuses = await getAllCheckinStatus(getToday());

  if (statuses.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📂</div>
        <div class="empty-text">还没有习惯</div>
        <div class="empty-hint">先在「今日」页面添加习惯吧</div>
      </div>`;
    return;
  }

  let html = '';

  for (const cat of DEFAULT_CATEGORIES) {
    const items = statuses.filter(s => (s.habit.categoryId || 4) === cat.id);

    html += `
      <div class="section-group" style="margin-bottom:20px;">
        <div class="section-header">
          <span style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:20px;">${cat.icon}</span>
            ${cat.name}
            <span style="font-size:11px;color:var(--text-tertiary);">(${items.length})</span>
          </span>
        </div>
        <div class="card-list" id="cat-group-${cat.id}"></div>
      </div>`;
  }

  container.innerHTML = html;

  // 渲染每组卡片
  for (const cat of DEFAULT_CATEGORIES) {
    const groupEl = document.getElementById(`cat-group-${cat.id}`);
    if (!groupEl) continue;

    const items = statuses.filter(s => (s.habit.categoryId || 4) === cat.id);

    if (items.length === 0) {
      groupEl.innerHTML = `<div style="color:var(--text-tertiary);font-size:13px;padding:8px 0;">该时段暂无习惯</div>`;
      continue;
    }

    for (const { habit, streakInfo } of items) {
      const card = createHabitCard({ habit, streakInfo });
      groupEl.appendChild(card);
    }
  }
}
