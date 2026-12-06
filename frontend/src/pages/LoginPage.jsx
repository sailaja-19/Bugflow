import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Users2,
  Workflow,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BugPassLogo, { BugPassShieldIcon } from '../components/BugPassLogo';
import ThemeToggle from '../components/ThemeToggle';
import Modal from '../components/Modal';

export default function LoginPage({ onShowToast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Register Modal state
  const [registerOpen, setRegisterOpen] = useState(false);
  const [regData, setRegData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'DEVELOPER',
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    const trimmedEmail = email ? email.trim() : '';
    const cleanPassword = password || '';

    if (!trimmedEmail || !cleanPassword) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(trimmedEmail, cleanPassword, rememberMe);
      if (onShowToast) onShowToast('Welcome back to BugFlow!', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg = err.message || 'Invalid email or password. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegLoading(true);
    setRegError(null);
    try {
      await register(regData);
      setRegisterOpen(false);
      setEmail(regData.email);
      setPassword(regData.password);
      if (onShowToast) onShowToast('Account created successfully! You can now sign in.', 'success');
    } catch (err) {
      setRegError(err.message || 'Registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Top Floating Header with Theme Switcher */}
      <div style={{
        position: 'absolute',
        top: 20,
        right: 24,
        zIndex: 50,
      }}>
        <ThemeToggle />
      </div>

      {/* Main Glass Split Card Container */}
      <div style={{
        width: '100%',
        maxWidth: '1080px',
        minHeight: '620px',
        display: 'flex',
        flexWrap: 'wrap',
        borderRadius: '24px',
        overflow: 'hidden',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-xl), var(--shadow-glass)',
        background: 'var(--bg-card)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}>
        {/* Left Branding Hero Panel */}
        <div style={{
          flex: '1 1 500px',
          background: 'linear-gradient(145deg, #0B1026 0%, #171A46 70%, #1a164d 100%)',
          color: '#ffffff',
          padding: '44px 40px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        }}>
          {/* Ambient Lighting Orbs */}
          <div style={{
            position: 'absolute',
            top: '-20%',
            left: '-15%',
            width: '380px',
            height: '380px',
            background: 'radial-gradient(circle, rgba(49, 94, 251, 0.35) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute',
            bottom: '-15%',
            right: '-10%',
            width: '320px',
            height: '320px',
            background: 'radial-gradient(circle, rgba(128, 87, 255, 0.28) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          {/* Top Brand Identity */}
          <div style={{ position: 'relative', zIndex: 2 }}>
            <BugPassLogo size={36} showTagline={true} />

            <div style={{ marginTop: 28 }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 12px',
                borderRadius: '999px',
                background: 'rgba(57, 217, 255, 0.12)',
                border: '1px solid rgba(57, 217, 255, 0.28)',
                color: '#39D9FF',
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                marginBottom: 12,
              }}>
                <Sparkles size={13} /> Enterprise Issue Tracking
              </div>
              <h2 style={{
                fontSize: '1.75rem',
                fontWeight: 800,
                lineHeight: 1.25,
                letterSpacing: '-0.025em',
                color: '#ffffff',
                marginBottom: 10,
              }}>
                Smarter Bug Tracking.<br />
                <span style={{
                  background: 'linear-gradient(135deg, #39D9FF 0%, #8057FF 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}>
                  Better Software.
                </span>
              </h2>
              <p style={{
                fontSize: '0.92rem',
                color: '#cbd5e1',
                lineHeight: 1.5,
                maxWidth: '420px',
              }}>
                Centralized defect lifecycle resolution, real-time collaboration between Dev and QA, and data-driven PostgreSQL analytics.
              </p>
            </div>
          </div>

          {/* Middle 4 Compact Feature Highlights */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 12,
            margin: '28px 0',
            position: 'relative',
            zIndex: 2,
          }}>
            <div style={{
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(8px)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#39D9FF', marginBottom: 4 }}>
                <Workflow size={16} />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffffff' }}>Track Issues</span>
              </div>
              <p style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
                End-to-end defect lifecycle with custom status &amp; priority workflows.
              </p>
            </div>

            <div style={{
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(8px)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#8057FF', marginBottom: 4 }}>
                <Users2 size={16} />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffffff' }}>Collaborate</span>
              </div>
              <p style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
                Seamless cross-functional alignment for Developers, QA &amp; PMs.
              </p>
            </div>

            <div style={{
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(8px)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#10B981', marginBottom: 4 }}>
                <Zap size={16} />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffffff' }}>Resolve Faster</span>
              </div>
              <p style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
                Instant bottleneck identification &amp; swift status transition pipelines.
              </p>
            </div>

            <div style={{
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              backdropFilter: 'blur(8px)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#315EFB', marginBottom: 4 }}>
                <ShieldCheck size={16} />
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffffff' }}>Build Better</span>
              </div>
              <p style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.35 }}>
                Live quality analytics, defect trends &amp; PostgreSQL persistence.
              </p>
            </div>
          </div>

          {/* Bottom Security Footer */}
          <div style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 16,
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            fontSize: '0.76rem',
            color: '#94a3b8',
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={13} color="#10B981" /> Production-Grade Platform
            </span>
            <span>Milestone 1</span>
          </div>
        </div>

        {/* Right Frosted-Glass Login Form Panel */}
        <div style={{
          flex: '1 1 420px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '44px 40px',
          backgroundColor: 'transparent',
        }}>
          <div style={{ maxWidth: '380px', width: '100%', margin: '0 auto' }}>
            <div style={{ marginBottom: 28 }}>
              <h2 style={{
                fontSize: '1.65rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
                letterSpacing: '-0.025em',
                marginBottom: 6,
              }}>
                Welcome Back
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Sign in to your BugFlow workspace to continue.
              </p>
            </div>

            {error && (
              <div style={{
                padding: '11px 14px',
                backgroundColor: 'var(--danger-light)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: 'var(--radius-sm)',
                color: '#ef4444',
                fontSize: '0.86rem',
                fontWeight: 500,
                marginBottom: 20,
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                  }}>
                    <Mail size={17} />
                  </div>
                  <input
                    id="login-email"
                    type="text"
                    inputMode="email"
                    autoComplete="username"
                    className="form-input"
                    style={{ paddingLeft: 42 }}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" htmlFor="login-password">Password</label>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                  }}>
                    <Lock size={17} />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingLeft: 42, paddingRight: 42 }}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 4,
                      display: 'flex',
                    }}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 24,
              }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontSize: '0.86rem',
                  color: 'var(--text-secondary)',
                }}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--primary)', cursor: 'pointer' }}
                  />
                  <span>Remember me</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '12px',
                  fontSize: '0.96rem',
                  fontWeight: 700,
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                {loading ? 'Authenticating...' : 'Sign In'}
              </button>
            </form>

            <div style={{
              marginTop: 24,
              textAlign: 'center',
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
            }}>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: 0,
                }}
              >
                Create Account
              </button>
            </div>

            {/* Subtle Security Badge */}
            <div style={{
              marginTop: 28,
              paddingTop: 18,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              color: 'var(--text-muted)',
              fontSize: '0.74rem',
            }}>
              <ShieldCheck size={14} color="#10B981" />
              <span>Enterprise-grade security &bull; 256-bit encryption</span>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      <Modal
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        title="Create a BugFlow Account"
      >
        <form onSubmit={handleRegister}>
          <div className="modal-body">
            {regError && (
              <div style={{
                padding: '10px 14px',
                backgroundColor: 'var(--danger-light)',
                color: '#ef4444',
                borderRadius: 'var(--radius-sm)',
                marginBottom: 16,
                fontSize: '0.88rem',
                border: '1px solid rgba(239, 68, 68, 0.3)',
              }}>
                {regError}
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">Full Name *</label>
              <input
                id="reg-name"
                type="text"
                className="form-input"
                placeholder="e.g. Alex Morgan"
                value={regData.name}
                onChange={(e) => setRegData({ ...regData, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">Email Address *</label>
              <input
                id="reg-email"
                type="email"
                className="form-input"
                placeholder="alex@company.com"
                value={regData.email}
                onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">Password *</label>
              <input
                id="reg-password"
                type="password"
                className="form-input"
                placeholder="Choose a secure password"
                value={regData.password}
                onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-role">Role</label>
              <select
                id="reg-role"
                className="form-select"
                value={regData.role}
                onChange={(e) => setRegData({ ...regData, role: e.target.value })}
              >
                <option value="DEVELOPER">Developer</option>
                <option value="TESTER">Tester</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="btn btn-outline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={regLoading}
              className="btn btn-primary"
            >
              {regLoading ? 'Registering...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
