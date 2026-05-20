import React from 'react';

const Menubar = ({ toggleSidebar }) => {
  return (
    <nav className="navbar" style={{
      background: '#111',
      borderBottom: '1px solid rgba(201,168,76,0.15)',
      padding: '0.6rem 1rem',
      position: 'sticky',
      top: 0,
      zIndex: 100
    }}>
      <div className="container-fluid px-0">
        <button
          className="btn btn-sm"
          onClick={toggleSidebar}
          style={{ background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.2)', color: 'var(--gold)' }}
        >
          <i className="bi bi-list fs-5"></i>
        </button>
      </div>
    </nav>
  );
};

export default Menubar;
