import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { FolderHeart, Lock, Mail, User, AlertCircle, Eye, EyeOff } from 'lucide-react';

export default function AuthPage() {
  const { login, signup, enterGuestMode, setCurrentPage } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      setError('Please fill in all required fields.');
      return;
    }

    if (!isLogin && !name) {
      setError('Please enter your name.');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await signup(name, email, password);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleAuthMode = () => {
    setIsLogin(!isLogin);
    setError('');
    setName('');
    setEmail('');
    setPassword('');
  };

  return (
    <div className="auth-container">
      <div className="mouse-glow" style={{ left: `${mousePos.x}px`, top: `${mousePos.y}px` }} />
      <div className="auth-card glass-panel">
        <div className="auth-header" style={{ cursor: 'pointer' }} onClick={() => setCurrentPage('landing')} title="Back to Home">
          <div className="auth-logo">
            <FolderHeart size={32} />
          </div>
          <h1 className="auth-title">Dobby Drive</h1>
          <p className="auth-subtitle">
            {isLogin ? 'Sign in to access your secure folder' : 'Create an account to start saving images'}
          </p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="form-group">
              <label htmlFor="name">Full NameLabel</label>
              <div style={{ position: 'relative' }}>
                <User size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }} />
                <input
                  id="name"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '44px', width: '100%' }}
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }} />
              <input
                id="email"
                type="email"
                className="form-input"
                style={{ paddingLeft: '44px', width: '100%' }}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                style={{ paddingLeft: '44px', paddingRight: '44px', width: '100%' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#6b7280',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '10px' }} disabled={loading}>
            {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="auth-footer" style={{ marginTop: '20px', borderTop: '1px solid var(--border-soft)', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            {isLogin ? (
              <>
                Don't have an account?{' '}
                <span className="auth-link" onClick={toggleAuthMode}>
                  Create one now
                </span>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <span className="auth-link" onClick={toggleAuthMode}>
                  Sign in instead
                </span>
              </>
            )}
          </div>
          <div style={{ fontSize: '0.85rem' }}>
            Or explore as a{' '}
            <span className="auth-link" onClick={enterGuestMode} style={{ color: 'var(--color-gold-light)' }}>
              Guest User
            </span>
          </div>
          <div style={{ fontSize: '0.85rem' }}>
            <span className="auth-link" onClick={() => setCurrentPage('landing')} style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>
              &larr; Back to Home
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
