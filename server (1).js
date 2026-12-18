const express = require('express');
const app = express();

app.use(express.json());

const SECRET_PASSWORD = process.env.ADMIN_PASSWORD || "ROBLOX1000QW";

let logs = [];
let commandQueue = [];

const HTML_PAGE = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Roblox Live Панель (Защищено)</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: #0d1117;
      color: #c9d1d9;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      padding: 16px;
      max-width: 720px;
      margin: 0 auto;
    }
    #login-screen {
      margin-top: 15vh;
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 12px;
      padding: 24px;
      text-align: center;
    }
    #login-screen h2 { color: #f0f6fc; margin-bottom: 12px; }
    #login-screen p { font-size: 14px; color: #8b949e; margin-bottom: 16px; }
    #login-screen input {
      width: 100%;
      margin-bottom: 12px;
      text-align: center;
      font-size: 16px;
    }
    #login-screen button {
      width: 100%;
      background: #238636;
      color: #fff;
      border: none;
      font-weight: bold;
      padding: 12px;
    }
    #error-msg { color: #ff7b72; font-size: 13px; margin-top: 10px; display: none; }
    #main-panel { display: none; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #30363d;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    h1 { font-size: 20px; color: #58a6ff; }
    .header-right { display: flex; gap: 8px; align-items: center; }
    .status {
      font-size: 13px;
      padding: 4px 10px;
      border-radius: 12px;
      background: #1f6feb33;
      color: #58a6ff;
      border: 1px solid #1f6feb;
    }
    .logout-btn {
      font-size: 12px;
      padding: 4px 8px;
      background: #21262d;
      border: 1px solid #30363d;
      color: #8b949e;
    }
    .controls {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 16px;
    }
    .controls h2 { font-size: 15px; margin-bottom: 10px; color: #f0f6fc; }
    .btn-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 8px;
      margin-bottom: 10px;
    }
    button {
      background: #21262d;
      color: #c9d1d9;
      border: 1px solid #363b42;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      transition: 0.15s;
    }
    button:active { transform: scale(0.97); }
    button.danger { border-color: #f85149; color: #ff7b72; }
    button.success { border-color: #2ea043; color: #3fb950; }
    .msg-row { display: flex; gap: 8px; }
    input {
      flex: 1;
      background: #0d1117;
      border: 1px solid #30363d;
      color: #fff;
      padding: 10px;
      border-radius: 6px;
      font-size: 14px;
    }
    .console {
      background: #010409;
      border: 1px solid #30363d;
      border-radius: 10px;
      padding: 14px;
      height: 55vh;
      overflow-y: auto;
      font-family: 'Courier New', Courier, monospace;
    }
    .log-item {
      padding: 6px 0;
      border-bottom: 1px solid #161b22;
      font-size: 14px;
      line-height: 1.4;
    }
    .time { color: #8b949e; margin-right: 6px; }
    .player { color: #79c0ff; font-weight: bold; }
    .action { color: #3fb950; }
    .cmd-log { color: #d2a8ff; }
  </style>
</head>
<body>

  <div id="login-screen">
    <h2>Закрытая панель Roblox</h2>
    <p>Введите секретный пароль администратора</p>
    <input type="password" id="pass-input" placeholder="Пароль...">
    <button onclick="login()">Войти</button>
    <div id="error-msg">Неверный пароль!</div>
  </div>

  <div id="main-panel">
    <header>
      <h1>Roblox Live Монитор</h1>
      <div class="header-right">
        <span class="status" id="conn-status">Онлайн</span>
        <button class="logout-btn" onclick="logout()">Выйти</button>
      </div>
    </header>

    <div class="controls">
      <h2>Команды в игру</h2>
      <div class="btn-grid">
        <button class="success" onclick="sendCmd('speed', '50')">Скорость x3</button>
        <button onclick="sendCmd('speed', '16')">Обычная скорость</button>
        <button class="success" onclick="sendCmd('jump', '120')">Супер-прыжок</button>
        <button class="danger" onclick="sendCmd('kill', 'all')">Убить всех</button>
      </div>
      <div class="msg-row">
        <input type="text" id="chat-msg" placeholder="Сообщение на экран в игру...">
        <button class="success" onclick="sendChat()">Отправить</button>
      </div>
    </div>

    <div class="console" id="log-container">
      <div class="log-item">Ожидание событий из игры...</div>
    </div>
  </div>

  <script>
    let savedPass = localStorage.getItem('rbx_admin_pass') || '';
    let pollTimer = null;

    if (savedPass) {
      checkPassword(savedPass);
    }

    async function login() {
      const input = document.getElementById('pass-input').value.trim();
      if (!input) return;
      await checkPassword(input);
    }

    async function checkPassword(pass) {
      try {
        const res = await fetch('/events', {
          headers: { 'x-secret-key': pass }
        });
        if (res.status === 200) {
          savedPass = pass;
          localStorage.setItem('rbx_admin_pass', pass);
          document.getElementById('login-screen').style.display = 'none';
          document.getElementById('main-panel').style.display = 'block';
          document.getElementById('error-msg').style.display = 'none';
          if (!pollTimer) {
            fetchLogs();
            pollTimer = setInterval(fetchLogs, 1500);
          }
        } else {
          document.getElementById('error-msg').style.display = 'block';
          localStorage.removeItem('rbx_admin_pass');
        }
      } catch (e) {
        alert('Ошибка подключения к серверу');
      }
    }

    function logout() {
      localStorage.removeItem('rbx_admin_pass');
      savedPass = '';
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = null;
      document.getElementById('main-panel').style.display = 'none';
      document.getElementById('login-screen').style.display = 'block';
      document.getElementById('pass-input').value = '';
    }

    async function sendCmd(type, value) {
      try {
        const res = await fetch('/command', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-secret-key': savedPass
          },
          body: JSON.stringify({ type, value })
        });
        if (res.status === 401) logout();
      } catch (e) {
        alert('Ошибка отправки команды');
      }
    }

    function sendChat() {
      const input = document.getElementById('chat-msg');
      if (!input.value.trim()) return;
      sendCmd('message', input.value.trim());
      input.value = '';
    }

    async function fetchLogs() {
      if (!savedPass) return;
      try {
        const res = await fetch('/events', {
          headers: { 'x-secret-key': savedPass }
        });
        if (res.status === 401) {
          logout();
          return;
        }
        const logs = await res.json();
        document.getElementById('conn-status').textContent = 'Онлайн';
        const container = document.getElementById('log-container');
        if (logs.length === 0) return;
        container.innerHTML = logs.map(item => {
          if (item.isCommand) {
            return \`<div class="log-item"><span class="time">[\${item.time}]</span> <span class="cmd-log">[КОМАНДА] \${item.text}</span></div>\`;
          }
          return \`<div class="log-item"><span class="time">[\${item.time}]</span> <span class="player">\${item.player}</span>: <span class="action">\${item.action}</span></div>\`;
        }).join('');
      } catch (e) {
        document.getElementById('conn-status').textContent = 'Нет связи';
      }
    }
  </script>
</body>
</html>`;

function checkAuth(req, res, next) {
  const key = req.headers['x-secret-key'];
  if (key !== SECRET_PASSWORD) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

app.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(HTML_PAGE);
});

app.post('/log', checkAuth, (req, res) => {
  const { player, action } = req.body || {};
  if (!player || !action) return res.sendStatus(400);
  const time = new Date().toLocaleTimeString('ru-RU');
  logs.unshift({ time, player, action, isCommand: false });
  if (logs.length > 60) logs.pop();
  res.sendStatus(200);
});

app.get('/events', checkAuth, (req, res) => {
  res.json(logs);
});

app.post('/command', checkAuth, (req, res) => {
  const { type, value } = req.body || {};
  if (!type) return res.sendStatus(400);
  const time = new Date().toLocaleTimeString('ru-RU');
  const cmd = { id: Date.now(), type, value };
  commandQueue.push(cmd);
  logs.unshift({ time, text: \`\${type} -> \${value}\`, isCommand: true });
  if (logs.length > 60) logs.pop();
  res.sendStatus(200);
});

app.get('/commands', checkAuth, (req, res) => {
  const current = [...commandQueue];
  commandQueue = [];
  res.json(current);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(\`Single-file server running on port \${PORT}\`);
});
