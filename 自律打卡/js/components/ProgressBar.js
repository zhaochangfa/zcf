// ===== 进度条组件 =====

/**
 * 创建进度条
 * @param {Object} params
 * @param {number} params.current - 当前进度
 * @param {number} params.total - 总数
 * @param {string} [params.color] - 颜色
 * @returns {HTMLElement}
 */
export function createProgressBar({ current, total, color }) {
  const percent = Math.min(100, Math.round((current / total) * 100));
  const isComplete = current >= total;

  const wrapper = document.createElement('div');
  wrapper.className = 'progress-bar';

  const fill = document.createElement('div');
  fill.className = 'progress-fill';
  if (isComplete) fill.classList.add('complete');
  fill.style.width = `${percent}%`;
  if (color && !isComplete) {
    fill.style.background = color;
  }

  wrapper.appendChild(fill);
  return wrapper;
}
