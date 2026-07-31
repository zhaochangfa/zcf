// ===== Toast 轻提示组件 =====

let container = null;

function getContainer() {
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  return container;
}

/**
 * 显示 Toast
 * @param {string} message - 消息内容
 * @param {'success'|'warning'|'achievement'|''} type - 类型
 * @param {number} duration - 显示时长(ms)，默认 2500
 */
export function showToast(message, type = '', duration = 2500) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;

  getContainer().appendChild(el);

  setTimeout(() => {
    if (el.parentNode) {
      el.remove();
    }
  }, duration + 300); // 等动画结束再移除
}
