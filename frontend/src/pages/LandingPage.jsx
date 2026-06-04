import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { 
  FolderHeart, Shield, FolderPlus, Sparkles, 
  Download, ArrowRight, Eye, Layout, HardDrive
} from 'lucide-react';

export default function LandingPage() {
  const { enterGuestMode, setCurrentPage } = useAuth();
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div className="landing-container">
      {/* Dynamic Mouse Glow */}
      <div 
        className="mouse-glow" 
        style={{ 
          left: `${mousePos.x}px`, 
          top: `${mousePos.y}px`,
          mixBlendMode: 'multiply',
          opacity: 0.8
        }} 
      />

      {/* Embedded Landing Page Styles */}
      <style>{`
        .landing-container {
          min-height: 100vh;
          background-color: var(--bg-primary);
          color: var(--color-text-primary);
          font-family: 'Inter', sans-serif;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        /* Navbar */
        .landing-nav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px 8%;
          position: relative;
          z-index: 10;
        }

        .brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 1.4rem;
          font-weight: 800;
          color: var(--color-text-primary);
          cursor: pointer;
        }

        .brand-icon-box {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: var(--color-dark);
          color: var(--bg-primary);
          box-shadow: var(--shadow-premium);
          transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .brand-logo:hover .brand-icon-box {
          transform: rotate(8deg) scale(1.08);
        }

        .nav-actions {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        /* Hero Section */
        .landing-hero {
          max-width: 1200px;
          margin: 0 auto;
          padding: 80px 4% 100px 4%;
          text-align: center;
          position: relative;
          z-index: 5;
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: rgba(184, 134, 11, 0.08);
          border: 1px solid rgba(184, 134, 11, 0.15);
          color: var(--color-gold);
          border-radius: 99px;
          font-size: 0.82rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 28px;
          animation: fadeUp 0.6s ease;
        }

        .hero-title {
          font-size: clamp(2.5rem, 5vw, 4.5rem);
          font-weight: 800;
          line-height: 1.1;
          letter-spacing: -0.04em;
          max-width: 900px;
          margin-bottom: 24px;
          color: var(--color-dark);
          animation: fadeUp 0.8s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .hero-title span {
          background: linear-gradient(135deg, var(--color-gold) 0%, var(--color-gold-light) 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .hero-description {
          font-size: clamp(1.05rem, 2vw, 1.25rem);
          color: var(--color-text-secondary);
          max-width: 680px;
          margin-bottom: 40px;
          line-height: 1.6;
          animation: fadeUp 1s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .hero-ctas {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          justify-content: center;
          margin-bottom: 60px;
          animation: fadeUp 1.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Mock Application Interface Display */
        .app-showcase {
          width: 100%;
          max-width: 960px;
          border-radius: 20px;
          background: var(--bg-surface);
          border: 1px solid var(--border-soft);
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.12), var(--shadow-premium);
          padding: 6px;
          margin-bottom: 100px;
          animation: fadeUp 1.4s cubic-bezier(0.16, 1, 0.3, 1);
          position: relative;
        }

        .showcase-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          border-bottom: 1px solid var(--border-soft);
          background: var(--bg-secondary);
          border-radius: 14px 14px 0 0;
        }

        .dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
        }
        .dot-red { background-color: #ff5f56; }
        .dot-yellow { background-color: #ffbd2e; }
        .dot-green { background-color: #27c93f; }

        .showcase-window {
          height: 380px;
          background: var(--bg-primary);
          border-radius: 0 0 14px 14px;
          display: flex;
          overflow: hidden;
        }

        .showcase-sidebar {
          width: 200px;
          border-right: 1px solid var(--border-soft);
          background: var(--bg-surface);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .showcase-main {
          flex: 1;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .mock-item {
          background: var(--bg-glass);
          border: var(--glass-border);
          border-radius: 8px;
          height: 32px;
        }

        .mock-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
          flex: 1;
        }

        .mock-card {
          background: var(--bg-surface);
          border: 1px solid var(--border-soft);
          border-radius: 12px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow: var(--shadow-premium);
        }

        .mock-card-img {
          flex: 1;
          background: linear-gradient(135deg, rgba(201, 168, 76, 0.15) 0%, rgba(26, 26, 26, 0.05) 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--color-gold-light);
        }

        .mock-card-footer {
          padding: 10px;
          height: 48px;
          background: var(--bg-secondary);
          border-top: 1px solid var(--border-soft);
        }

        /* Features Section */
        .features-section {
          background: var(--bg-surface);
          border-top: 1px solid var(--border-soft);
          padding: 100px 8%;
          position: relative;
          z-index: 4;
        }

        .features-header {
          text-align: center;
          margin-bottom: 60px;
        }

        .features-subtitle {
          color: var(--color-gold);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          font-size: 0.85rem;
          margin-bottom: 12px;
        }

        .features-title {
          font-size: 2.2rem;
          font-weight: 800;
          color: var(--color-dark);
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 32px;
          max-width: 1200px;
          margin: 0 auto;
        }

        .feature-card {
          padding: 32px;
          border-radius: 20px;
          background: var(--bg-primary);
          border: 1px solid var(--border-soft);
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .feature-card:hover {
          transform: translateY(-8px);
          box-shadow: var(--shadow-hover);
          border-color: var(--color-gold-light);
          background: var(--bg-glass);
        }

        .feature-icon-box {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          border-radius: 14px;
          background: var(--color-dark);
          color: #FFFFFF;
          margin-bottom: 24px;
          box-shadow: var(--shadow-premium);
        }

        .feature-card:hover .feature-icon-box {
          background: var(--color-gold);
        }

        .feature-card h3 {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 12px;
        }

        .feature-card p {
          color: var(--color-text-secondary);
          font-size: 0.92rem;
          line-height: 1.5;
        }

        /* Footer */
        .landing-footer {
          padding: 40px 8%;
          background: var(--color-dark);
          color: rgba(255, 255, 255, 0.6);
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 20px;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }

        .footer-logo {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #FFFFFF;
          font-weight: 700;
        }

        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 768px) {
          .nav-actions {
            gap: 8px;
          }
          .landing-nav {
            padding: 20px 4%;
          }
          .mock-grid {
            grid-template-columns: 1fr;
          }
          .showcase-window {
            height: auto;
            flex-direction: column;
          }
          .showcase-sidebar {
            width: 100%;
            height: auto;
            border-right: none;
            border-bottom: 1px solid var(--border-soft);
          }
        }
      `}</style>

      {/* Navigation Header */}
      <nav className="landing-nav">
        <div className="brand-logo" onClick={() => setCurrentPage('landing')}>
          <div className="brand-icon-box">
            <FolderHeart size={20} />
          </div>
          <span>Dobby Drive</span>
        </div>
        <div className="nav-actions">
          <button 
            className="btn-secondary" 
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => setCurrentPage('auth')}
          >
            Sign In
          </button>
          <button 
            className="btn-primary btn-hover-lift" 
            style={{ padding: '8px 18px', fontSize: '0.85rem' }}
            onClick={() => setCurrentPage('auth')}
          >
            Create Account
          </button>
        </div>
      </nav>

      {/* Hero Content */}
      <header className="landing-hero">
        <div className="hero-badge">
          <Sparkles size={13} />
          <span>Interactive Guest Sandbox Included</span>
        </div>
        <h1 className="hero-title">
          A Secure, Elegant Haven for Your <span>Image Assets</span>
        </h1>
        <p className="hero-description">
          Organize, search, and securely safeguard your visual collection in Dobby Drive. Nested folders, secure streaming, and elegant design all combined.
        </p>

        <div className="hero-ctas">
          <button 
            className="btn-primary btn-hover-lift" 
            style={{ gap: '10px', padding: '14px 32px' }}
            onClick={() => setCurrentPage('auth')}
          >
            <span>Access Secure Drive</span>
            <ArrowRight size={18} />
          </button>
          <button 
            className="btn-secondary" 
            style={{ gap: '10px', padding: '14px 30px' }}
            onClick={enterGuestMode}
          >
            <Sparkles size={18} style={{ color: 'var(--color-gold)' }} />
            <span>Try Guest Sandbox</span>
          </button>
        </div>

        {/* Application Showcase Window */}
        <div className="app-showcase">
          <div className="showcase-header">
            <div className="dot dot-red" />
            <div className="dot dot-yellow" />
            <div className="dot dot-green" />
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginLeft: '12px', letterSpacing: '0.05em' }}>DOBBY_DRIVE_CONSOLE.APP</span>
          </div>
          <div className="showcase-window">
            <div className="showcase-sidebar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px' }}>
                <HardDrive size={14} style={{ color: 'var(--color-gold)' }} />
                <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>My Drive</span>
              </div>
              <div className="mock-item" style={{ width: '80%', height: '24px', opacity: 0.5 }} />
              <div className="mock-item" style={{ width: '90%', height: '24px', opacity: 0.3 }} />
              <div className="mock-item" style={{ width: '70%', height: '24px', opacity: 0.3 }} />
            </div>
            <div className="showcase-main">
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ width: '120px', height: '28px', background: 'var(--border-soft)', borderRadius: '6px' }} />
                <div style={{ width: '80px', height: '28px', background: 'var(--bg-secondary)', borderRadius: '6px' }} />
              </div>
              <div className="mock-grid">
                <div className="mock-card">
                  <div className="mock-card-img">
                    <Layout size={32} />
                  </div>
                  <div className="mock-card-footer">
                    <div style={{ width: '60%', height: '10px', background: 'var(--border-soft)', borderRadius: '2px', marginBottom: '4px' }} />
                    <div style={{ width: '30%', height: '8px', background: 'var(--border-soft)', borderRadius: '2px', opacity: 0.5 }} />
                  </div>
                </div>
                <div className="mock-card">
                  <div className="mock-card-img">
                    <Eye size={32} />
                  </div>
                  <div className="mock-card-footer">
                    <div style={{ width: '70%', height: '10px', background: 'var(--border-soft)', borderRadius: '2px', marginBottom: '4px' }} />
                    <div style={{ width: '40%', height: '8px', background: 'var(--border-soft)', borderRadius: '2px', opacity: 0.5 }} />
                  </div>
                </div>
                <div className="mock-card">
                  <div className="mock-card-img">
                    <Download size={32} />
                  </div>
                  <div className="mock-card-footer">
                    <div style={{ width: '50%', height: '10px', background: 'var(--border-soft)', borderRadius: '2px', marginBottom: '4px' }} />
                    <div style={{ width: '20%', height: '8px', background: 'var(--border-soft)', borderRadius: '2px', opacity: 0.5 }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Features Grid Section */}
      <section className="features-section">
        <div className="features-header">
          <p className="features-subtitle">Premium System Capabilities</p>
          <h2 className="features-title">Engineered for Visual Content</h2>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-box">
              <Shield size={24} />
            </div>
            <h3>Secure Authorization</h3>
            <p>Your directories and binary image data are protected using state-of-the-art token validation, preventing unauthorized external access.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box">
              <FolderPlus size={24} />
            </div>
            <h3>Elegant Organization</h3>
            <p>Nesting folders allows structured hierarchy management. Easily sort, rename, search, and download your image collection.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box">
              <Sparkles size={24} />
            </div>
            <h3>Offline Sandbox</h3>
            <p>Explore the full interface instantly with Guest Sandbox. Manage mock folders and images locally using IndexedDB in your browser.</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon-box">
              <Eye size={24} />
            </div>
            <h3>Beautiful Lightbox</h3>
            <p>Preview assets in a cinematic full-screen viewer overlay, displaying image resolution, creation metadata, and instant download triggers.</p>
          </div>
        </div>
      </section>

      {/* Landing Footer */}
      <footer className="landing-footer">
        <div className="footer-logo">
          <FolderHeart size={18} style={{ color: 'var(--color-gold)' }} />
          <span>Dobby Drive</span>
        </div>
        <p style={{ fontSize: '0.85rem' }}>
          &copy; {new Date().getFullYear()} Dobby Drive. Elegant, safe, local-first interface demo.
        </p>
      </footer>
    </div>
  );
}
