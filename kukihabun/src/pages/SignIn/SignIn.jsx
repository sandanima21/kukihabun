import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { toast } from 'react-toastify';
import axios from 'axios';
import { StoreContext } from '../../context/StoreContext';
import { googleSignIn } from '../../service/authservice';
import { assets } from '../../assets/assets';
import './SignIn.css';

const API = 'http://localhost:8080/api/auth';
const BG = 'https://wallpapers.com/images/hd/noodles-3840-x-2160-background-agkp9dw91qxqxy8j.jpg';

const validatePassword = (pw) => {
  const errs = [];
  if (pw.length < 8)             errs.push('At least 8 characters');
  if (!/[A-Z]/.test(pw))         errs.push('One uppercase letter');
  if (!/[a-z]/.test(pw))         errs.push('One lowercase letter');
  if (!/[0-9]/.test(pw))         errs.push('One number');
  if (!/[^A-Za-z0-9]/.test(pw))  errs.push('One special character');
  return errs;
};

const SignIn = () => {
  const { login } = useContext(StoreContext);
  const navigate = useNavigate();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [form, setForm] = useState({ name: '', email: '', username: '', password: '', confirm: '' });
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pwFocused, setPwFocused] = useState(false);

  const f = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const finish = (data) => {
    login({
      id: data.id, name: data.name, email: data.email,
      picture: data.picture, role: data.role, username: data.username,
      mustChangePassword: data.mustChangePassword,
    }, data.token);
    toast.success(`Welcome, ${data.name}!`);
    if (data.mustChangePassword) navigate('/change-password');
    else if (data.role === 'DELIVERY') navigate('/delivery');
    else navigate('/');
  };

  const handleGoogle = async (cred) => {
    try { finish(await googleSignIn(cred.credential)); }
    catch { toast.error('Google sign in failed.'); }
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      finish((await axios.post(`${API}/login`, {
        usernameOrEmail: form.email || form.username,
        password: form.password,
      })).data);
    } catch (err) {
      toast.error(err.response?.status === 401 ? 'Invalid email or password.' : 'Login failed.');
    } finally { setLoading(false); }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    const pwErrors = validatePassword(form.password);
    if (pwErrors.length > 0) { toast.error('Password requirements not met.'); return; }
    if (form.password !== form.confirm) { toast.error('Passwords do not match.'); return; }
    // Basic email format check
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      finish((await axios.post(`${API}/signup`, {
        name: form.name,
        email: form.email,
        username: form.email, // use email as username for simplicity
        password: form.password,
      })).data);
    } catch (err) {
      toast.error(err.response?.status === 409 ? 'Email already registered.' : 'Sign up failed.');
    } finally { setLoading(false); }
  };

  const pwErrors = validatePassword(form.password);
  const Spinner = () => <span className="spinner-border spinner-border-sm me-2" />;

  return (
    <div className="signin-page" style={{ backgroundImage: `url(${BG})` }}>
      <div className="signin-overlay" />
      <div className="signin-card">

        {/* Logo */}
        <div className="signin-logo">
          <img src={assets.logo} alt="KukiHabun" width={72} height={72} className="rounded-3" />
          <h4 className="mt-2 mb-0 fw-bold text-gold">KukiHabun</h4>
          <p className="small text-muted mb-0">Sri Lanka's finest flavours</p>
        </div>

        {/* ── SIGN IN ── */}
        {mode === 'signin' && (
          <div className="animate-fade-up">
            <h5 className="text-center fw-bold mb-4" style={{ color: 'var(--gold)' }}>Welcome Back</h5>

            <div className="google-wrap mb-4">
              <GoogleLogin onSuccess={handleGoogle} onError={() => toast.error('Google sign in cancelled.')}
                useOneTap shape="rectangular" theme="filled_black" size="large" text="continue_with" logo_alignment="left" />
            </div>
            <div className="divider"><span>or continue with email</span></div>

            <form onSubmit={handleSignIn}>
              <input
                name="email"
                type="email"
                className="signin-input"
                placeholder="Email address"
                value={form.email}
                onChange={f}
                required
              />
              <div className="pw-wrap">
                <input
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  className="signin-input"
                  placeholder="Password"
                  value={form.password}
                  onChange={f}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
                  <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
              </div>
              <button type="submit" className="signin-btn" disabled={loading}>
                {loading ? <Spinner /> : <i className="bi bi-box-arrow-in-right me-2" />}Sign In
              </button>
            </form>

            <p className="signin-switch">
              Don't have an account?{' '}
              <button onClick={() => { setMode('signup'); setForm(p => ({ ...p, password: '', confirm: '' })); }}>
                Sign Up
              </button>
            </p>
          </div>
        )}

        {/* ── SIGN UP ── */}
        {mode === 'signup' && (
          <div className="animate-fade-up">
            <h5 className="text-center fw-bold mb-4" style={{ color: 'var(--gold)' }}>Create Account</h5>

            <div className="google-wrap mb-4">
              <GoogleLogin onSuccess={handleGoogle} onError={() => toast.error('Google sign in cancelled.')}
                shape="rectangular" theme="filled_black" size="large" text="signup_with" logo_alignment="left" />
            </div>
            <div className="divider"><span>or create an account</span></div>

            <form onSubmit={handleSignUp}>
              <input name="name" className="signin-input" placeholder="Full Name" value={form.name} onChange={f} required />
              <input
                name="email"
                type="email"
                className="signin-input"
                placeholder="Email address"
                value={form.email}
                onChange={f}
                required
              />
              <div className="pw-wrap">
                <input
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  className="signin-input"
                  placeholder="Password"
                  value={form.password}
                  onChange={f}
                  onFocus={() => setPwFocused(true)}
                  onBlur={() => setPwFocused(false)}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)}>
                  <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
              </div>

              {/* Password requirements */}
              {(pwFocused || form.password) && (
                <div className="pw-requirements">
                  {['At least 8 characters','One uppercase letter','One lowercase letter','One number','One special character'].map(rule => (
                    <div key={rule} className={`pw-rule ${!pwErrors.includes(rule) ? 'met' : ''}`}>
                      <i className={`bi ${!pwErrors.includes(rule) ? 'bi-check-circle-fill' : 'bi-circle'} me-1`}></i>
                      {rule}
                    </div>
                  ))}
                </div>
              )}

              <div className="pw-wrap">
                <input
                  name="confirm"
                  type={showConfirm ? 'text' : 'password'}
                  className="signin-input"
                  placeholder="Confirm Password"
                  value={form.confirm}
                  onChange={f}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShowConfirm(v => !v)}>
                  <i className={`bi ${showConfirm ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
              </div>

              <button type="submit" className="signin-btn" disabled={loading}>
                {loading ? <Spinner /> : <i className="bi bi-person-plus me-2" />}Create Account
              </button>
            </form>

            <p className="signin-switch">
              Already have an account?{' '}
              <button onClick={() => { setMode('signin'); setForm(p => ({ ...p, password: '', confirm: '' })); }}>
                Sign In
              </button>
            </p>
          </div>
        )}

        <p className="signin-legal">
          By continuing, you agree to our{' '}
          <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>
        </p>
      </div>
    </div>
  );
};

export default SignIn;
