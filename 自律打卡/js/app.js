// ===== 应用入口 =====

import { openDB } from './db/database.js';
import { initRouter, registerView, goTo } from './router.js';
import { eventBus } from './utils/eventBus.js';
import { formatDateCN, getToday } from './utils/date.js';
import { initTodayView } from './views/todayView.js';
import { initStatsView } from './views/statsView.js';
import { initGoalsView } from './views/goalsView.js';
import { initSettingsView } from './views/settingsView.js';
import { initCategoriesView } from './views/categoriesView.js';

// ===== 初始化 =====
async function init() {
  try {
    // 1. 初始化数据库
    await openDB();
    console.log('✅ IndexedDB initialized');

    // 2. 初始化成就（如果首次运行）
    await initAchievements();

    // 3. 应用主题
    applyTheme();

    // 4. 注册所有视图
    registerView('#/', { init: initTodayView });
    registerView('#/stats', { init: initStatsView });
    registerView('#/goals', { init: initGoalsView });
    registerView('#/categories', { init: initCategoriesView });
    registerView('#/settings', { init: initSettingsView });

    // 5. 初始路由
    const contentArea = document.getElementById('contentArea');
    initRouter(contentArea);

    // 6. 绑定导航点击事件
    document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const hash = item.getAttribute('data-hash');
        if (hash) window.location.hash = hash;
      });
    });

    // 7. 绑定 FAB（添加习惯按钮）
    const fab = document.getElementById('fabAdd');
    if (fab) {
      fab.addEventListener('click', () => {
        eventBus.emit('fab:add-habit');
      });
    }

    // 8. 更新顶部日期
    updateTopBar();

    // 9. 注册 Service Worker
    registerSW();

    console.log('✅ App initialized');
  } catch (err) {
    console.error('❌ App initialization failed:', err);
  }
}

// ===== Service Worker 注册 =====
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('✅ SW registered:', reg.scope))
      .catch(err => console.log('SW registration failed:', err));
  }
}

// ===== 主题 =====
export function applyTheme(theme) {
  if (!theme) {
    // 从数据库读取
    import('./db/settingsStore.js').then(({ getSetting }) => {
      getSetting('theme').then(t => {
        applyThemeClass(t || 'system');
      });
    });
    return;
  }

  applyThemeClass(theme);
}

function applyThemeClass(theme) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');

  if (theme === 'system') {
    // 跟随系统，通过 CSS media query 处理
  } else {
    root.classList.add(theme);
  }
}

// ===== 初始化成就预设 =====
async function initAchievements() {
  const { getAll, add } = await import('./db/database.js');

  const existing = await getAll('achievements');
  if (existing.length > 0) return; // 已初始化

  const presets = [
    { code: 'first_checkin', name: '初次打卡', description: '完成第一次打卡', icon: '🎉', conditionType: 'first', conditionThreshold: 1, unlockedAt: null },
    { code: 'streak_7', name: '一周坚持', description: '某个习惯连续坚持7天', icon: '🔥', conditionType: 'streak', conditionThreshold: 7, unlockedAt: null },
    { code: 'streak_30', name: '月度达人', description: '某个习惯连续坚持30天', icon: '🔥🏆', conditionType: 'streak', conditionThreshold: 30, unlockedAt: null },
    { code: 'total_50', name: '50次打卡', description: '累计完成50次打卡', icon: '⭐', conditionType: 'total_checkins', conditionThreshold: 50, unlockedAt: null },
    { code: 'total_100', name: '百次达人', description: '累计完成100次打卡', icon: '🌟', conditionType: 'total_checkins', conditionThreshold: 100, unlockedAt: null },
    { code: 'perfect_week', name: '完美一周', description: '本周所有每日习惯全部完成', icon: '💯', conditionType: 'perfect_week', conditionThreshold: 1, unlockedAt: null },
  ];

  for (const preset of presets) {
    await add('achievements', preset);
  }
  console.log('✅ Achievements initialized');
}

// ===== 更新顶部栏 =====
export function updateTopBar() {
  const title = document.getElementById('topTitle');
  const extra = document.getElementById('topExtra');
  if (title) title.textContent = '自律打卡';
  if (extra) extra.innerHTML = `<span class="top-date">${formatDateCN(getToday())}</span>`;
}

// ===== 启动 =====
document.addEventListener('DOMContentLoaded', init);
