// Элементы DOM
const contentDiv = document.getElementById('app-content');
const homeBtn = document.getElementById('home-btn');
const aboutBtn = document.getElementById('about-btn');
const statusDiv = document.getElementById('network-status');

// Переменная для отслеживания установки PWA
let deferredPrompt = null;
const installBanner = document.getElementById('install-banner');
const installBtn = document.getElementById('install-btn');

// Функция для установки активной кнопки
function setActiveButton(activeId) {
    [homeBtn, aboutBtn].forEach(btn => {
        if (btn) btn.classList.remove('active');
    });
    const activeBtn = document.getElementById(activeId);
    if (activeBtn) activeBtn.classList.add('active');
}

// Функция загрузки контента
async function loadContent(page) {
    try {
        // Показываем загрузчик
        contentDiv.innerHTML = '<div class="loader"><div class="spinner"></div><p>Загрузка...</p></div>';
        
        const response = await fetch(`/content/${page}.html`);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const html = await response.text();
        contentDiv.innerHTML = html;
        
        // Если загружена главная страница, инициализируем функционал заметок
        if (page === 'home') {
            initNotes();
        }
    } catch (err) {
        console.error('Ошибка загрузки страницы:', err);
        contentDiv.innerHTML = `
            <div class="is-center text-error" style="text-align: center; padding: 40px;">
                <h2>😔 Ошибка загрузки страницы</h2>
                <p>Проверьте подключение к интернету</p>
                <button onclick="location.reload()" style="background: #4CAF50; color: white; border: none; border-radius: 8px; padding: 10px 20px; margin-top: 15px; cursor: pointer;">Обновить</button>
            </div>
        `;
    }
}

// Инициализация функционала заметок
function initNotes() {
    const form = document.getElementById('note-form');
    const input = document.getElementById('note-input');
    const list = document.getElementById('notes-list');
    const clearBtn = document.getElementById('clear-all');
    const statsDiv = document.getElementById('stats');
    
    if (!form || !list) return;
    
    // Загрузка заметок из localStorage
    function loadNotes() {
        const notes = JSON.parse(localStorage.getItem('notes') || '[]');
        if (notes.length === 0) {
            list.innerHTML = '<li style="text-align: center; color: #888; padding: 20px;">📭 Нет заметок. Добавьте первую!</li>';
            if (statsDiv) statsDiv.innerHTML = 'Всего заметок: 0';
        } else {
            list.innerHTML = notes.map((note, index) => `
                <li style="background: white; padding: 12px 15px; margin-bottom: 8px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <span>${escapeHtml(note)}</span>
                    <button class="delete-btn" data-index="${index}" style="background: #ff4444; color: white; border: none; border-radius: 5px; padding: 5px 12px; cursor: pointer;">Удалить</button>
                </li>
            `).join('');
            if (statsDiv) statsDiv.innerHTML = `Всего заметок: ${notes.length}`;
        }
        
        // Добавляем обработчики для кнопок удаления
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
        notes.push(text);
        localStorage.setItem('notes', JSON.stringify(notes));
        loadNotes();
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
    
    // Обработчики событий
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (text) {
            addNote(text);
            input.value = '';
        }
    });
    
    if (clearBtn) {
        clearBtn.addEventListener('click', clearAllNotes);
    }
    
    // Первоначальная загрузка
    loadNotes();
}

// Обновление статуса сети
function updateNetworkStatus() {
    if (navigator.onLine) {
        statusDiv.className = 'status online';
        statusDiv.innerHTML = '✅ Онлайн';
    } else {
        statusDiv.className = 'status offline';
        statusDiv.innerHTML = '📴 Офлайн (работает из кэша)';
    }
}

// Обработчики навигации
if (homeBtn) {
    homeBtn.addEventListener('click', () => {
        setActiveButton('home-btn');
        loadContent('home');
    });
}

if (aboutBtn) {
    aboutBtn.addEventListener('click', () => {
        setActiveButton('about-btn');
        loadContent('about');
    });
}

// Следим за изменением статуса сети
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

// Обработка установки PWA
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBanner) {
        installBanner.style.display = 'flex';
    }
    console.log('beforeinstallprompt сработал - приложение можно установить');
});

if (installBtn) {
    installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log(`Результат установки: ${outcome}`);
            deferredPrompt = null;
            if (installBanner) {
                installBanner.style.display = 'none';
            }
        }
    });
}

window.addEventListener('appinstalled', () => {
    console.log('PWA установлено');
    if (installBanner) {
        installBanner.style.display = 'none';
    }
    deferredPrompt = null;
});

// Первоначальная загрузка
updateNetworkStatus();

// Загружаем главную страницу по умолчанию
loadContent('home');

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('/sw.js');
            console.log('ServiceWorker зарегистрирован. Scope:', registration.scope);
            
            registration.onupdatefound = () => {
                const installingWorker = registration.installing;
                if (installingWorker) {
                    installingWorker.onstatechange = () => {
                        if (installingWorker.state === 'installed') {
                            if (navigator.serviceWorker.controller) {
                                console.log('Новая версия готова! Обновите страницу.');
                                showUpdateNotification();
                            } else {
                                console.log('Контент закэширован для офлайн-работы');
                            }
                        }
                    };
                }
            };
        } catch (err) {
            console.error('Ошибка регистрации ServiceWorker:', err);
        }
    });
} else {
    console.warn('Service Worker не поддерживается браузером');
}

function showUpdateNotification() {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        bottom: 80px;
        right: 20px;
        background: #4CAF50;
        color: white;
        padding: 10px 20px;
        border-radius: 25px;
        font-size: 14px;
        z-index: 1000;
        cursor: pointer;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    `;
    notification.innerHTML = '🔄 Доступна новая версия! Нажмите для обновления.';
    notification.onclick = () => window.location.reload();
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 10000);
}