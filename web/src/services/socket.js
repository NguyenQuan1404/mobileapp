import { io } from 'socket.io-client';
import { getApiUrl } from './api';

let socket = null;

export const connectSocket = (token) => {
  if (socket?.connected) return socket;

  socket = io(getApiUrl(), {
    auth: { token },
    transports: ['websocket'],
  });

  socket.on('connect', () => console.log('Socket connected:', socket.id));
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const getSocket = () => socket;

export const sendMessage = (convId, content, type = 'text', tempId = null) => {
  socket?.emit('send_message', { conversation_id: convId, content, type, temp_id: tempId });
};

export const emitTypingStart = (convId) => {
  socket?.emit('typing_start', { conversation_id: convId });
};

export const emitTypingStop = (convId) => {
  socket?.emit('typing_stop', { conversation_id: convId });
};

export const markRead = (convId) => {
  socket?.emit('mark_read', { conversation_id: convId });
};

export const joinConversation = (convId) => {
  socket?.emit('join_conversation', { conversation_id: convId });
};

// Event Listeners (Use inside useEffect with off/on)
export const onNewMessage = (cb) => {
  socket?.off('new_message');
  socket?.on('new_message', cb);
};

export const onUserTyping = (cb) => {
  socket?.off('user_typing');
  socket?.on('user_typing', cb);
};

export const onUserStopTyping = (cb) => {
  socket?.off('user_stop_typing');
  socket?.on('user_stop_typing', cb);
};

export const onUserStatus = (cb) => {
  socket?.off('user_status');
  socket?.on('user_status', cb);
};

export const onMessagesRead = (cb) => {
  socket?.off('messages_read');
  socket?.on('messages_read', cb);
};
