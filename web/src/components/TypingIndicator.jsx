import React from 'react';

const TypingIndicator = ({ visible }) => {
  if (!visible) return null;

  return (
    <div style={{ padding: '4px 16px', display: 'flex' }}>
      <div style={{
        backgroundColor: 'var(--surface)',
        padding: '12px 16px',
        borderRadius: '20px',
        borderBottomLeftRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        border: '1px solid var(--glass-border)'
      }}>
        <div className="animate-bounce" style={{ width: 6, height: 6, backgroundColor: 'var(--text-muted)', borderRadius: '50%', animation: 'bounceDot 1.4s infinite ease-in-out both', animationDelay: '-0.32s' }} />
        <div className="animate-bounce" style={{ width: 6, height: 6, backgroundColor: 'var(--text-muted)', borderRadius: '50%', animation: 'bounceDot 1.4s infinite ease-in-out both', animationDelay: '-0.16s' }} />
        <div className="animate-bounce" style={{ width: 6, height: 6, backgroundColor: 'var(--text-muted)', borderRadius: '50%', animation: 'bounceDot 1.4s infinite ease-in-out both' }} />
      </div>
    </div>
  );
};

export default TypingIndicator;
