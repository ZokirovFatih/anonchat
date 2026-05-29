const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));

let waiting = null;
let onlineCount = 0;

io.on('connection', (socket) => {
  onlineCount++;
  io.emit('online', onlineCount);

  socket.on('find_partner', () => {
    if (waiting && waiting.id !== socket.id) {
      const partner = waiting;
      waiting = null;
      socket.partner = partner;
      partner.partner = socket;
      socket.emit('connected', { you: true });
      partner.emit('connected', { you: false });
    } else {
      waiting = socket;
      socket.emit('searching');
    }
  });

  socket.on('message', (msg) => {
    if (socket.partner) {
      socket.partner.emit('message', { text: msg.text, time: msg.time });
    }
  });

  socket.on('skip', () => {
    if (socket.partner) {
      socket.partner.emit('partner_left');
      socket.partner.partner = null;
    }
    socket.partner = null;
    if (waiting && waiting.id !== socket.id) {
      const partner = waiting;
      waiting = null;
      socket.partner = partner;
      partner.partner = socket;
      socket.emit('connected', { you: true });
      partner.emit('connected', { you: false });
    } else {
      waiting = socket;
      socket.emit('searching');
    }
  });

  socket.on('disconnect', () => {
    onlineCount = Math.max(0, onlineCount - 1);
    io.emit('online', onlineCount);
    if (waiting && waiting.id === socket.id) waiting = null;
    if (socket.partner) {
      socket.partner.emit('partner_left');
      socket.partner.partner = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server running on port ' + PORT));
