import React, { useEffect, useState } from 'react';
import './WelcomePopup.css';
import { assets } from '../../assets/assets';

const WelcomePopup = ({ user, onDone }) => {
  const [phase, setPhase] = useState('enter'); // enter → stay → exit

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('stay'), 100);
    const t2 = setTimeout(() => setPhase('exit'), 3000);
    const t3 = setTimeout(() => onDone?.(), 3600);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  return (
    <div className={`welcome-overlay welcome-${phase}`} onClick={onDone}>
      <div className="welcome-card">
        <div className="welcome-particles">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="particle" style={{ '--i': i }} />
          ))}
        </div>
        <img src={assets.logo} alt="KukiHabun" className="welcome-logo" />
        <div className="welcome-check">
          <i className="bi bi-check-lg"></i>
        </div>
        <h2 className="welcome-title text-shimmer">Welcome Back!</h2>
        <p className="welcome-name">{user?.name}</p>
        <p className="welcome-message">Thank you for choosing KukiHabun.<br />Enjoy your experience!</p>
        <div className="welcome-dots">
          <span /><span /><span />
        </div>
      </div>
    </div>
  );
};

export default WelcomePopup;
