// ============ WebSocket подключение ============
const socket = io('http://localhost:3001');

// Отслеживание статуса WebSocket
socket.on('connect', () => {
    console.log('✅ WebSocket подключён:', socket.id);
    showWebSocketStatus(true);
});

socket.on('disconnect', () => {
    console.log('❌ WebSocket отключён');
    showWebSocketStatus(false);
});

// Получение события от других клиентов
socket.on('taskAdded', (task) => {
    console.log('📨 Получена задача от другого клиента:', task);
    showFloatingNotification(`📝 Новая задача: ${task.text}`);
});

// ============ Вспомогательные функции ============
function showWebSocketStatus(connected) {
    let statusDiv = document.getElementById('ws-status');
    if (!statusDiv) {
        statusDiv = document.createElement('div');
        statusDiv.id = 'ws-status';
        statusDiv.className = 'websocket-status';
        document.body.appendChild(statusDiv);
    }
    statusDiv.className = `websocket-status ${connected ? 'connected' : 'disconnected'}`;
    statusDiv.textContent = connected ? '🔌 WebSocket: Connected' : '🔌 WebSocket: Disconnected';
}

function showFloatingNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'floating-notification';
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

// ============ Преобразование VAPID ключа ============
function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

// ВАШ ПУБЛИЧНЫЙ VAPID КЛЮЧ (замените на сгенерированный)
const VAPID_PUBLIC_KEY = 'BHXPqdKEJUt2fz9OTTSuW6-ApsYh6-sdPLmVFQjOLeckAW7ocXhBfC_T5XsMBCspYFVlbLen3e9eEDA8jO55JcE';

// ============ Push-уведомления ============
async function subscribeToPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        alert('Push-уведомления не поддерживаются в этом браузере');
        return;
    }
    
    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        });
        
        const response = await fetch('http://localhost:3001/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subscription)
        });
        
        if (response.ok) {
            console.log('✅ Подписка на push отправлена на сервер');
            return true;
        }
    } catch (err) {
        console.error('❌ Ошибка подписки на push:', err);
        alert('Ошибка подписки на уведомления: ' + err.message);
        return false;
    }
}

async function unsubscribeFromPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    
    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        
        if (subscription) {
            await fetch('http://localhost:3001/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: subscription.endpoint })
            });
            
            await subscription.unsubscribe();
            console.log('✅ Отписка от push выполнена');
        }
    } catch (err) {
        console.error('❌ Ошибка отписки:', err);
    }
}

// ============ Навигация и контент ============
const contentDiv = document.getElementById('app-content');
const homeBtn = document.getElementById('home-btn');
const aboutBtn = document.getElementById('about-btn');

function setActiveButton(activeId) {
    [homeBtn, aboutBtn].forEach(btn => {
        if (btn) btn.classList.remove('active');
    });
    const activeBtn = document.getElementById(activeId);
    if (activeBtn) activeBtn.classList.add('active');
}

async function loadContent(page) {
    try {
        contentDiv.innerHTML = '<div style="text-align:center;padding:40px;">Загрузка...</div>';
        const response = await fetch(`/content/${page}.html`);
        const html = await response.text();
        contentDiv.innerHTML = html;
        
        if (page === 'home') {
            initNotes();
        }
    } catch (err) {
        console.error('Ошибка загрузки:', err);
        contentDiv.innerHTML = '<p style="text-align:center;color:red;">Ошибка загрузки страницы</p>';
    }
}

// ============ Функционал заметок ============
function initNotes() {
    const form = document.getElementById('note-form');
    const input = document.getElementById('note-input');
    const list = document.getElementById('notes-list');
    const clearBtn = document.getElementById('clear-all');
    const statsDiv = document.getElementById('stats');
    
    if (!form) return;
    
    function loadNotes() {
        const notes = JSON.parse(localStorage.getItem('notes') || '[]');
        if (notes.length === 0) {
            list.innerHTML = '<li style="text-align:center;color:#888;padding:20px;">📭 Нет заметок</li>';
            if (statsDiv) statsDiv.innerHTML = 'Всего заметок: 0';
        } else {
            list.innerHTML = notes.map((note, index) => `
                <li style="background:white;padding:12px 15px;margin-bottom:8px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
                    <span>${escapeHtml(typeof note === 'string' ? note : note.text)}</span>
                    <button class="delete-btn" data-index="${index}" style="background:#ff4444;color:white;border:none;border-radius:5px;padding:5px 12px;cursor:pointer;">Удалить</button>
                </li>
            `).join('');
            if (statsDiv) statsDiv.innerHTML = `Всего заметок: ${notes.length}`;
        }
        
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(btn.dataset.index);
                deleteNote(index);
            });
        });
    }
    
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function addNote(text) {
        const notes = JSON.parse(localStorage.getItem('notes') || '[]');
        const newNote = { id: Date.now(), text: text, datetime: new Date().toLocaleString() };
        notes.push(newNote);
        localStorage.setItem('notes', JSON.stringify(notes));
        loadNotes();
        
        // Отправляем событие через WebSocket на сервер
        socket.emit('newTask', { text: text, id: newNote.id, datetime: newNote.datetime });
        console.log('📤 Отправлено событие newTask:', text);
    }
    
    function deleteNote(index) {
        const notes = JSON.parse(localStorage.getItem('notes') || '[]');
        notes.splice(index, 1);
        localStorage.setItem('notes', JSON.stringify(notes));
        loadNotes();
    }
    
    function clearAllNotes() {
        if (confirm('Удалить все заметки?')) {
            localStorage.setItem('notes', JSON.stringify([]));
            loadNotes();
        }
    }
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (text) {
            addNote(text);
            input.value = '';
        }
    });
    
    if (clearBtn) clearBtn.addEventListener('click', clearAllNotes);
    
    loadNotes();
}

// ============ Инициализация ============
if (homeBtn) homeBtn.addEventListener('click', () => {
    setActiveButton('home-btn');
    loadContent('home');
});

if (aboutBtn) aboutBtn.addEventListener('click', () => {
    setActiveButton('about-btn');
    loadContent('about');
});

loadContent('home');

// ============ Статус сети ============
function updateNetworkStatus() {
    const statusDiv = document.getElementById('network-status');
    if (statusDiv) {
        if (navigator.onLine) {
            statusDiv.className = 'status online';
            statusDiv.innerHTML = '✅ Онлайн';
        } else {
            statusDiv.className = 'status offline';
            statusDiv.innerHTML = '📴 Офлайн';
        }
    }
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);
updateNetworkStatus();

// ============ Регистрация Service Worker и Push-кнопки ============
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('/sw.js');
            console.log('✅ ServiceWorker зарегистрирован');
            
            const enableBtn = document.getElementById('enable-push');
            const disableBtn = document.getElementById('disable-push');
            
            if (enableBtn && disableBtn) {
                // Проверяем существующую подписку
                const subscription = await registration.pushManager.getSubscription();
                if (subscription) {
                    enableBtn.style.display = 'none';
                    disableBtn.style.display = 'inline-block';
                }
                
                enableBtn.addEventListener('click', async () => {
                    // Запрашиваем разрешение на уведомления
                    if (Notification.permission === 'denied') {
                        alert('Уведомления запрещены. Разрешите их в настройках браузера.');
                        return;
                    }
                    
                    if (Notification.permission === 'default') {
                        const permission = await Notification.requestPermission();
                        if (permission !== 'granted') {
                            alert('Необходимо разрешить уведомления.');
                            return;
                        }
                    }
                    
                    const success = await subscribeToPush();
                    if (success) {
                        enableBtn.style.display = 'none';
                        disableBtn.style.display = 'inline-block';
                    }
                });
                
                disableBtn.addEventListener('click', async () => {
                    await unsubscribeFromPush();
                    disableBtn.style.display = 'none';
                    enableBtn.style.display = 'inline-block';
                });
            }
        } catch (err) {
            console.error('❌ Ошибка регистрации ServiceWorker:', err);
        }
    });
}