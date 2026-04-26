const https = require('https');
const fs = require('fs');
const path = require('path');

const options = {
    key: fs.readFileSync(path.join(__dirname, 'localhost+2-key.pem')),  // изменено
    cert: fs.readFileSync(path.join(__dirname, 'localhost+2.pem'))      // изменено
};

const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.css': 'text/css',
    '.txt': 'text/plain'
};

const server = https.createServer(options, (req, res) => {
    let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
    
    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = mimeTypes[extname] || 'application/octet-stream';
    
    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404);
                res.end('404 - Файл не найден');
            } else {
                res.writeHead(500);
                res.end('500 - Внутренняя ошибка сервера');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`
    ╔═══════════════════════════════════════════════════════╗
    ║           PWA Приложение запущено на HTTPS            ║
    ╠═══════════════════════════════════════════════════════╣
    ║  Адрес: https://localhost:${PORT}                       ║
    ║  Режим: App Shell + Service Worker                    ║
    ║  Статус: 🔒 Защищённое соединение                      ║
    ╚═══════════════════════════════════════════════════════╝
    `);
});