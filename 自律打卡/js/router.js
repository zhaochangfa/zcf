// ===== Hash 路由 =====

let currentView = null;
let contentArea = null;

// 视图模块注册
const views = {};

/**
 * 注册视图
 */
export function registerView(hash, viewModule) {
  views[hash] = viewModule;
}

/**
 * 初始化路由
 */
export function initRouter(container) {
  contentArea = container;

  // 监听 hash 变化
  window.addEventListener('hashchange', () => navigateTo(getCurrentHash()));

  // 初始导航
  if (!window.location.hash || !views[window.location.hash]) {
    window.location.hash = '#/';
  } else {
    navigateTo(window.location.hash);
  }
}

/**
 * 获取当前 hash
 */
export function getCurrentHash() {
  return window.location.hash || '#/';
}

/**
 * 导航到指定 hash
 */
export async function navigateTo(hash) {
  // 销毁当前视图
  if (currentView && currentView.destroy) {
    currentView.destroy();
  }
  currentView = null;

  // 清空内容区
  if (contentArea) {
    contentArea.innerHTML = '';
  }

  // 更新底部导航高亮
  updateNavActive(hash);

  // 更新 FAB 显示
  updateFAB(hash);

  // 加载新视图
  const view = views[hash];
  if (view?.init) {
    currentView = view;
    await view.init(contentArea);
  }
}

/**
 * 更新底部导航高亮
 */
function updateNavActive(hash) {
  document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
    const itemHash = item.getAttribute('data-hash');
    if (itemHash === hash) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
}

/**
 * 更新 FAB 显示
 */
function updateFAB(hash) {
  const fab = document.getElementById('fabAdd');
  if (!fab) return;
  if (hash === '#/') {
    fab.classList.remove('hidden');
  } else {
    fab.classList.add('hidden');
  }
}

/**
 * 导航到指定页
 */
export function goTo(hash) {
  window.location.hash = hash;
}
