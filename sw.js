// Имена кэшей
const STATIC_CACHE_NAME = 'app-shell-v2';
const DYNAMIC_CACHE_NAME = 'dynamic-content-v1';

// Статические ресурсы (App Shell)
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/app.js',
    '/manifest.json',
    '/icons/favicon.ico',
    '/icons/icon-16x16.png',
    '/icons/icon-32x32.png',
    '/icons/icon-48x48.png',
    '/icons/icon-64x64.png',
    '/icons/icon-128x128.png',
    '/icons/icon-256x256.png',
    '/icons/icon-512x512.png',
    '/icons/icon-152x152.png'
];

// Установка Service Worker - кэшируем App Shell
self.addEventListener('install', event => {
    console.log('[SW] Установка App Shell...');
    event.waitUntil(
        caches.open(STATIC_CACHE_NAME)
            .then(cache => {
                console.log('[SW] Кэширование статических ресурсов...');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => {
                console.log('[SW] Кэширование завершено');
                return self.skipWaiting();
            })
            .catch(err => {
                console.error('[SW] Ошибка кэширования:', err);
            })
    );
});

// Активация Service Worker - удаляем старые кэши
self.addEventListener('activate', event => {
    console.log('[SW] Активация...');
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== STATIC_CACHE_NAME && key !== DYNAMIC_CACHE_NAME)
                    .map(key => {
                        console.log('[SW] Удаление старого кэша:', key);
                        return caches.delete(key);
                    })
            );
        }).then(() => {
            console.log('[SW] Активация завершена');
            return self.clients.claim();
        })
    );
});

// Перехват fetch-запросов с разными стратегиями
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    
    // Пропускаем запросы к другим источникам (например, к CDN chota)
    if (url.origin !== location.origin) return;
    
    // Для динамических страниц (content/*) – стратегия Network First
    if (url.pathname.startsWith('/content/')) {
        event.respondWith(
            fetch(event.request)
                .then(networkResponse => {
                    // Кэшируем свежий ответ
                    const responseClone = networkResponse.clone();
                    caches.open(DYNAMIC_CACHE_NAME).then(cache => {
                        cache.put(event.request, responseClone);
                    });
                    console.log('[SW] Динамический контент из сети:', url.pathname);
                    return networkResponse;
                })
                .catch(async () => {
                    // Если сеть недоступна, берём из кэша
                    const cachedResponse = await caches.match(event.request);
                    if (cachedResponse) {
                        console.log('[SW] Динамический контент из кэша:', url.pathname);
                        return cachedResponse;
                    }
                    // Если контента нет в кэше, возвращаем home как fallback
                    console.log('[SW] Fallback на home.html');
                    return caches.match('/content/home.html');
                })
        );
        return;
    }
    
    // Для статических ресурсов – стратегия Cache First
    event.respondWith(
        caches.match(event.request)
            .then(cachedResponse => {
                if (cachedResponse) {
                    console.log('[SW] Статика из кэша:', url.pathname);
                    return cachedResponse;
                }
                
                console.log('[SW] Статика из сети:', url.pathname);
                return fetch(event.request).then(networkResponse => {
                    if (!networkResponse || networkResponse.status !== 200) {
                        return networkResponse;
                    }
                    
                    const responseClone = networkResponse.clone();
                    caches.open(STATIC_CACHE_NAME).then(cache => {
                        cache.put(event.request, responseClone);
                    });
                    return networkResponse;
                });
            })
    );
});