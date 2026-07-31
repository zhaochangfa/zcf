// ===== 目标 + 成就页 =====

import { getAllGoalProgress } from '../services/goalService.js';
import { getAllGoals, createGoal, deleteGoal } from '../db/goalStore.js';
import { getActiveHabits } from '../db/habitStore.js';
import { getAll } from '../db/database.js';
import { createProgressBar } from '../components/ProgressBar.js';
import { showModal } from '../components/Modal.js';
import { showToast } from '../components/Toast.js';
import { eventBus } from '../utils/eventBus.js';

let container = null;

export async function initGoalsView(el) {
  container = el;
  eventBus.on('checkin:changed', render);
  eventBus.on('achievement:unlocked', render);
  await render();
}

export function destroy() {
  eventBus.off('checkin:changed', render);
  eventBus.off('achievement:unlocked', render);
  container = null;
}

async function render() {
  if (!container) return;

  const [progressList, achievements, habits] = await Promise.all([
    getAllGoalProgress(),
    getAll('achievements'),
    getActiveHabits()
  ]);

  const unlockedCount = achievements.filter(a => a.unlockedAt).length;

  container.innerHTML = `
    <!-- 目标进度 -->
    <div style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="font-size:16px;font-weight:600;">🎯 目标进度</h3>
        <button class="btn btn-primary" style="font-size:13px;padding:6px 14px;flex:none;" id="btnAddGoal">＋ 添加目标</button>
      </div>
      <div id="goalList"></div>
    </div>

    <!-- 成就徽章 -->
    <div>
      <h3 style="font-size:16px;font-weight:600;margin-bottom:4px;">🏆 成就徽章</h3>
      <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">
        已解锁 ${unlockedCount}/${achievements.length}
      </div>
      <div class="achievement-grid" id="achievementGrid"></div>
    </div>
  `;

  // 渲染目标
  renderGoals(progressList, habits);

  // 渲染成就
  renderAchievements(achievements);

  // 绑定添加目标按钮
  document.getElementById('btnAddGoal')?.addEventListener('click', () => showAddGoalModal(habits));
}

function renderGoals(progressList, habits) {
  const listEl = document.getElementById('goalList');
  if (!listEl) return;

  if (progressList.length === 0) {
    listEl.innerHTML = `
      <div style="text-align:center;color:var(--text-secondary);padding:20px;font-size:14px;">
        还没有目标<br>
        <span style="font-size:12px;">设定目标，让坚持更有方向</span>
      </div>`;
    return;
  }

  listEl.innerHTML = progressList.map(({ goal, completed, target, percent, isComplete, remaining }) => {
    const habit = goal.habitId ? habits.find(h => h.id === goal.habitId) : null;
    const icon = habit?.icon || '📊';
    const name = habit?.name || '总打卡';
    const periodLabel = goal.periodType === 'weekly' ? '本周' : '本月';

    return `
      <div class="goal-card">
        <div class="goal-header">
          <span class="goal-title">${icon} ${name} · ${periodLabel}目标</span>
          <span class="goal-count">${completed}/${target} 次</span>
        </div>
        ${createProgressBar({ current: completed, total: target }).outerHTML}
        <div class="goal-subtitle">
          ${isComplete ? '🎉 目标达成！太棒了！' : `还差 ${remaining} 次，加油！`}
        </div>
      </div>`;
  }).join('');
}

function renderAchievements(achievements) {
  const gridEl = document.getElementById('achievementGrid');
  if (!gridEl) return;

  gridEl.innerHTML = achievements.map(a => {
    const unlocked = !!a.unlockedAt;
    return `
      <div class="achievement-badge ${unlocked ? 'unlocked' : 'locked'}">
        <div class="badge-icon">${a.icon}</div>
        <div class="badge-name">${a.name}</div>
        <div class="badge-status">${unlocked ? '已解锁 🔓' : '未解锁 🔒'}</div>
      </div>`;
  }).join('');
}

function showAddGoalModal(habits) {
  const formDiv = document.createElement('div');
  formDiv.innerHTML = `
    <div class="form-group">
      <label class="form-label">关联习惯</label>
      <select class="form-input" id="goalHabit">
        <option value="">全局总打卡</option>
        ${habits.map(h => `<option value="${h.id}">${h.icon} ${h.name}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">周期</label>
      <div class="segmented" id="goalPeriod">
        <div class="seg-option active" data-value="weekly">每周</div>
        <div class="seg-option" data-value="monthly">每月</div>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">目标次数</label>
      <div class="stepper">
        <button class="step-btn" id="goalDown">−</button>
        <span class="step-value" id="goalCount">5</span>
        <button class="step-btn" id="goalUp">+</button>
      </div>
    </div>
  `;

  let goalPeriod = 'weekly';
  let goalCount = 5;

  const modal = showModal({
    title: '🎯 新建目标',
    content: formDiv,
    actions: [
      { text: '取消', type: 'ghost', onClick() { modal.close(); } },
      {
        text: '创建', type: 'primary', onClick: async () => {
          const habitId = document.getElementById('goalHabit')?.value;
          await createGoal({
            habitId: habitId ? Number(habitId) : null,
            periodType: goalPeriod,
            targetCount: goalCount
          });
          showToast('目标已创建 ✓', 'success');
          modal.close();
          render();
        }
      }
    ]
  });

  // 周期切换
  formDiv.querySelectorAll('#goalPeriod .seg-option').forEach(opt => {
    opt.addEventListener('click', () => {
      formDiv.querySelectorAll('#goalPeriod .seg-option').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      goalPeriod = opt.dataset.value;
    });
  });

  // 步进器
  formDiv.querySelector('#goalDown').addEventListener('click', () => {
    if (goalCount > 1) { goalCount--; formDiv.querySelector('#goalCount').textContent = goalCount; }
  });
  formDiv.querySelector('#goalUp').addEventListener('click', () => {
    if (goalCount < 100) { goalCount++; formDiv.querySelector('#goalCount').textContent = goalCount; }
  });
}
