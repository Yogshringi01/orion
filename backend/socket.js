// SOURCE:
// Architecture section 7
// App Flow 3.3
// Decisions ADR-015

let io = null;

function initSocket(server, corsOrigin) {
  const { Server } = require('socket.io');

  io = new Server(server, {
    cors: {
      origin: corsOrigin,
      credentials: true
    }
  });

  io.on('connection', socket => {
    socket.join('bengaluru');
  });

  return io;
}

function emitHeatmapUpdate(payload, room = 'bengaluru') {
  if (!io) {
    return false;
  }

  io.to(room).emit('heatmap-update', payload);
  return true;
}

function getSocketServer() {
  return io;
}

module.exports = {
  emitHeatmapUpdate,
  getSocketServer,
  initSocket
};
