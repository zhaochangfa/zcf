// ===== 极简发布订阅（< 30 行）=====

const listeners = {};

export const eventBus = {
  on(event, fn) {
    (listeners[event] || (listeners[event] = [])).push(fn);
  },

  off(event, fn) {
    const arr = listeners[event];
    if (arr) {
      const idx = arr.indexOf(fn);
      if (idx > -1) arr.splice(idx, 1);
    }
  },

  emit(event, data) {
    (listeners[event] || []).forEach(fn => fn(data));
  }
};
