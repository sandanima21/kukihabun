import React, { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './Menubar.css';
import { assets } from '../../assets/assets';
import { StoreContext } from '../../context/StoreContext';

const Menubar = ({ onLoginSuccess }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { quantities, user, logout } = useContext(StoreContext);
  const [scrolled, setScrolled] = useState(false);
  const uniqueItemsInCart = Object.values(quantities).filter(qty => qty > 0).length;
  const isDelivery = user?.role === 'DELIVERY';
  const loggedIn = !!user;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (sectionId) => {
    if (location.pathname === '/') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 500);
    }
  };

  const handleCartClick = (e) => {
    if (!user) {
      e.preventDefault();
      navigate('/signin');
    }
  };

  return (
    <nav className={`navbar navbar-expand-lg sticky-top kuki-navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container-fluid px-3 px-lg-4">
        {/* Brand */}
        <button
          className="navbar-brand-btn d-flex align-items-center gap-2 text-decoration-none border-0 bg-transparent p-0"
          onClick={() => loggedIn ? navigate('/') : scrollTo('hero')}
        >
          <img src={assets.logo} alt="KukiHabun" width={52} height={52} className="navbar-logo" />
          <span className="navbar-brand-text d-none d-md-inline">KukiHabun</span>
        </button>

        <button className="navbar-toggler border-0" type="button" data-bs-toggle="collapse" data-bs-target="#navMain">
          <i className="bi bi-list text-gold fs-4"></i>
        </button>

        <div className="collapse navbar-collapse" id="navMain">
          {isDelivery ? (
            <ul className="navbar-nav me-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <Link className={`nav-link kuki-nav-link${location.pathname === '/delivery' ? ' active' : ''}`} to="/delivery">
                  <i className="bi bi-truck me-1"></i>Delivery Dashboard
                </Link>
              </li>
            </ul>
          ) : loggedIn ? (
            /* ── After login: separate pages ── */
            <ul className="navbar-nav me-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <Link className={`nav-link kuki-nav-link${location.pathname === '/' ? ' active' : ''}`} to="/">Home</Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link kuki-nav-link${location.pathname === '/explore' ? ' active' : ''}`} to="/explore">Menu</Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link kuki-nav-link${location.pathname === '/orders' ? ' active' : ''}`} to="/orders">My Orders</Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link kuki-nav-link${location.pathname === '/contact' ? ' active' : ''}`} to="/contact">Contact Us</Link>
              </li>
            </ul>
          ) : (
            /* ── Before login: scroll navigation ── */
            <ul className="navbar-nav me-auto mb-2 mb-lg-0">
              <li className="nav-item">
                <button className="nav-link kuki-nav-link" onClick={() => scrollTo('hero')}>Home</button>
              </li>
              <li className="nav-item">
                <button className="nav-link kuki-nav-link" onClick={() => scrollTo('explore')}>Menu</button>
              </li>
              <li className="nav-item">
                <button className="nav-link kuki-nav-link" onClick={() => scrollTo('contact')}>Contact Us</button>
              </li>
            </ul>
          )}

          <div className="d-flex align-items-center gap-3">
            {loggedIn && !isDelivery && (
              <Link to="/cart" className="cart-btn position-relative">
                <img src={assets.cart} alt="Cart" width={40} height={40} />
                {uniqueItemsInCart > 0 && (
                  <span className="cart-badge">{uniqueItemsInCart}</span>
                )}
              </Link>
            )}

            {user ? (
              <div className="dropdown">
                <button
                  className="btn btn-link p-0 d-flex align-items-center gap-2 text-decoration-none dropdown-toggle border-0"
                  data-bs-toggle="dropdown"
                >
                  {user.picture ? (
                    <img src={user.picture} alt={user.name} width={36} height={36} className="rounded-circle border border-gold" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="user-avatar-placeholder">{user.name?.charAt(0).toUpperCase()}</div>
                  )}
                  <span className="user-name d-none d-md-inline">{user.name?.split(' ')[0]}</span>
                </button>
                <ul className="dropdown-menu dropdown-menu-end shadow">
                  <li className="px-3 py-2">
                    <div className="fw-semibold" style={{ color: 'var(--gold)' }}>{user.name}</div>
                    <div className="small" style={{ color: 'var(--text-muted)' }}>{user.email || user.username}</div>
                    <span className="badge mt-1" style={{ background: 'var(--gold)', color: '#000' }}>{user.role}</span>
                  </li>
                  <li><hr className="dropdown-divider" /></li>
                  {isDelivery ? (
                    <li><Link className="dropdown-item" to="/delivery"><i className="bi bi-truck me-2"></i>Delivery Dashboard</Link></li>
                  ) : (
                    <>
                      <li><Link className="dropdown-item" to="/profile"><i className="bi bi-person me-2"></i>My Profile</Link></li>
                      <li><Link className="dropdown-item" to="/orders"><i className="bi bi-bag me-2"></i>My Orders</Link></li>
                      <li><Link className="dropdown-item" to="/orders?tab=history"><i className="bi bi-clock-history me-2"></i>History</Link></li>
                      <li><Link className="dropdown-item" to="/chat"><i className="bi bi-chat-dots me-2"></i>Chat with Owner</Link></li>
                    </>
                  )}
                  <li><hr className="dropdown-divider" /></li>
                  <li>
                    <button className="dropdown-item text-danger" onClick={() => logout(navigate)}>
                      <i className="bi bi-box-arrow-right me-2"></i>Sign Out
                    </button>
                  </li>
                </ul>
              </div>
            ) : (
              <Link to="/signin" className="btn kuki-signin-btn">
                <i className="bi bi-person-circle me-1"></i>Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Menubar;
