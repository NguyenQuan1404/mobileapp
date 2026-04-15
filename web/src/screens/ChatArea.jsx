import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { getMessages } from '../services/api';
import { 
  sendMessage, joinConversation, markRead, 
  emitTypingStart, emitTypingStop, 
  onNewMessage, onUserTyping, onUserStopTyping 
} from '../services/socket';
import { Send, ChevronLeft, Info } from 'lucide-react';
import UserAvatar from '../components/UserAvatar';
import MessageBubble from '../components/MessageBubble';
import TypingIndicator from '../components/TypingIndicator';

const ChatArea = ({ chat, onBack }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typingUser, setTypingUser] = useState(null);
  
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const isGroup = chat.type === 'group';
  const displayName = isGroup ? chat.group_name : chat.display_name;
  const status = !isGroup ? chat.other_user?.status : null;

  useEffect(() => {
    // Reset state when chat changes
    setMessages([]);
    setInput('');
    setTypingUser(null);

    joinConversation(chat.id);
    markRead(chat.id);

    const loadMsgs = async () => {
      try {
        const { messages: msgs } = await getMessages(chat.id);
        setMessages(msgs);
        scrollToBottom();
      } catch (e) {
        console.error('Failed to load messages', e);
      }
    };
    loadMsgs();

    // Socket listeners specific to this conversation
    onNewMessage((msg) => {
      if (msg.conversation_id === chat.id) {
        setMessages(prev => [...prev, msg]);
        markRead(chat.id);
        scrollToBottom();
      }
    });

    onUserTyping((data) => {
      if (data.conversation_id === chat.id && data.userId !== user.id) {
        setTypingUser(data.username);
        scrollToBottom();
      }
    });

    onUserStopTyping((data) => {
      if (data.conversation_id === chat.id && data.userId !== user.id) {
        setTypingUser(null);
      }
    });

  }, [chat.id]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);

    // Emit typing start
    emitTypingStart(chat.id);

    // Emit typing stop after 2 seconds of inactivity
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop(chat.id);
    }, 2000);
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const tempId = Date.now().toString();
    const optimisticMessage = {
      id: tempId,
      conversation_id: chat.id,
      sender_id: user.id,
      sender_name: user.display_name,
      content: input.trim(),
      type: 'text',
      created_at: new Date().toISOString(),
      temp: true
    };

    setMessages(prev => [...prev, optimisticMessage]);
    sendMessage(chat.id, input.trim(), 'text', tempId);
    
    setInput('');
    clearTimeout(typingTimeoutRef.current);
    emitTypingStop(chat.id);
    scrollToBottom();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <>
      <div className="chat-header">
        <button className="back-btn" onClick={onBack}>
          <ChevronLeft size={24} />
        </button>
        <UserAvatar name={displayName} size={44} showStatus={!isGroup} status={status} />
        <div className="chat-header-info" style={{ flex: 1 }}>
          <h3>{isGroup ? `👥 ${displayName}` : displayName}</h3>
          <div className="chat-header-status">
            {typingUser ? (
              <span style={{ color: 'var(--primary)' }}>{isGroup ? `${typingUser} đang gõ...` : 'Đang gõ...'}</span>
            ) : isGroup ? (
              <span>Rất nhiều thành viên</span>
            ) : (
              <span>{status === 'online' ? 'Đang hoạt động' : 'Offline'}</span>
            )}
          </div>
        </div>
        <button className="info-btn" style={{ color: 'var(--primary)' }}>
          <Info size={24} />
        </button>
      </div>

      <div className="messages-scroll">
        {messages.map((msg, index) => {
          const isOwn = msg.sender_id === user.id;
          const showSender = isGroup && !isOwn && (index === 0 || messages[index - 1].sender_id !== msg.sender_id);
          
          return (
            <MessageBubble 
              key={msg.id || msg.temp_id} 
              message={msg} 
              isOwn={isOwn} 
              showSender={showSender} 
            />
          );
        })}
        <TypingIndicator visible={!!typingUser} />
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area">
        <form className="chat-input-form" onSubmit={handleSend}>
          <textarea
            placeholder="Nhập tin nhắn..."
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button type="submit" className="send-btn" disabled={!input.trim()}>
            <Send size={18} />
          </button>
        </form>
      </div>
    </>
  );
};

export default ChatArea;
