// ===== 设置页 =====

import { getSetting, setSetting, getAllSettings } from '../db/settingsStore.js';
import { getAll, clearStore } from '../db/database.js';
import { showToast } from '../components/Toast.js';
import { applyTheme } from '../app.js';

let container = null;

export async function initSettingsView(el) {
  container = el;
  await render();
}

export function destroy() {
  container = null;
}

async function render() {
  if (!container) return;

  const theme = (await getSetting('theme')) || 'system';

  container.innerHTML = `
    <div class="settings-section">
      <h3>外观</h3>
      <div class="settings-item" id="themeLight">
        <span class="si-label">☀️ 浅色模式</span>
        <span class="si-value">${theme === 'light' ? '✓' : ''}</span>
      </div>
      <div class="settings-item" id="themeDark">
        <span class="si-label">🌙 深色模式</span>
        <span class="si-value">${theme === 'dark' ? '✓' : ''}</span>
      </div>
      <div class="settings-item" id="themeSystem">
        <span class="si-label">💻 跟随系统</span>
        <span class="si-value">${theme === 'system' ? '✓' : ''}</span>
      </div>
    </div>

    <div class="settings-section">
      <h3>数据</h3>
      <div class="settings-item" id="btnExport">
        <span class="si-label">📤 导出数据</span>
        <span class="si-value">JSON</span>
      </div>
      <div class="settings-item" id="btnImport">
        <span class="si-label">📥 导入数据</span>
        <span class="si-value">JSON</span>
      </div>
      <input type="file" id="importFile" accept=".json" style="display:none;">
      <div class="settings-item" id="btnReset" style="color:var(--danger);">
        <span class="si-label">🗑 清空所有数据</span>
      </div>
    </div>

    <div class="settings-section">
      <h3>关于</h3>
      <div class="settings-item">
        <span class="si-label">自律打卡</span>
        <span class="si-value">v1.0.0</span>
      </div>
      <div class="settings-item">
        <span class="si-label">数据存储</span>
        <span class="si-value">仅限本地</span>
      </div>
    </div>
  `;

  // 主题切换
  document.getElementById('themeLight')?.addEventListener('click', () => setTheme('light'));
  document.getElementById('themeDark')?.addEventListener('click', () => setTheme('dark'));
  document.getElementById('themeSystem')?.addEventListener('click', () => setTheme('system'));

  // 导出
  document.getElementById('btnExport')?.addEventListener('click', exportData);

  // 导入
  document.getElementById('btnImport')?.addEventListener('click', () => {
    document.getElementById('importFile')?.click();
  });
  document.getElementById('importFile')?.addEventListener('change', importData);

  // 重置
  document.getElementById('btnReset')?.addEventListener('click', resetData);
}

async function setTheme(theme) {
  await setSetting('theme', theme);
  applyTheme(theme);
  showToast(theme === 'light' ? '已切换为浅色模式' : theme === 'dark' ? '已切换为深色模式' : '已切换为跟随系统', 'success');
  render();
}

async function exportData() {
  try {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      habits: await getAll('habits'),
      records: await getAll('records'),
      goals: await getAll('goals'),
      achievements: await getAll('achievements'),
      settings: await getAllSettings()
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `自律打卡_备份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();

    URL.revokeObjectURL(url);
    showToast('数据已导出 ✓', 'success');
  } catch (err) {
    console.error('Export failed:', err);
    showToast('导出失败', 'warning');
  }
}

async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!data.habits || !data.records) {
      showToast('无效的备份文件', 'warning');
      return;
    }

    // 导入数据
    for (const habit of data.habits) {
      const { add } = await import('../db/database.js');
      try { await add('habits', habit); } catch (e) { /* 跳过重复 */ }
    }
    for (const record of data.records) {
      const { add } = await import('../db/database.js');
      try { await add('records', record); } catch (e) { /* 跳过重复 */ }
    }
    if (data.goals) {
      for (const goal of data.goals) {
        const { add } = await import('../db/database.js');
        try { await add('goals', goal); } catch (e) { /* 跳过重复 */ }
      }
    }
    if (data.settings) {
      for (const [key, value] of Object.entries(data.settings)) {
        await setSetting(key, value);
      }
    }

    showToast('数据已导入 ✓，请刷新页面', 'success');
    setTimeout(() => window.location.reload(), 1500);
  } catch (err) {
    console.error('Import failed:', err);
    showToast('导入失败，文件格式错误', 'warning');
  }
}

async function resetData() {
  const { showModal } = await import('../components/Modal.js');
  const modal = showModal({
    title: '⚠️ 确认清空',
    content: '<p style="text-align:center;color:var(--text-secondary);padding:8px 0;">这将删除所有习惯和打卡记录，此操作不可恢复！</p>',
    actions: [
      { text: '取消', type: 'ghost', onClick() { modal.close(); } },
      {
        text: '确认清空', type: 'danger', onClick: async () => {
          await clearStore('habits');
          await clearStore('records');
          await clearStore('goals');
          await clearStore('settings');
          modal.close();
          showToast('所有数据已清空', 'warning');
          setTimeout(() => window.location.reload(), 1000);
        }
      }
    ]
  });
}
