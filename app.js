// Элементы DOM
const form = document.getElementById('note-form');
const input = document.getElementById('note-input');
const list = document.getElementById('notes-list');
const clearBtn = document.getElementById('clear-all');
const statusDiv = document.getElementById('network-status');

// Загрузка заметок из localStorage при старте
function loadNotes() {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    if (notes.length === 0) {
        list.innerHTML = '<li style="text-align: center; color: #888;">📭 Нет заметок. Добавьте первую!</li>';
    } else {
        list.innerHTML = notes.map((note, index) => `
            <li>
                <span>${escapeHtml(note)}</span>
                <button class="delete-btn" data-index="${index}">Удалить</button>
            </li>
        `).join('');
    }
    
    // Добавляем обработчики для кнопок удаления
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(btn.dataset.index);
            deleteNote(index);
        });
    });
}

// Функция для экранирования HTML (безопасность)
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Сохранение заметки
function addNote(text) {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    notes.push(text);
    localStorage.setItem('notes', JSON.stringify(notes));
    loadNotes();
}

// Удаление заметки
function deleteNote(index) {
    const notes = JSON.parse(localStorage.getItem('notes') || '[]');
    notes.splice(index, 1);
    localStorage.setItem('notes', JSON.stringify(notes));
    loadNotes();
}

// Очистка всех заметок
function clearAllNotes() {
    if (confirm('Удалить все заметки?')) {
        localStorage.setItem('notes', JSON.stringify([]));
        loadNotes();
    }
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

// Обработка отправки формы
form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) {
        addNote(text);
        input.value = '';
    }
});

// Обработчик кнопки очистки
clearBtn.addEventListener('click', clearAllNotes);

// Следим за изменением статуса сети
window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

// Первоначальная загрузка
loadNotes();
updateNetworkStatus();

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('/sw.js');
            console.log('ServiceWorker зарегистрирован. Scope:', registration.scope);
            
            // Проверяем, нужно ли обновление
            registration.onupdatefound = () => {
                const installingWorker = registration.installing;
                if (installingWorker) {
                    installingWorker.onstatechange = () => {
                        if (installingWorker.state === 'installed') {
                            if (navigator.serviceWorker.controller) {
                                console.log('Новая версия готова! Обновите страницу.');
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