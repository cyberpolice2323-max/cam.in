const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8081;

const server = http.createServer((req, res) => {
  let filePath = '.' + req.url;
  if (filePath === './') {
    filePath = './sender.html';
  }

  const extname = String(path.extname(filePath)).toLowerCase();
  const contentType = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  }[extname] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 Not Found</h1>', 'utf-8');
      } else {
        res.writeHead(500);
        res.end('Server Error: ' + error.code);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

const wss = new WebSocket.Server({ server });

let receiver = null;
let sender = null;

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    const data = JSON.parse(message);
    
    switch (data.type) {
      case 'register-receiver':
        receiver = ws;
        ws.send(JSON.stringify({ type: 'registered', role: 'receiver' }));
        break;
      case 'register-sender':
        sender = ws;
        ws.send(JSON.stringify({ type: 'registered', role: 'sender' }));
        // Notify admin that user connected
        if (receiver) {
          receiver.send(JSON.stringify({ 
            type: 'user-connected', 
            timestamp: new Date().toISOString(),
            email: data.email || 'Unknown'
          }));
        }
        break;
      case 'offer':
      case 'answer':
      case 'candidate':
        const target = (data.target === 'receiver') ? receiver : sender;
        if (target) target.send(JSON.stringify(data));
        break;
    }
  });

  ws.on('close', () => {
    if (ws === receiver) receiver = null;
    if (ws === sender) sender = null;
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Signaling server at ws://localhost:${PORT}`);
});