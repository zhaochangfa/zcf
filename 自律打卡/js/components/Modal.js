// ===== 通用模态弹窗 =====

/**
 * 显示底部 Sheet 弹窗
 * @param {Object} options
 * @param {string} options.title - 标题
 * @param {HTMLElement|string} options.content - 内容
 * @param {Array<{text:string, type:string, onClick:Function}>} options.actions - 底部按钮
 * @param {Function} options.onClose - 关闭回调
 * @returns {{ close: Function, overlay: HTMLElement }}
 */
export function showModal({ title, content, actions = [], onClose }) {
  // 遮罩
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  // Sheet
  const sheet = document.createElement('div');
  sheet.className = 'modal-sheet';

  // 标题
  if (title) {
    const h2 = document.createElement('h2');
    h2.textContent = title;
    sheet.appendChild(h2);
  }

  // 内容
  if (typeof content === 'string') {
    const div = document.createElement('div');
    div.innerHTML = content;
    sheet.appendChild(div);
  } else if (content instanceof HTMLElement) {
    sheet.appendChild(content);
  }

  // 按钮
  if (actions.length > 0) {
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'form-actions';

    for (const action of actions) {
      const btn = document.createElement('button');
      btn.className = `btn ${action.type === 'primary' ? 'btn-primary' : action.type === 'danger' ? 'btn-danger' : 'btn-ghost'}`;
      btn.textContent = action.text;
      btn.addEventListener('click', (e) => {
        action.onClick?.(e);
      });
      actionsDiv.appendChild(btn);
    }

    sheet.appendChild(actionsDiv);
  }

  overlay.appendChild(sheet);
  document.body.appendChild(overlay);

  // 点击遮罩关闭
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      close();
    }
  });

  function close() {
    if (overlay.parentNode) {
      overlay.remove();
    }
    onClose?.();
  }

  return { close, overlay, sheet };
}

/**
 * 显示确认弹窗
 */
export function showConfirm({ title, message, confirmText = '确认', cancelText = '取消', onConfirm, onCancel, danger = false }) {
  let modalRef;
  const modalInstance = showModal({
    title,
    content: message ? `<p style="text-align:center;color:var(--text-secondary);padding:8px 0;">${message}</p>` : '',
    actions: [
      {
        text: cancelText,
        type: 'ghost',
        onClick() { modalRef.close(); onCancel?.(); }
      },
      {
        text: confirmText,
        type: danger ? 'danger' : 'primary',
        onClick() { modalRef.close(); onConfirm?.(); }
      }
    ]
  });
  modalRef = modalInstance;
  return modalInstance;
}
