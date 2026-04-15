import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getConversations, searchUsers, createConversation } from '../services/api';
import { onNewMessage, onUserStatus } from '../services/socket';
import { format } from 'date-fns';
import { Search, LogOut, Users } from 'lucide-react';
import UserAvatar from '../components/UserAvatar';

const Sidebar = ({ activeChatId, onSelectChat }) => {
  const { user, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const loadConversations = async () => {
    try {
      const { conversations: fetchedChats } = await getConversations();
      setConversations(fetchedChats);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadConversations();
    
    // Realtime listeners
    onNewMessage(() => {
      loadConversations();
    });

    onUserStatus((data) => {
      setConversations(prev => prev.map(conv => {
        if (conv.other_user?.id === data.userId) {
          return { ...conv, other_user: { ...conv.other_user, status: data.status } };
        }
        return conv;
      }));
    });
  }, []);

  useEffect(() => {
    const delaySearch = setTimeout(async () => {
      if (searchQuery.trim().length > 0) {
        setSearching(true);
        try {
          const { users } = await searchUsers(searchQuery);
          setSearchResults(users);
        } catch (e) {
          console.error(e);
        } finally {
          setSearching(false);
        }
      } else {
        setSearchResults([]);
      }
    }, 400);

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  const handleStartChat = async (targetUser) => {
    try {
      const { conversation } = await createConversation('private', [targetUser.id]);
      setSearchQuery('');
      setSearchResults([]);
      await loadConversations();
      // Auto-select
      const found = conversations.find(c => c.id === conversation.id) || conversation;
      // Inject display details manually if newly created
      if (!found.display_name && targetUser) {
        found.display_name = targetUser.display_name;
        found.other_user = targetUser;
      }
      onSelectChat(found);
    } catch (error) {
      console.error('Failed to start chat', error);
    }
  };

  return (
    <>
      <div className="sidebar-header">
        <div className="profile-bar">
          <div className="profile-info">
            <UserAvatar name={user?.display_name} size={40} showStatus status="online" />
            <div>
              <div style={{ fontWeight: 'bold' }}>{user?.display_name}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>@{user?.username}</div>
            </div>
          </div>
          <button onClick={logout} className="logout-btn" title="Đăng xuất">
            <LogOut size={20} />
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <div className="search-bar">
            <Search size={18} color="var(--text-muted)" />
            <input 
              type="text" 
              placeholder="Tìm kiếm bạn bè..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {searchQuery && (
            <div className="search-results">
              {searching ? (
                <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)' }}>Đang tìm kiếm...</div>
              ) : searchResults.length > 0 ? (
                searchResults.map(u => (
                  <div key={u.id} className="search-result-item" onClick={() => handleStartChat(u)}>
                    <UserAvatar name={u.display_name} size={36} showStatus status={u.status} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '600', fontSize: '14px' }}>{u.display_name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>@{u.username}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)' }}>Không tìm thấy kết quả.</div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="chat-list">
        {conversations.map(chat => {
          const isGroup = chat.type === 'group';
          const name = isGroup ? chat.group_name : chat.display_name;
          const status = !isGroup ? chat.other_user?.status : null;
          const unread = chat.unread_count || 0;
          
          return (
            <div 
              key={chat.id} 
              className={`chat-item ${activeChatId === chat.id ? 'active' : ''}`}
              onClick={() => onSelectChat(chat)}
            >
              <UserAvatar name={name} size={48} showStatus={!isGroup} status={status} />
              
              <div className="chat-item-info">
                <div className="chat-item-top">
                  <div className="chat-item-name">{isGroup ? `👥 ${name}` : name}</div>
                  <div className="chat-item-time">
                    {chat.last_message ? format(new Date(chat.last_message.created_at), 'dd/MM') : ''}
                  </div>
                </div>
                <div className="chat-item-bottom">
                  <div className={`chat-item-preview ${unread > 0 ? 'unread' : ''}`} style={{ fontWeight: unread > 0 ? '600' : 'normal', color: unread > 0 ? 'var(--text)' : 'var(--text-secondary)' }}>
                    {chat.last_message ? chat.last_message.content : 'Chưa có tin nhắn'}
                  </div>
                  {unread > 0 && <div className="unread-badge">{unread > 99 ? '99+' : unread}</div>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

export default Sidebar;
