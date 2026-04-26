// Имя кэша (изменяйте при обновлении файлов)
const CACHE_NAME = 'notes-cache-v1';

// Список файлов для кэширования
const ASSETS = [
    '/',
    '/index.html',
    '/app.js'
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
                // Активируем сразу, без ожидания закрытия старых клиентов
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
            // Принимаем контроль над всеми клиентами
            return self.clients.claim();
        })
    );
});

// Перехват fetch-запросов - стратегия "кэш с падением на сеть"
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Если ресурс найден в кэше, возвращаем его
                if (response) {
                    console.log('[SW] Из кэша:', event.request.url);
                    return response;
                }
                
                // Иначе делаем запрос в сеть
                console.log('[SW] Из сети:', event.request.url);
                return fetch(event.request).then(networkResponse => {
                    // Проверяем, получили ли валидный ответ
                    if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                        return networkResponse;
                    }
                    
                    // Клонируем ответ для сохранения в кэш
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, responseToCache);
                    });
                    
                    return networkResponse;
                }).catch(() => {
                    // Если нет сети и ресурса в кэше, возвращаем fallback
                    console.log('[SW] Офлайн, ресурс не найден в кэше:', event.request.url);
                    // Для HTML-страниц можно вернуть специальное сообщение
                    if (event.request.headers.get('accept').includes('text/html')) {
                        return new Response(
                            '<html><body><h1>Нет соединения</h1><p>Страница недоступна офлайн. Проверьте подключение к интернету.</p></body></html>',
                            { headers: { 'Content-Type': 'text/html' } }
                        );
                    }
                });
            })
    );
});