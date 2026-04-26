// Имя кэша (обновлено для новой версии)
const CACHE_NAME = 'notes-cache-v2';

// Список файлов для кэширования (включая иконки и манифест)
const ASSETS = [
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

// Установка Service Worker - кэшируем ресурсы
self.addEventListener('install', event => {
    console.log('[SW] Установка...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('[SW] Кэширование ресурсов...');
                return cache.addAll(ASSETS);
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
                keys.filter(key => key !== CACHE_NAME)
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

// Перехват fetch-запросов - стратегия "кэш с падением на сеть"
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                if (response) {
                    console.log('[SW] Из кэша:', event.request.url);
                    return response;
                }
                
                console.log('[SW] Из сети:', event.request.url);
                return fetch(event.request).then(networkResponse => {
                    if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                        return networkResponse;
                    }
                    
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, responseToCache);
                    });
                    
                    return networkResponse;
                }).catch(() => {
                    console.log('[SW] Офлайн, ресурс не найден в кэше:', event.request.url);
                    if (event.request.headers.get('accept').includes('text/html')) {
                        return new Response(
                            '<html><body style="font-family: Arial; text-align: center; padding: 50px;"><h1>🔌 Нет соединения</h1><p>Страница недоступна офлайн. Проверьте подключение к интернету.</p><button onclick="location.reload()">Обновить</button></body></html>',
                            { headers: { 'Content-Type': 'text/html' } }
                        );
                    }
                });
            })
    );
});