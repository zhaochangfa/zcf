// ===== 统计页 =====

import { getWeeklyRate, getMonthlyRate, getLongestStreak, getHabitRanking, getHeatmapData, getTrendData } from '../services/statsService.js';
import { getToday, formatDate, getWeekStart, getWeekEnd, getMonthStart, getMonthEnd, getDateRange } from '../utils/date.js';
import { eventBus } from '../utils/eventBus.js';

let container = null;

export async function initStatsView(el) {
  container = el;
  eventBus.on('checkin:changed', render);
  await render();
}

export function destroy() {
  eventBus.off('checkin:changed', render);
  container = null;
}

async function render() {
  if (!container) return;

  const today = getToday();
  const now = new Date(today + 'T00:00:00');
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  // 获取数据
  const [weeklyRate, monthlyRate, longestStreak, ranking, heatmapData, trendData] = await Promise.all([
    getWeeklyRate(today),
    getMonthlyRate(today),
    getLongestStreak(),
    getHabitRanking(30),
    getHeatmapData(currentYear, currentMonth),
    getTrendData(30)
  ]);

  container.innerHTML = `
    <!-- 统计摘要卡 -->
    <div class="stat-cards">
      <div class="stat-card">
        <div class="stat-value">${weeklyRate.percent}%</div>
        <div class="stat-label">本周完成率</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${monthlyRate.percent}%</div>
        <div class="stat-label">本月完成率</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${longestStreak}天</div>
        <div class="stat-label">最长连续</div>
      </div>
    </div>

    <!-- 热力图 -->
    <div class="chart-container">
      <h3>📅 ${currentYear}年${currentMonth}月 打卡热力图</h3>
      <div class="heatmap-container" id="heatmapContainer"></div>
    </div>

    <!-- 习惯排名 -->
    <div class="chart-container">
      <h3>🏆 习惯完成率排名（近30天）</h3>
      <div id="habitRanking"></div>
    </div>

    <!-- 趋势 -->
    <div class="chart-container">
      <h3>📈 30天完成率趋势</h3>
      <canvas id="trendCanvas" width="340" height="180"></canvas>
    </div>
  `;

  // 渲染热力图
  renderHeatmap(heatmapData, currentYear, currentMonth);

  // 渲染排名
  renderRanking(ranking);

  // 渲染趋势图
  renderTrendChart(trendData);
}

function renderHeatmap(data, year, month) {
  const container = document.getElementById('heatmapContainer');
  if (!container) return;

  const monthStart = getMonthStart(new Date(year, month - 1));
  const monthEnd = getMonthEnd(new Date(year, month - 1));
  const firstDay = monthStart.getDay(); // 0=周日

  // 改为周一开始
  const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;

  const daysInMonth = monthEnd.getDate();
  const totalCells = adjustedFirstDay + daysInMonth;
  const rows = Math.ceil(totalCells / 7);

  const cellSize = 14;
  const gap = 3;
  const totalCellSize = cellSize + gap;
  const width = 7 * totalCellSize;
  const height = rows * totalCellSize + 20;

  let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;

  // 星期标签
  const weekLabels = ['一', '二', '三', '四', '五', '六', '日'];
  for (let i = 0; i < 7; i++) {
    svg += `<text x="${i * totalCellSize + cellSize/2}" y="10" text-anchor="middle" font-size="9" fill="var(--text-tertiary)">${weekLabels[i]}</text>`;
  }

  // 格子
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const index = adjustedFirstDay + d - 1;
    const col = index % 7;
    const row = Math.floor(index / 7);
    const x = col * totalCellSize;
    const y = row * totalCellSize + 14;
    const count = data[dateStr] || 0;

    let color = 'var(--heat-0)';
    if (count >= 6) color = 'var(--heat-4)';
    else if (count >= 4) color = 'var(--heat-3)';
    else if (count >= 2) color = 'var(--heat-2)';
    else if (count >= 1) color = 'var(--heat-1)';

    svg += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${color}" data-date="${dateStr}" data-count="${count}">
      <title>${dateStr}: ${count}次打卡</title>
    </rect>`;
  }

  svg += '</svg>';
  container.innerHTML = svg;
}

function renderRanking(ranking) {
  const container = document.getElementById('habitRanking');
  if (!container) return;

  if (ranking.length === 0) {
    container.innerHTML = '<div style="color:var(--text-secondary);text-align:center;padding:12px;">暂无数据</div>';
    return;
  }

  container.innerHTML = ranking.map((item, i) => `
    <div style="display:flex;align-items:center;gap:10px;padding:6px 0;">
      <span style="font-size:13px;font-weight:600;color:var(--text-secondary);min-width:18px;">${i + 1}</span>
      <span style="font-size:18px;">${item.icon}</span>
      <span style="flex:1;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.name}</span>
      <span style="font-size:13px;font-weight:600;color:var(--primary);">${item.rate}%</span>
      <div style="width:60px;height:6px;background:var(--bg);border-radius:3px;overflow:hidden;">
        <div style="height:100%;width:${item.rate}%;background:${item.color};border-radius:3px;"></div>
      </div>
    </div>
  `).join('');
}

function renderTrendChart(data) {
  const canvas = document.getElementById('trendCanvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.parentElement.clientWidth - 32;
  const height = 180;

  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const padding = { top: 10, right: 10, bottom: 30, left: 30 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // 背景
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || '#fff';
  ctx.fillRect(0, 0, width, height);

  // 网格线
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#e2e8f0';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    // Y 轴标签
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${100 - i * 25}%`, padding.left - 6, y + 4);
  }

  // 数据线
  if (data.length < 2) return;

  const stepX = chartW / (data.length - 1);
  const maxRate = 100;

  ctx.strokeStyle = '#4f46e5';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();

  data.forEach((point, i) => {
    const x = padding.left + i * stepX;
    const y = padding.top + chartH - (point.rate / maxRate) * chartH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 渐变填充
  const lastX = padding.left + (data.length - 1) * stepX;
  ctx.lineTo(lastX, padding.top + chartH);
  ctx.lineTo(padding.left, padding.top + chartH);
  ctx.closePath();

  const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartH);
  gradient.addColorStop(0, 'rgba(79, 70, 229, 0.2)');
  gradient.addColorStop(1, 'rgba(79, 70, 229, 0)');
  ctx.fillStyle = gradient;
  ctx.fill();

  // X 轴标签
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'center';
  const labelInterval = Math.max(1, Math.floor(data.length / 7));
  data.forEach((point, i) => {
    if (i % labelInterval === 0 || i === data.length - 1) {
      const x = padding.left + i * stepX;
      const label = point.date.slice(5); // MM-DD
      ctx.fillText(label, x, padding.top + chartH + 14);
    }
  });
}
