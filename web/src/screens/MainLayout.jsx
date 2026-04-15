import React, { useState } from 'react';
import Sidebar from './Sidebar';
import ChatArea from './ChatArea';
import './MainLayout.css';

const MainLayout = () => {
  const [activeChat, setActiveChat] = useState(null);

  const handleSelectChat = (chat) => {
    setActiveChat(chat);
  };

  return (
    <div className="main-layout">
      <div className={`sidebar-container ${activeChat ? 'hidden-mobile' : ''}`}>
        <Sidebar activeChatId={activeChat?.id} onSelectChat={handleSelectChat} />
      </div>
      
      <div className={`chat-container ${!activeChat ? 'hidden-mobile' : ''}`}>
        {activeChat ? (
          <ChatArea chat={activeChat} onBack={() => setActiveChat(null)} />
        ) : (
          <div className="empty-chat-state">
            <div className="empty-chat-content animate-fade-in">
              <span style={{ fontSize: '64px', display: 'block', marginBottom: '16px' }}>💬</span>
              <h2>Bắt đầu trò chuyện</h2>
              <p>Chọn một cuộc hội thoại từ danh sách bên trái hoặc tạo mới để bắt đầu nhắn tin.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MainLayout;
