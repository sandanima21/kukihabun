import React, { useContext, useEffect, useRef, useState } from 'react';
import { StoreContext } from '../../context/StoreContext';
import { getMyOrders, cancelOrder, initiatePayment } from '../../service/orderservice';
import StripeCheckout from '../../components/StripeCheckout/StripeCheckout';
import { addReview } from '../../service/reviewservice';
import { toast } from 'react-toastify';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import './Orders.css';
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

const CancelButton = ({ orderId, token, onCancelled, cancelableUntil }) => {
  const [cancelling, setCancelling] = useState(false);
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, new Date(cancelableUntil) - new Date());
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemaining(`${mins}:${secs.toString().padStart(2, '0')}`);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [cancelableUntil]);

  const handleCancel = async () => {
    if (!window.confirm('Cancel this order? A refund will be processed within 3–5 business days.')) return;
    setCancelling(true);
    try {
      await cancelOrder(orderId, token);
      toast.success('Order cancelled. Refund initiated.');
      onCancelled();
    } catch {
      toast.error('Failed to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <button className="btn btn-sm btn-outline-danger" onClick={handleCancel} disabled={cancelling}>
      {cancelling
        ? <span className="spinner-border spinner-border-sm me-1"></span>
        : <i className="bi bi-x-circle me-1"></i>}
      Cancel ({remaining})
    </button>
  );
};

const PayNowButton = ({ order, token, onPaid }) => {
  const [loading, setLoading] = useState(false);
  const [stripeData, setStripeData] = useState(null);

  const handlePayNow = async () => {
    setLoading(true);
    try {
      const payData = await initiatePayment(order.id, token);
      setStripeData({
        clientSecret: payData.clientSecret,
        publishableKey: payData.publishableKey,
        amount: payData.amount,
        currency: payData.currency,
      });
    } catch {
      toast.error('Failed to initiate payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {stripeData && (
        <StripeCheckout
          clientSecret={stripeData.clientSecret}
          publishableKey={stripeData.publishableKey}
          amount={stripeData.amount}
          currency={stripeData.currency}
          onSuccess={() => { setStripeData(null); onPaid(); }}
          onClose={() => setStripeData(null)}
        />
      )}
      <button className="btn btn-sm btn-warning" onClick={handlePayNow} disabled={loading}>
        {loading
          ? <span className="spinner-border spinner-border-sm me-1" />
          : <i className="bi bi-credit-card me-1" />}
        Pay Now
      </button>
    </>
  );
};

const DeliveryTracker = ({ order }) => {
  const [driverPos, setDriverPos] = useState(
    order.deliveryPersonCurrentLat
      ? { lat: order.deliveryPersonCurrentLat, lng: order.deliveryPersonCurrentLng }
      : null
  );
  const stompRef = useRef(null);

  useEffect(() => {
    if (!order.deliveryPersonId) return;
    const client = new Client({
      webSocketFactory: () => new SockJS('http://localhost:8080/ws'),
      onConnect: () => {
        client.subscribe(`/topic/delivery/${order.id}`, (msg) => {
          const data = JSON.parse(msg.body);
          setDriverPos({ lat: data.lat, lng: data.lng });
        });
      },
    });
    client.activate();
    stompRef.current = client;
    return () => client.deactivate();
  }, [order.id, order.deliveryPersonId]);

  const hasDestination = order.deliveryLat && order.deliveryLng;
  const center = driverPos
    ? [driverPos.lat, driverPos.lng]
    : hasDestination
    ? [order.deliveryLat, order.deliveryLng]
    : null;

  if (!center && !driverPos) return null;

  return (
    <div className="mt-3">
      <small className="fw-semibold d-block mb-1">
        <i className="bi bi-broadcast me-1 text-success"></i>
        {driverPos ? 'Live: Delivery person location' : 'Delivery destination'}
      </small>
      <div style={{ height: 200, borderRadius: 10, overflow: 'hidden' }}>
        <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {driverPos && (
            <Marker position={[driverPos.lat, driverPos.lng]}>
              <Popup>Delivery person</Popup>
            </Marker>
          )}
          {hasDestination && (
            <Marker position={[order.deliveryLat, order.deliveryLng]}>
              <Popup>Your address</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
};

const STATUS_STEPS = ['PENDING', 'CONFIRMED', 'COOKING', 'READY', 'DELIVERED'];

const statusColor = {
  PENDING: 'secondary',
  CONFIRMED: 'primary',
  COOKING: 'warning',
  READY: 'success',
  DELIVERED: 'dark',
};

const ReviewModal = ({ item, orderId, token, onDone }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await addReview({ foodId: item.foodId, orderId, rating, comment }, token);
      toast.success('Review submitted!');
      onDone();
    } catch (e) {
      toast.error(e.response?.status === 409 ? 'Already reviewed this item.' : 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal fade" id={`reviewModal-${item.foodId}-${orderId}`} tabIndex="-1" aria-hidden="true">
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h6 className="modal-title">Review: {item.foodName}</h6>
            <button type="button" className="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div className="modal-body">
            <div className="mb-3">
              <label className="form-label">Rating</label>
              <div className="d-flex gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <i
                    key={n}
                    className={`bi ${n <= rating ? 'bi-star-fill text-warning' : 'bi-star'} fs-4`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setRating(n)}
                  />
                ))}
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label">Comment</label>
              <textarea className="form-control" rows="3" value={comment} onChange={e => setComment(e.target.value)} placeholder="Share your experience..." />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting && <span className="spinner-border spinner-border-sm me-2"></span>}Submit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// statusFilter: 'active' = non-delivered, 'delivered' = DELIVERED only, undefined = all
const Orders = ({ embedded = false, maxItems = null, statusFilter }) => {
  const { user, token, reorderItems } = useContext(StoreContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get('tab') === 'history' ? 'history' : 'active');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!token) return;
    try {
      const data = await getMyOrders(token);
      setOrders(data);
    } catch {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [token]);

  if (!user) {
    return (
      <div className={embedded ? 'py-3 text-center' : 'container py-5 text-center'}>
        <i className="bi bi-lock fs-1 text-muted"></i>
        <p className="mt-3">Please sign in to view your orders.</p>
      </div>
    );
  }

  if (loading) return <div className={embedded ? 'py-3 text-center' : 'container py-5 text-center'}><div className="spinner-border"></div></div>;

  const effectiveFilter = embedded ? statusFilter : (tab === 'history' ? 'delivered' : 'active');
  const isHistory = effectiveFilter === 'delivered';

  const filteredByStatus = effectiveFilter === 'active'
    ? orders.filter(o => o.status !== 'DELIVERED' && o.status !== 'CANCELLED')
    : effectiveFilter === 'delivered'
      ? orders.filter(o => o.status === 'DELIVERED')
      : orders;
  const displayOrders = maxItems ? filteredByStatus.slice(0, maxItems) : filteredByStatus;

  const handleOrderAgain = (order) => {
    reorderItems(order.items);
    navigate('/cart');
  };

  const inner = (
    <>
      {displayOrders.length === 0 ? (
        <div className="text-center py-5">
          <i className="bi bi-bag-x fs-1 text-muted"></i>
          <p className="mt-3 text-muted">{isHistory ? 'No order history yet.' : 'No active orders.'}</p>
          <Link to="/explore" className="btn btn-primary mt-2">Start Ordering</Link>
        </div>
      ) : (
        displayOrders.map(order => (
          <div key={order.id} className="card mb-4 shadow-sm">
            <div className="card-header d-flex justify-content-between align-items-center">
              <div>
                <small className="text-muted">Order #{order.id.slice(-8).toUpperCase()}</small>
                <span className={`badge bg-${statusColor[order.status]} ms-2`}>{order.status}</span>
              </div>
              <small className="text-muted">{new Date(order.createdAt).toLocaleDateString()}</small>
            </div>

            {/* Status tracker — only for active orders */}
            {!isHistory && (
              <div className="card-body border-bottom pb-3">
                <div className="order-tracker d-flex justify-content-between">
                  {STATUS_STEPS.map((step, i) => {
                    const stepIndex = STATUS_STEPS.indexOf(order.status);
                    const done = i <= stepIndex;
                    return (
                      <div key={step} className="text-center flex-fill">
                        <div className={`tracker-dot mx-auto ${done ? 'done' : ''}`}></div>
                        <small className={done ? 'fw-semibold' : 'text-muted'}>{step}</small>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="card-body">
              {order.items.map(item => (
                <div key={item.foodId} className="d-flex align-items-center justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-3">
                    <img src={item.foodImageUrl} alt={item.foodName} style={{ width: 50, height: 40, objectFit: 'cover', borderRadius: 6 }} />
                    <div>
                      <div className="fw-semibold">{item.foodName} × {item.quantity}</div>
                      {item.spiceLevel && <small className="text-muted">Spice: {item.spiceLevel}</small>}
                      {item.ingredientsToAvoid?.length > 0 && (
                        <small className="text-danger d-block">Avoid: {item.ingredientsToAvoid.join(', ')}</small>
                      )}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span>Rs.{(item.price * item.quantity).toFixed(2)}</span>
                    {isHistory && (
                      <>
                        <button
                          className="btn btn-sm btn-outline-warning"
                          data-bs-toggle="modal"
                          data-bs-target={`#reviewModal-${item.foodId}-${order.id}`}
                        >
                          <i className="bi bi-star me-1"></i>Review
                        </button>
                        <ReviewModal item={item} orderId={order.id} token={token} onDone={load} />
                      </>
                    )}
                  </div>
                </div>
              ))}

              <hr />
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span className="text-muted small">{order.orderType === 'delivery' ? `Delivery to: ${order.deliveryAddress}` : `Take-away · ${order.mobileNumber}`}</span>
                <div className="d-flex align-items-center gap-3">
                  {!isHistory && order.paymentStatus === 'UNPAID' && order.status !== 'CANCELLED' && (
                    <PayNowButton order={order} token={token} onPaid={load} />
                  )}
                  {!isHistory && order.paymentStatus === 'PAID' && order.cancelableUntil && new Date(order.cancelableUntil) > new Date() && order.status === 'PENDING' && (
                    <CancelButton orderId={order.id} token={token} onCancelled={load} cancelableUntil={order.cancelableUntil} />
                  )}
                  {isHistory && (
                    <button className="btn btn-sm btn-primary" onClick={() => handleOrderAgain(order)}>
                      <i className="bi bi-arrow-clockwise me-1"></i>Order Again
                    </button>
                  )}
                  <div className="text-end">
                    {!isHistory && order.paymentStatus === 'UNPAID' && (
                      <span className="badge bg-warning text-dark d-block mb-1">Unpaid</span>
                    )}
                    <strong>Total: Rs.{order.total.toFixed(2)}</strong>
                  </div>
                </div>
              </div>

              {!isHistory && order.orderType === 'delivery' && ['READY', 'DELIVERED'].includes(order.status) && (
                <DeliveryTracker order={order} />
              )}
            </div>
          </div>
        ))
      )}
    </>
  );

  if (embedded) return <div>{inner}</div>;

  return (
    <div className="container py-5">
      <div className="d-flex align-items-center gap-3 mb-4">
        <button
          className={`btn btn-sm ${tab === 'active' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setTab('active')}
        >
          <i className="bi bi-bag-check me-1"></i>Active Orders
        </button>
        <button
          className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={() => setTab('history')}
        >
          <i className="bi bi-clock-history me-1"></i>History
        </button>
      </div>
      {inner}
    </div>
  );
};

export default Orders;
