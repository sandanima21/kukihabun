import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { assets } from '../../assets/assets';

const Sidebar = ({ sidebarVisible }) => {
  const { pathname } = useLocation();

  const navItem = (to, icon, label) => {
    const active = pathname === to;
    return (
      <Link
        key={to}
        className={`sidebar-item d-flex align-items-center gap-3 px-3 py-3 text-decoration-none ${active ? 'active' : ''}`}
        to={to}
      >
        <i className={`bi ${icon}`}></i>
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <div className={`sidebar-wrapper ${sidebarVisible ? '' : 'd-none'}`} id="sidebar-wrapper">
      <div className="sidebar-brand">
        <img src={assets.logo} alt="KukiHabun" height={56} width={56} style={{ borderRadius: 10 }} />
        <span className="sidebar-brand-name">KukiHabun</span>
      </div>
      <nav className="sidebar-nav">
        {navItem('/analytics', 'bi-bar-chart-line', 'Analytics')}
        {navItem('/orders',    'bi-bag',            'Orders')}
        {navItem('/foods',     'bi-grid',           'Available Foods')}
        {navItem('/users',     'bi-people',         'Users')}
        {navItem('/reviews',   'bi-star',           'Reviews')}
        {navItem('/chat',      'bi-chat-dots',      'Customer Chat')}
      </nav>
    </div>
  );
};

export default Sidebar;
