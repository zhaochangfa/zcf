// ===== 今日打卡主页 =====

import { getActiveHabits } from '../db/habitStore.js';
import { getAllCheckinStatus, toggleCheckin } from '../services/checkinService.js';
import { createHabitCard } from '../components/HabitCard.js';
import { showModal } from '../components/Modal.js';
import { showToast } from '../components/Toast.js';
import { eventBus } from '../utils/eventBus.js';
import { getToday, formatDateCN } from '../utils/date.js';
import { requestNotificationPermission } from '../services/reminderService.js';

const ICONS = ['📖', '🏃', '🧘', '💧', '🚴', '💆', '🏋️', '🎸', '📝', '🍎', '😴', '🌱', '🎯', '💪', '📚', '🖊️', '🎨', '🧹', '💤', '☀️', '🏊', '🎵', '💻', '📱'];
const COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed'];

let container = null;
let unsubscribeEvents = null;

export async function initTodayView(el) {
  container = el;

  // 首次使用：初始化预设习惯
  await initPresets();

  await render();

  // 打卡期间暂停渲染，防止 DOM 被销毁导致操作失效
  let checkinActive = false;

  unsubscribeEvents = () => {
    eventBus.off('checkin:changed', onCheckinChanged);
    eventBus.off('fab:add-habit', onFabClick);
    eventBus.off('checkin:start', onCheckinStart);
    eventBus.off('checkin:end', onCheckinEnd);
    eventBus.off('habit:edit', onHabitEdit);
  };

  eventBus.on('checkin:changed', onCheckinChanged);
  eventBus.on('fab:add-habit', onFabClick);
  eventBus.on('checkin:start', () => { checkinActive = true; });
  eventBus.on('checkin:end', () => { checkinActive = false; render(); });
  eventBus.on('habit:edit', onHabitEdit);

  function onCheckinChanged() {
    if (!checkinActive) {
      render();
    }
  }
}

function onFabClick() {
  showAddHabitModal();
}

function onHabitEdit({ habit }) {
  showAddHabitModal(habit);
}

/**
 * 首次使用时初始化预设习惯
 */
async function initPresets() {
  try {
    const { getActiveHabits, createHabit } = await import('../db/habitStore.js');
    const { getSetting, setSetting } = await import('../db/settingsStore.js');

    const existing = await getActiveHabits();
    if (existing.length > 0) return; // 已有习惯，跳过

    const presetDone = await getSetting('presets_initialized');
    if (presetDone) return;

    const presets = [
      { name: '读书', icon: '📖', color: '#4f46e5', frequencyType: 'daily', frequencyCount: 1, targetValue: '20分钟', reminderTime: '21:00', reminderEnabled: true, categoryId: 3 },
      { name: '运动', icon: '🏃', color: '#f97316', frequencyType: 'weekly', frequencyCount: 3, weeklyDays: [1, 3, 5], targetValue: '30分钟', reminderTime: '18:00', reminderEnabled: true, categoryId: 2 },
      { name: '早睡', icon: '😴', color: '#7c3aed', frequencyType: 'daily', frequencyCount: 1, targetValue: null, reminderTime: '22:30', reminderEnabled: true, categoryId: 3 },
      { name: '喝水', icon: '💧', color: '#0891b2', frequencyType: 'daily', frequencyCount: 1, targetValue: '8杯', reminderTime: null, reminderEnabled: false, categoryId: 1 },
      { name: '敷面膜', icon: '💆', color: '#d97706', frequencyType: 'weekly', frequencyCount: 2, weeklyDays: [3, 6], targetValue: null, reminderTime: '20:30', reminderEnabled: true, categoryId: 3 },
    ];

    for (const p of presets) {
      await createHabit(p);
    }

    await setSetting('presets_initialized', true);
    console.log('✅ Preset habits created');
  } catch (e) {
    console.warn('Preset creation skipped:', e.message);
  }
}

export function destroy() {
  if (unsubscribeEvents) {
    unsubscribeEvents();
    unsubscribeEvents = null;
  }
  container = null;
}

/**
 * 渲染今日页面
 */
async function render() {
  if (!container) return;

  const statuses = await getAllCheckinStatus(getToday());
  const today = getToday();

  if (statuses.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <div class="empty-text">还没有习惯</div>
        <div class="empty-hint">点击右下角 ＋ 添加你的第一个习惯吧</div>
      </div>`;
    return;
  }

  // 分组：按分类 ID
  const groups = groupByCategory(statuses);

  let html = '';

  // 本周总结
  const todayDone = statuses.filter(s => s.streakInfo.todayDone).length;
  html += `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
      <div>
        <div style="font-size:20px;font-weight:700;">${formatDateCN(today)}</div>
        <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">
          今日完成 ${todayDone}/${statuses.length} 项
        </div>
      </div>
      <div style="position:relative;width:52px;height:52px;">
        <svg width="52" height="52" viewBox="0 0 52 52">
          <circle cx="26" cy="26" r="22" fill="none" stroke="var(--border)" stroke-width="4"/>
          <circle cx="26" cy="26" r="22" fill="none" stroke="var(--success)" stroke-width="4"
            stroke-dasharray="${todayDone / statuses.length * 138} 138"
            stroke-linecap="round" transform="rotate(-90 26 26)"
            style="transition: stroke-dasharray 0.5s ease;"/>
        </svg>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;">
          ${Math.round(todayDone / statuses.length * 100)}%
        </div>
      </div>
    </div>`;

  // 渲染分组
  for (const [categoryName, items] of Object.entries(groups)) {
    html += `<div class="section-group">`;
    html += `<div class="section-header"><span>${categoryName}</span></div>`;
    html += `<div class="card-list" id="group-${sanitizeId(categoryName)}"></div>`;
    html += `</div>`;
  }

  container.innerHTML = html;

  // 渲染卡片
  for (const [categoryName, items] of Object.entries(groups)) {
    const groupEl = document.getElementById(`group-${sanitizeId(categoryName)}`);
    if (!groupEl) continue;

    for (const { habit, streakInfo } of items) {
      const card = createHabitCard({ habit, streakInfo });
      groupEl.appendChild(card);
    }
  }
}

/**
 * 按分类分组
 */
function groupByCategory(statuses) {
  const groups = {};
  const categoryNames = {
    '1': '☀️ 晨间习惯',
    '2': '🌤 午间习惯',
    '3': '🌙 晚间习惯',
    '4': '📌 其他习惯'
  };

  for (const { habit, streakInfo } of statuses) {
    const catId = habit.categoryId || '4';
    const catName = categoryNames[String(catId)] || '📌 其他习惯';

    if (!groups[catName]) groups[catName] = [];
    groups[catName].push({ habit, streakInfo });
  }

  return groups;
}

function sanitizeId(str) {
  return str.replace(/[^a-zA-Z0-9一-龥]/g, '-');
}

/**
 * 显示添加习惯弹窗
 */
function showAddHabitModal(editHabit = null) {
  const isEdit = !!editHabit;

  const formDiv = document.createElement('div');

  // 名称
  formDiv.innerHTML = `
    <div class="form-group">
      <label class="form-label">名称 *</label>
      <input class="form-input" id="habitName" placeholder="例如：读书" value="${isEdit ? editHabit.name : ''}">
    </div>

    <div class="form-group">
      <label class="form-label">图标</label>
      <div class="icon-picker" id="iconPicker"></div>
    </div>

    <div class="form-group">
      <label class="form-label">频率类型 *</label>
      <div class="segmented" id="freqType">
        <div class="seg-option ${!isEdit || editHabit.frequencyType === 'daily' ? 'active' : ''}" data-value="daily">每天</div>
        <div class="seg-option ${isEdit && editHabit.frequencyType === 'weekly' ? 'active' : ''}" data-value="weekly">每周 N 次</div>
      </div>
    </div>

    <div class="form-group" id="groupTargetValue">
      <label class="form-label">时长/数量（可选）</label>
      <input class="form-input" id="targetValue" placeholder="例如：20分钟、10公里" value="${isEdit && editHabit.targetValue ? editHabit.targetValue : ''}">
    </div>

    <div class="form-group" id="groupWeeklyDays" style="display:none">
      <label class="form-label">选择周几</label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;" id="weeklyDayToggles">
        ${(() => {
          const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
          const existingDays = isEdit && editHabit.weeklyDays ? editHabit.weeklyDays : [1, 3, 5]; // 默认一三五
          return DAYS.map((d, i) => {
            const dayNum = i + 1; // 1=Mon, ..., 6=Sat
            const sunNum = i === 6 ? 0 : i + 1; // 0=Sun, 1=Mon, ...
            const active = existingDays.includes(sunNum) ? 'active' : '';
            return `<span class="seg-option day-toggle ${active}" data-day="${sunNum}" style="flex:none;min-width:36px;cursor:pointer;">${d}</span>`;
          }).join('');
        })()}
      </div>
      <div style="font-size:11px;color:var(--text-secondary);margin-top:4px;">已选 <span id="selectedDayCount">3</span> 天</div>
    </div>

    <div class="form-group">
      <label class="form-label">提醒时间</label>
      <div style="display:flex;align-items:center;gap:12px;margin-top:4px;">
        <input type="time" class="form-input" id="reminderTime" value="${isEdit && editHabit.reminderTime ? editHabit.reminderTime : ''}" style="flex:1;">
      </div>
    </div>

    <div class="form-group">
      <label class="form-label">所属分类</label>
      <select class="form-input" id="categorySelect">
        <option value="">未分类</option>
        <option value="1" ${isEdit && editHabit.categoryId === 1 ? 'selected' : ''}>☀️ 晨间</option>
        <option value="2" ${isEdit && editHabit.categoryId === 2 ? 'selected' : ''}>🌤 午间</option>
        <option value="3" ${isEdit && editHabit.categoryId === 3 ? 'selected' : ''}>🌙 晚间</option>
      </select>
    </div>

    <div class="form-group">
      <label class="form-label">颜色标签</label>
      <div class="color-picker" id="colorPicker"></div>
    </div>
  `;

  const modal = showModal({
    title: isEdit ? '编辑习惯' : '✨ 新建习惯',
    content: formDiv,
    actions: [
      {
        text: '取消',
        type: 'ghost',
        onClick() { modal.close(); }
      },
      {
        text: isEdit ? '保存' : '✓ 创建',
        type: 'primary',
        onClick() { saveHabit(modal, isEdit, editHabit); }
      }
    ]
  });

  // 初始化图标选择器
  const iconPicker = formDiv.querySelector('#iconPicker');
  let selectedIcon = editHabit?.icon || '📖';

  ICONS.forEach(icon => {
    const opt = document.createElement('span');
    opt.className = `icon-option${icon === selectedIcon ? ' selected' : ''}`;
    opt.textContent = icon;
    opt.addEventListener('click', () => {
      iconPicker.querySelectorAll('.icon-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      selectedIcon = icon;
    });
    iconPicker.appendChild(opt);
  });

  // 颜色选择器
  const colorPicker = formDiv.querySelector('#colorPicker');
  let selectedColor = editHabit?.color || COLORS[0];

  COLORS.forEach(color => {
    const dot = document.createElement('div');
    dot.className = `color-dot${color === selectedColor ? ' selected' : ''}`;
    dot.style.backgroundColor = color;
    dot.addEventListener('click', () => {
      colorPicker.querySelectorAll('.color-dot').forEach(d => d.classList.remove('selected'));
      dot.classList.add('selected');
      selectedColor = color;
    });
    colorPicker.appendChild(dot);
  });

  // 频率类型切换
  const freqType = formDiv.querySelector('#freqType');
  const groupTargetValue = formDiv.querySelector('#groupTargetValue');
  const groupWeeklyDays = formDiv.querySelector('#groupWeeklyDays');
  let freqValue = editHabit?.frequencyType || 'daily';

  freqType.querySelectorAll('.seg-option').forEach(opt => {
    opt.addEventListener('click', () => {
      freqType.querySelectorAll('.seg-option').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      freqValue = opt.dataset.value;
      groupWeeklyDays.style.display = freqValue === 'weekly' ? 'block' : 'none';
    });
  });

  // 初始状态
  groupWeeklyDays.style.display = freqValue === 'weekly' ? 'block' : 'none';

  // 周几切换
  let selectedDays = (isEdit && editHabit.weeklyDays) ? [...editHabit.weeklyDays] : [1, 3, 5]; // 默认一三五
  const dayCounter = formDiv.querySelector('#selectedDayCount');

  formDiv.querySelectorAll('.day-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const day = parseInt(toggle.dataset.day);
      if (selectedDays.includes(day)) {
        selectedDays = selectedDays.filter(d => d !== day);
        toggle.classList.remove('active');
      } else {
        selectedDays.push(day);
        selectedDays.sort((a, b) => {
          // 周日(0)排在最后
          const aNorm = a === 0 ? 7 : a;
          const bNorm = b === 0 ? 7 : b;
          return aNorm - bNorm;
        });
        toggle.classList.add('active');
      }
      dayCounter.textContent = selectedDays.length;
    });
  });

  // 初始计数
  dayCounter.textContent = selectedDays.length;
}

async function saveHabit(modal, isEdit, editHabit) {
  const nameInput = document.getElementById('habitName');
  const reminderTimeInput = document.getElementById('reminderTime');
  const categorySelect = document.getElementById('categorySelect');

  const name = nameInput?.value?.trim();
  if (!name) {
    showToast('请输入习惯名称', 'warning');
    return;
  }

  // 获取选中的图标和颜色
  const selectedIconEl = document.querySelector('#iconPicker .icon-option.selected');
  const selectedColorEl = document.querySelector('#colorPicker .color-dot.selected');
  const activeFreqEl = document.querySelector('#freqType .seg-option.active');

  const icon = selectedIconEl?.textContent || '📌';
  const color = selectedColorEl?.style.backgroundColor || '#4f46e5';
  const frequencyType = activeFreqEl?.dataset?.value || 'daily';
  const targetValue = document.getElementById('targetValue')?.value?.trim() || null;
  const reminderTime = reminderTimeInput?.value || null;
  const categoryId = categorySelect?.value ? Number(categorySelect.value) : null;
  // 从 DOM 读取选中的周几
  const dayToggles = document.querySelectorAll('#weeklyDayToggles .day-toggle.active');
  const weeklyDays = Array.from(dayToggles).map(el => parseInt(el.dataset.day));
  const weeklyCount = weeklyDays.length || 3;

  try {
    if (isEdit) {
      const { updateHabit } = await import('../db/habitStore.js');
      await updateHabit(editHabit.id, {
        name, icon, color, frequencyType,
        frequencyCount: frequencyType === 'weekly' ? weeklyCount : 1,
        weeklyDays: frequencyType === 'weekly' ? weeklyDays : undefined,
        targetValue, reminderTime,
        reminderEnabled: !!reminderTime,
        categoryId
      });
      showToast('习惯已更新 ✓', 'success');
    } else {
      const { createHabit } = await import('../db/habitStore.js');
      await createHabit({
        name, icon, color, frequencyType,
        frequencyCount: frequencyType === 'weekly' ? weeklyCount : 1,
        weeklyDays: frequencyType === 'weekly' ? weeklyDays : undefined,
        targetValue, reminderTime,
        reminderEnabled: !!reminderTime,
        categoryId
      });
      showToast('习惯已创建 ✓', 'success');

      // 请求通知权限
      if (reminderTime) {
        requestNotificationPermission();
      }
    }

    modal.close();
    render();
  } catch (err) {
    console.error('Save habit failed:', err);
    showToast('保存失败，请重试', 'warning');
  }
}
