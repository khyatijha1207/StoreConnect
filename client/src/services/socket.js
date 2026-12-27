import { io } from 'socket.io-client';

let socket = null;

export function connectSocket(token) {
  if (!token) return null;
  if (socket?.connected) return socket;

  const url =
    import.meta.env.VITE_SOCKET_URL ||
    (window.location.hostname === 'localhost' ? 'http://localhost:5000' : window.location.origin);

  socket = io(url, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
