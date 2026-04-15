import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MessageCircle, Mail, Lock, User as UserIcon, Loader2 } from 'lucide-react';
import './AuthScreen.css';

const AuthScreen = () => {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(username.trim(), password);
      } else {
        await register(username.trim(), email.trim(), password, displayName.trim());
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container animate-fade-in">
      <div className="auth-box">
        {/* Left Side: Illustration */}
        <div className="auth-graphic">
          <div className="graphic-content">
            <MessageCircle size={64} className="graphic-icon" />
            <h1>ChatApp</h1>
            <p>Kết nối liền mạch đa nền tảng.</p>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="auth-form-wrapper">
          <div className="auth-form-content">
            <h2 style={{ fontSize: '28px', marginBottom: '8px' }}>
              {isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '32px' }}>
              {isLogin ? 'Chào mừng bạn quay lại ChatApp' : 'Tham gia cùng chúng tôi ngay hôm nay'}
            </p>

            {error && <div className="error-banner">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form">
              {!isLogin && (
                <div className="input-group">
                  <UserIcon className="input-icon" size={20} />
                  <input
                    type="text"
                    placeholder="Tên hiển thị"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="input-group">
                <UserIcon className="input-icon" size={20} />
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              {!isLogin && (
                <div className="input-group">
                  <Mail className="input-icon" size={20} />
                  <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="input-group">
                <Lock className="input-icon" size={20} />
                <input
                  type="password"
                  placeholder="Mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>

              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? <Loader2 className="animate-spin" /> : (isLogin ? 'Đăng nhập' : 'Đăng ký')}
              </button>
            </form>

            <div className="auth-switch">
              <span style={{ color: 'var(--text-secondary)' }}>
                {isLogin ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
              </span>
              <button onClick={() => { setIsLogin(!isLogin); setError(''); }} className="switch-btn">
                {isLogin ? 'Đăng ký ngay' : 'Đăng nhập'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
