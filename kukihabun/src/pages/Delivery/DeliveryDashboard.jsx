import React, { useContext, useEffect, useRef, useState } from 'react';
import { StoreContext } from '../../context/StoreContext';
import { toast } from 'react-toastify';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

const API = 'http://localhost:8080';

const validatePw = (pw) => {
  if (pw.length < 8) return 'At least 8 characters required.';
  if (!/[A-Z]/.test(pw)) return 'Must include an uppercase letter.';
  if (!/[a-z]/.test(pw)) return 'Must include a lowercase letter.';
  if (!/[0-9]/.test(pw)) return 'Must include a number.';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Must include a special character.';
  return null;
};

/* ── Password change modal ── */
const ChangePasswordModal = ({ userId, token, onDone }) => {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    const err = validatePw(pw);
    if (err) { toast.error(err); return; }
    if (pw !== confirm) { toast.error('Passwords do not match.'); return; }
    setSaving(true);
    try {
      await axios.post(`${API}/api/users/${userId}/change-password`, { password: pw }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success('Password updated! Welcome to your dashboard.');
      onDone();
    } catch {
      toast.error('Failed to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#1a1a1a', border: '1px solid rgba(201,168,76,0.35)', borderRadius: 18, padding: '2rem', width: 380, maxWidth: '92vw', boxShadow: '0 30px 80px rgba(0,0,0,0.8)' }}>
        <div className="text-center mb-4">
          <i className="bi bi-key-fill fs-2 mb-2 d-block" style={{ color: 'var(--gold)' }}></i>
          <h5 className="fw-bold mb-1">Create Your Password</h5>
          <p className="small text-muted mb-0">The admin has set a temporary password. Please create your own to continue.</p>
        </div>
        <form onSubmit={handleSave}>
          <div className="mb-3">
            <label className="form-label small">New Password</label>
            <div className="input-group">
              <input type={showPw ? 'text' : 'password'} className="form-control" value={pw} onChange={e => setPw(e.target.value)}
                placeholder="Enter new password" required />
              <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPw(v => !v)}>
                <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`}></i>
              </button>
            </div>
          </div>
          <div className="mb-4">
            <label className="form-label small">Confirm Password</label>
            <input type="password" className="form-control" value={confirm} onChange={e => setConfirm(e.target.value)}
              placeholder="Confirm new password" required />
          </div>
          <div className="pw-hint small text-muted mb-3">
            8+ chars · uppercase · lowercase · number · special character
          </div>
          <button type="submit" className="btn btn-primary w-100" disabled={saving}>
            {saving ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-check-circle me-2"></i>}
            Set Password &amp; Continue
          </button>
        </form>
      </div>
    </div>
  );
};

const NAV = [
  { id: 'orders',  icon: 'bi-bag-check',    label: 'Orders',  badge: 'READY'     },
  { id: 'history', icon: 'bi-clock-history', label: 'History', badge: 'DELIVERED' },
  { id: 'reviews', icon: 'bi-star',          label: 'Reviews'                     },
];

const DeliveryDashboard = () => {
  const { user, token, login } = useContext(StoreContext);
  const [orders, setOrders] = useState([]);
  const [activeSection, setActiveSection] = useState('orders');
  const [sharing, setSharing] = useState(false);
  const [sharingOrderId, setSharingOrderId] = useState(null);
  const stompRef = useRef(null);
  const watchIdRef = useRef(null);

  const mustChange = user?.mustChangePassword === true;

  const load = async () => {
    try {
      const res = await fetch(`${API}/api/delivery/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setOrders(data);
    } catch {
      toast.error('Failed to load orders.');
    }
  };

  useEffect(() => {
    load();
    const iv = setInterval(load, 15000);
    return () => clearInterval(iv);
  }, []);

  const assignSelf = async (orderId) => {
    try {
      await fetch(`${API}/api/delivery/orders/${orderId}/assign`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ deliveryPersonId: user.id }),
      });
      toast.success('Assigned.');
      load();
    } catch { toast.error('Failed to assign.'); }
  };

  const startSharing = (orderId) => {
    if (!navigator.geolocation) { toast.error('Geolocation not supported.'); return; }
    const client = new Client({
      webSocketFactory: () => new SockJS(`${API}/ws`),
      onConnect: () => {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => client.publish({
            destination: `/app/delivery/${orderId}/location`,
            body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          }),
          () => toast.error('Location error'),
          { enableHighAccuracy: true, maximumAge: 5000 }
        );
        toast.success('Location sharing started.');
      },
    });
    client.activate();
    stompRef.current = client;
    setSharing(true);
    setSharingOrderId(orderId);
  };

  const stopSharing = () => {
    if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
    if (stompRef.current) stompRef.current.deactivate();
    setSharing(false);
    setSharingOrderId(null);
    toast.info('Location sharing stopped.');
  };

  const sideNavStyle = (id) => ({
    display: 'flex', alignItems: 'center', gap: '0.75rem',
    padding: '0.7rem 1.1rem', borderRadius: 10,
    cursor: 'pointer',
    background: activeSection === id ? 'rgba(201,168,76,0.12)' : 'transparent',
    color: activeSection === id ? 'var(--gold)' : 'rgba(240,236,224,0.65)',
    border: 'none', width: '100%', textAlign: 'left',
    fontFamily: 'Poppins, sans-serif',
    fontWeight: activeSection === id ? 600 : 400,
    fontSize: '0.9rem',
    transition: 'all 0.2s',
    borderLeft: activeSection === id ? '3px solid var(--gold)' : '3px solid transparent',
  });

  const readyOrders = orders.filter(o => o.status === 'READY');
  const deliveredOrders = orders.filter(o => o.status === 'DELIVERED');

  const OrderCard = ({ order }) => (
    <div className="card mb-3" style={{ border: '1px solid rgba(201,168,76,0.15)', background: '#181818' }}>
      <div className="card-header d-flex justify-content-between align-items-center" style={{ background: '#1e1e1e', borderBottom: '1px solid rgba(201,168,76,0.1)' }}>
        <div>
          <span className="fw-bold me-2" style={{ color: 'var(--gold)' }}>#{order.id.slice(-8).toUpperCase()}</span>
          <span className={`badge ${order.status === 'READY' ? 'bg-success' : 'bg-secondary'}`}>{order.status}</span>
        </div>
        <small style={{ color: 'rgba(200,196,188,0.6)' }}>{new Date(order.createdAt).toLocaleString()}</small>
      </div>
      <div className="card-body">
        {/* Items */}
        {order.items.map((item, i) => (
          <div key={i} className="d-flex align-items-center gap-3 py-2 border-bottom" style={{ borderColor: 'rgba(255,255,255,0.06) !important' }}>
            <img src={item.foodImageUrl} alt="" style={{ width: 40, height: 34, objectFit: 'cover', borderRadius: 4 }} />
            <div className="flex-fill">
              <span style={{ color: '#e0ddd4', fontWeight: 600 }}>{item.foodName}</span>
              <span className="ms-2" style={{ color: 'rgba(200,196,188,0.6)' }}>×{item.quantity}</span>
            </div>
          </div>
        ))}

        {/* Delivery details */}
        {order.status === 'READY' && (
          <div className="mt-3 p-3 rounded" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.15)' }}>
            <div className="row g-2 mb-2">
              <div className="col-sm-6">
                <small style={{ color: 'rgba(200,196,188,0.5)' }}>Customer</small>
                <div style={{ color: '#e0ddd4', fontWeight: 600, fontSize: '0.9rem' }}>{order.userName}</div>
              </div>
              {order.mobileNumber && (
                <div className="col-sm-6">
                  <small style={{ color: 'rgba(200,196,188,0.5)' }}>Phone</small>
                  <div><a href={`tel:${order.mobileNumber}`} style={{ color: 'var(--gold)', fontWeight: 600, fontSize: '0.9rem', textDecoration: 'none' }}>{order.mobileNumber}</a></div>
                </div>
              )}
            </div>
            {order.deliveryAddress && (
              <div className="mb-2">
                <small style={{ color: 'rgba(200,196,188,0.5)' }}>Address</small>
                <div style={{ color: '#c8c4bc', fontSize: '0.9rem' }}>{order.deliveryAddress}</div>
              </div>
            )}
            {order.deliveryLat && order.deliveryLng && (
              <div style={{ height: 180, borderRadius: 8, overflow: 'hidden', marginBottom: '0.75rem' }}>
                <MapContainer center={[order.deliveryLat, order.deliveryLng]} zoom={15} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[order.deliveryLat, order.deliveryLng]}>
                    <Popup>Delivery destination</Popup>
                  </Marker>
                </MapContainer>
              </div>
            )}
            <div className="d-flex gap-2 flex-wrap">
              {!order.deliveryPersonId && (
                <button className="btn btn-sm btn-outline-primary" onClick={() => assignSelf(order.id)}>
                  <i className="bi bi-person-check me-1"></i>Assign to Me
                </button>
              )}
              {sharing && sharingOrderId === order.id ? (
                <button className="btn btn-sm btn-danger" onClick={stopSharing}>
                  <i className="bi bi-broadcast me-1"></i>Stop Sharing
                </button>
              ) : (
                <button className="btn btn-sm btn-success" disabled={sharing} onClick={() => startSharing(order.id)}>
                  <i className="bi bi-geo-alt me-1"></i>Share Location
                </button>
              )}
            </div>
          </div>
        )}

        <div className="d-flex justify-content-end mt-2">
          <strong style={{ color: 'var(--gold)' }}>Rs.{order.total.toFixed(2)}</strong>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Force password change modal */}
      {mustChange && (
        <ChangePasswordModal
          userId={user.id}
          token={token}
          onDone={() => {
            // Update user in context to clear mustChangePassword
            login({ ...user, mustChangePassword: false }, token);
          }}
        />
      )}

      <div style={{ display: 'flex', minHeight: 'calc(100vh - 80px)' }}>
        {/* Left sidebar */}
        <aside style={{ width: 220, flexShrink: 0, background: 'var(--surface)', borderRight: '1px solid var(--border)', padding: '2rem 1rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ padding: '1rem', background: 'rgba(201,168,76,0.08)', borderRadius: 12, border: '1px solid rgba(201,168,76,0.15)', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {user?.picture
                ? <img src={user.picture} alt="" width={40} height={40} className="rounded-circle" referrerPolicy="no-referrer" />
                : <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', fontWeight: 700 }}>{user?.name?.charAt(0)}</div>
              }
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text)' }}>{user?.name?.split(' ')[0]}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Delivery</div>
              </div>
            </div>
          </div>

          {NAV.map(item => (
            <button key={item.id} style={sideNavStyle(item.id)} onClick={() => setActiveSection(item.id)}>
              <i className={`bi ${item.icon}`}></i>
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge && (
                <span className="badge rounded-pill" style={{ background: 'rgba(201,168,76,0.2)', color: 'var(--gold)', fontSize: '0.65rem' }}>
                  {orders.filter(o => o.status === item.badge).length}
                </span>
              )}
            </button>
          ))}

          <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
            <button className="btn btn-sm btn-outline-secondary w-100" onClick={load}>
              <i className="bi bi-arrow-clockwise me-1"></i>Refresh
            </button>
          </div>
        </aside>

        {/* Main */}
        <main style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
          {activeSection === 'orders' && (
            <div>
              <h5 className="fw-bold mb-4">
                <i className="bi bi-bag-check me-2" style={{ color: 'var(--gold)' }}></i>
                Ready for Delivery
                {readyOrders.length > 0 && <span className="badge bg-success ms-2">{readyOrders.length}</span>}
              </h5>
              {readyOrders.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-inbox fs-1 d-block mb-2 opacity-25"></i>
                  No orders ready for delivery.
                </div>
              ) : readyOrders.map(order => <OrderCard key={order.id} order={order} />)}
            </div>
          )}

          {activeSection === 'history' && (
            <div>
              <h5 className="fw-bold mb-4">
                <i className="bi bi-clock-history me-2" style={{ color: 'var(--gold)' }}></i>Delivery History
              </h5>
              {deliveredOrders.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-inbox fs-1 d-block mb-2 opacity-25"></i>
                  No completed deliveries yet.
                </div>
              ) : deliveredOrders.map(order => <OrderCard key={order.id} order={order} />)}
            </div>
          )}

          {activeSection === 'reviews' && (
            <div>
              <h5 className="fw-bold mb-4">
                <i className="bi bi-star me-2" style={{ color: 'var(--gold)' }}></i>My Reviews
              </h5>
              <div className="text-center py-5 text-muted">
                <i className="bi bi-star fs-1 d-block mb-2 opacity-25"></i>
                <p>Customer reviews for your deliveries will appear here.</p>
                <p className="small">This feature requires the review system to include delivery ratings.</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
};

export default DeliveryDashboard;
