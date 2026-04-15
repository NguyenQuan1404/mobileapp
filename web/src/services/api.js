// API Utility
const API_URL = 'http://localhost:3000';

export const getApiUrl = () => API_URL;

export const apiCall = async (endpoint, options = {}) => {
  const url = `${API_URL}${endpoint}`;
  const token = localStorage.getItem('auth_token');
  
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Lỗi không xác định');
  }

  return data;
};

// Auth
export const registerAPI = (username, email, password, display_name) =>
  apiCall('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, email, password, display_name }),
  });

export const loginAPI = (username, password) =>
  apiCall('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

export const getMeAPI = () => apiCall('/api/auth/me');

// Users
export const searchUsers = (q) => apiCall(`/api/users/search?q=${encodeURIComponent(q)}`);
export const updateProfile = (data) => apiCall('/api/users/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
});

// Conversations
export const getConversations = () => apiCall('/api/conversations');
export const createConversation = (type, member_ids, group_name) =>
  apiCall('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ type, member_ids, group_name }),
  });
export const getConversation = (id) => apiCall(`/api/conversations/${id}`);
export const getMessages = (id, before) => {
  const query = before ? `?before=${before}&limit=50` : '?limit=50';
  return apiCall(`/api/conversations/${id}/messages${query}`);
};
export const addMember = (id, user_id) =>
  apiCall(`/api/conversations/${id}/members`, {
    method: 'POST',
    body: JSON.stringify({ user_id }),
  });
export const removeMember = (id, userId) =>
  apiCall(`/api/conversations/${id}/members/${userId}`, { method: 'DELETE' });
