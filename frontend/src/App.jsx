import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './hooks/useAuth';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import ProfilePage from './pages/ProfilePage';
import LandingPage from './pages/LandingPage';
import { Loader2 } from 'lucide-react';

function AppContent() {
  const { user, loading, currentPage } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#EDE8DF',
        color: '#1A1A1A'
      }}>
        <Loader2 className="animate-spin" size={48} style={{ color: '#B8860B', marginBottom: '16px' }} />
        <p style={{ fontFamily: "'Inter', sans-serif", fontSize: '0.9rem', letterSpacing: '0.08em', opacity: 0.6, fontWeight: 600 }}>
          ESTABLISHING SESSION...
        </p>
      </div>
    );
  }

  if (!user) {
    if (currentPage === 'auth') {
      return <AuthPage />;
    }
    return <LandingPage />;
  }
  if (currentPage === 'profile') return <ProfilePage />;
  return <Dashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
