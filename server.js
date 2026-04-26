const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const webpush = require('web-push');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');

// ============ ВАШИ VAPID КЛЮЧИ (замените на сгенерированные) ============
// Запустите команду: npx web-push generate-vapid-keys
// и вставьте полученные ключи сюда:
const vapidKeys = {
    publicKey: 'BHXPqdKEJUt2fz9OTTSuW6-ApsYh6-sdPLmVFQjOLeckAW7ocXhBfC_T5XsMBCspYFVlbLen3e9eEDA8jO55JcE',   // Замените!
    privateKey: '_0mJXwQyK0qxBKGZRHF2dYI5oiz5QAgfl5Z3BBV4HpQ'   // Замените!
};

// Настройка web-push
webpush.setVapidDetails(
    'mailto:your-email@example.com',  // Замените на свой email
    vapidKeys.publicKey,
    vapidKeys.privateKey
);

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Раздача статических файлов
app.use(express.static(path.join(__dirname, './')));

// Хранилище push-подписок (в реальном приложении используйте БД)
let subscriptions = [];

// Создание HTTP сервера
const server = http.createServer(app);

// Настройка Socket.IO
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// ============ WebSocket обработчики ============
io.on('connection', (socket) => {
    console.log('🔌 Клиент подключён:', socket.id);

    // Обработка события 'newTask' от клиента
    socket.on('newTask', (task) => {
        console.log('📝 Новая задача от клиента:', task);
        
        // Рассылаем событие ВСЕМ подключённым клиентам
        io.emit('taskAdded', task);
        
        // Формируем payload для push-уведомления
        const payload = JSON.stringify({
            title: '📝 Новая задача',
            body: task.text,
            timestamp: new Date().toLocaleTimeString()
        });
        
        // Отправляем push-уведомление всем подписанным клиентам
        subscriptions.forEach((subscription, index) => {
            webpush.sendNotification(subscription, payload)
                .then(() => {
                    console.log('✅ Push-уведомление отправлено подписке', index + 1);
                })
                .catch(err => {
                    console.error('❌ Ошибка отправки push:', err);
                    // Если подписка недействительна, удаляем её
                    if (err.statusCode === 410) {
                        subscriptions = subscriptions.filter(sub => sub.endpoint !== subscription.endpoint);
                        console.log('🗑️ Удалена недействительная подписка');
                    }
                });
        });
    });
    
    socket.on('disconnect', () => {
        console.log('🔌 Клиент отключён:', socket.id);
    });
});

// ============ Эндпоинты для управления push-подписками ============

// Сохранение подписки
app.post('/subscribe', (req, res) => {
    const subscription = req.body;
    
    // Проверяем, нет ли уже такой подписки
    const exists = subscriptions.some(sub => sub.endpoint === subscription.endpoint);
    
    if (!exists) {
        subscriptions.push(subscription);
        console.log('✅ Подписка сохранена. Всего подписок:', subscriptions.length);
    } else {
        console.log('ℹ️ Подписка уже существует');
    }
    
    res.status(201).json({ 
        message: 'Подписка сохранена',
        totalSubscriptions: subscriptions.length
    });
});

// Удаление подписки
app.post('/unsubscribe', (req, res) => {
    const { endpoint } = req.body;
    const beforeCount = subscriptions.length;
    
    subscriptions = subscriptions.filter(sub => sub.endpoint !== endpoint);
    
    console.log(`🗑️ Подписка удалена. Было: ${beforeCount}, Стало: ${subscriptions.length}`);
    
    res.status(200).json({ 
        message: 'Подписка удалена',
        totalSubscriptions: subscriptions.length
    });
});

// Получение всех подписок (для отладки)
app.get('/subscriptions', (req, res) => {
    res.json({ 
        total: subscriptions.length,
        subscriptions: subscriptions.map(s => ({ endpoint: s.endpoint }))
    });
});

// Отправка тестового уведомления
app.post('/test-notification', async (req, res) => {
    const { message } = req.body;
    const payload = JSON.stringify({
        title: '🔔 Тестовое уведомление',
        body: message || 'Это тестовое push-уведомление!',
        timestamp: new Date().toLocaleTimeString()
    });
    
    let sentCount = 0;
    
    for (const subscription of subscriptions) {
        try {
            await webpush.sendNotification(subscription, payload);
            sentCount++;
        } catch (err) {
            console.error('Ошибка:', err);
        }
    }
    
    res.json({ message: `Отправлено ${sentCount} уведомлений` });
});

// ============ Запуск сервера ============
const PORT = 3001;
server.listen(PORT, () => {
    console.log(`
    ╔═══════════════════════════════════════════════════════════════╗
    ║              PWA Сервер запущен с WebSocket + Push            ║
    ╠═══════════════════════════════════════════════════════════════╣
    ║  Адрес:              http://localhost:${PORT}                    ║
    ║  WebSocket:          ws://localhost:${PORT}                      ║
    ║  VAPID Public Key:   ${vapidKeys.publicKey.substring(0, 30)}...  ║
    ║  Активных подписок:  ${subscriptions.length}                                       ║
    ╚═══════════════════════════════════════════════════════════════╝
    `);
});