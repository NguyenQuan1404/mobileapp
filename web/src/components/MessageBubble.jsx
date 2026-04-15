import React from 'react';
import { format } from 'date-fns';

const MessageBubble = ({ message, isOwn, showSender }) => {
  const isSystem = message.type === 'system';

  if (isSystem) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
        <span style={{
          fontSize: '12px',
          color: 'var(--text-muted)',
          backgroundColor: 'var(--glass)',
          padding: '4px 16px',
          borderRadius: '12px',
          fontStyle: 'italic'
        }}>
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: isOwn ? 'flex-end' : 'flex-start',
      margin: '4px 16px'
    }}>
      <div style={{
        maxWidth: '70%',
        padding: '10px 14px',
        borderRadius: '16px',
        backgroundColor: isOwn ? 'var(--primary)' : 'var(--surface)',
        borderBottomRightRadius: isOwn ? '4px' : '16px',
        borderBottomLeftRadius: !isOwn ? '4px' : '16px',
        border: !isOwn ? '1px solid var(--glass-border)' : 'none',
      }}>
        {showSender && !isOwn && (
          <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--primary-light)', marginBottom: '4px' }}>
            {message.sender_name}
          </div>
        )}
        <div style={{ fontSize: '15px', lineHeight: '1.4', wordBreak: 'break-word' }}>
          {message.content}
        </div>
        <div style={{
          fontSize: '11px',
          color: isOwn ? 'rgba(255,255,255,0.7)' : 'var(--text-muted)',
          textAlign: 'right',
          marginTop: '4px'
        }}>
          {format(new Date(message.created_at), 'HH:mm')}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
