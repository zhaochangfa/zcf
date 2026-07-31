// ===== Service Worker 鈥?Cache-First 绛栫暐 =====

const CACHE_NAME = 'zilv-daka-v1';

// 闇€瑕侀缂撳瓨鐨勯潤鎬佽祫婧?const PRECACHE_URLS = [
  './',
  './index.html',
  'manifest.json',
  'css/theme.css',
  'css/reset.css',
  'css/layout.css',
  'css/components.css',
  'js/app.js',
  'js/router.js',
  'js/db/database.js',
  'js/db/habitStore.js',
  'js/db/recordStore.js',
  'js/db/goalStore.js',
  'js/db/settingsStore.js',
  'js/services/checkinService.js',
  'js/services/streakService.js',
  'js/services/statsService.js',
  'js/services/goalService.js',
  'js/services/achievementService.js',
  'js/services/reminderService.js',
  'js/views/todayView.js',
  'js/views/statsView.js',
  'js/views/goalsView.js',
  'js/views/categoriesView.js',
  'js/views/settingsView.js',
  'js/components/HabitCard.js',
  'js/components/ProgressBar.js',
  'js/components/CalendarHeatmap.js',
  'js/components/TrendChart.js',
  'js/components/BarChart.js',
  'js/components/AchievementBadge.js',
  'js/components/Modal.js',
  'js/components/Toast.js',
  'js/utils/date.js',
  'js/utils/eventBus.js',
  'js/utils/export.js',
  'assets/icons/icon-48.png',
  'assets/icons/icon-72.png',
  'assets/icons/icon-96.png',
  'assets/icons/icon-128.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

// ===== Install =====
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('SW: Precaching...');
        return cache.addAll(PRECACHE_URLS).catch(err => {
          // 閮ㄥ垎璧勬簮鍙兘灏氭湭鍒涘缓锛屼笉闃诲瀹夎
          console.warn('SW: Some precache urls failed, continuing.', err.message);
        });
      })
      .then(() => self.skipWaiting())
  );
});

// ===== Activate =====
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// ===== Fetch =====
self.addEventListener('fetch', (event) => {
  // 鍙鐞?GET 璇锋眰
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        // 缂撳瓨鍛戒腑
        return cached;
      }

      // 缃戠粶璇锋眰骞剁紦瀛?      return fetch(event.request).then(response => {
        // 鍙紦瀛樻垚鍔熺殑鍝嶅簲
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }

        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseToCache);
        });

        return response;
      }).catch(() => {
        // 绂荤嚎鏃跺 HTML 璇锋眰杩斿洖缂撳瓨鐨?index.html锛圫PA 鍥為€€锛?        if (event.request.headers.get('accept')?.includes('text/html')) {
          return caches.match('./index.html');
        }
        // 鍏朵粬璧勬簮杩斿洖绠€鍗曠绾垮搷搴?        return new Response('Offline', { status: 503 });
      });
    })
  );
});
