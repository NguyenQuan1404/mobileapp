import React from 'react';

const getAvatarColor = (name) => {
  const colors = [
    '#6C63FF', '#A855F7', '#EC4899', '#EF4444',
    '#F59E0B', '#22C55E', '#06B6D4', '#3B82F6',
    '#8B5CF6', '#D946EF', '#F97316', '#14B8A6',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const UserAvatar = ({ name, size = 48, showStatus = false, status = 'offline' }) => {
  const initials = getInitials(name);
  const bgColor = getAvatarColor(name);

  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <div style={{
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: bgColor,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: size * 0.4
      }}>
        {initials}
      </div>
      {showStatus && (
        <div style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: size * 0.28,
          height: size * 0.28,
          borderRadius: '50%',
          backgroundColor: status === 'online' ? 'var(--online)' : 'var(--offline)',
          border: '2px solid var(--bg)'
        }} />
      )}
    </div>
  );
};

export default UserAvatar;
