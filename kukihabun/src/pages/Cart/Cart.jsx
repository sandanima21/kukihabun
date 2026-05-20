import React, { useContext, useEffect, useRef, useState } from 'react';
import './Cart.css';
import { StoreContext } from '../../context/StoreContext';
import { Link, useNavigate } from 'react-router-dom';
import { placeOrder, initiatePayment } from '../../service/orderservice';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import StripeCheckout from '../../components/StripeCheckout/StripeCheckout';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

const NOMINATIM = 'https://nominatim.openstreetmap.org';

// City-first geocoding restricted to Sri Lanka.
// Splits address by comma, tries from rightmost part (city/town) leftward
// so "213/6, Kajugahayatadeniya, Puwakwatta Road, Meegoda" first tries "Meegoda" → best match.
const geocodeAddressSL = async (address) => {
  const parts = address.split(',').map(p => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const query = parts.slice(i).join(', ');
    try {
      const res = await fetch(
        `${NOMINATIM}/search?format=json&q=${encodeURIComponent(query)}&countrycodes=lk&limit=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await res.json();
      if (data.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch { /* try next suffix */ }
  }
  return null;
};

// Autocomplete suggestions — Sri Lanka only
const fetchSuggestions = async (query, signal) => {
  try {
    const res = await fetch(
      `${NOMINATIM}/search?format=json&q=${encodeURIComponent(query)}&countrycodes=lk&limit=5`,
      { headers: { 'Accept-Language': 'en' }, signal }
    );
    const data = await res.json();
    return data.map(d => ({ label: d.display_name, lat: parseFloat(d.lat), lng: parseFloat(d.lon) }));
  } catch { return []; }
};

const reverseGeocode = async (lat, lng) => {
  try {
    const res = await fetch(`${NOMINATIM}/reverse?format=json&lat=${lat}&lon=${lng}`, {
      headers: { 'Accept-Language': 'en' },
    });
    const data = await res.json();
    return data.display_name || null;
  } catch { return null; }
};

// Straight-line distance fallback
const haversineKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Real road distance via OSRM public server; falls back to Haversine on failure
const getRoadDistanceKm = async (lat1, lng1, lat2, lng2, signal) => {
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=false`,
      { signal }
    );
    const data = await res.json();
    if (data.code === 'Ok' && data.routes?.length > 0) {
      return { km: data.routes[0].distance / 1000, durationSec: data.routes[0].duration, isRoad: true };
    }
  } catch { /* fallback */ }
  return { km: haversineKm(lat1, lng1, lat2, lng2), durationSec: null, isRoad: false };
};

const MapViewUpdater = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) map.flyTo([lat, lng], 15, { duration: 1 });
  }, [lat, lng]);
  return null;
};

const LocationPicker = ({ onPick }) => {
  useMapEvents({
    async click(e) {
      const { lat, lng } = e.latlng;
      onPick(lat, lng, null);
      const address = await reverseGeocode(lat, lng);
      onPick(lat, lng, address);
    }
  });
  return null;
};

const RESTAURANT_LAT = 6.9271;
const RESTAURANT_LNG = 79.8612;

// Rs.150 for first 1 km, Rs.50 per each additional 0.5 km
const calcDeliveryFee = (km) => {
  if (!km || km <= 1) return 150;
  return 150 + Math.ceil((km - 1) / 0.5) * 50;
};

const Cart = () => {
  const { foodList, increaseQty, decreaseQty, removeFromCart, quantities, user, token } = useContext(StoreContext);
  const navigate = useNavigate();

  const [orderType, setOrderType] = useState('delivery');
  const [mobileNumber, setMobileNumber] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryLat, setDeliveryLat] = useState(null);
  const [deliveryLng, setDeliveryLng] = useState(null);
  const [geocoding, setGeocoding] = useState(false);
  const [distanceInfo, setDistanceInfo] = useState(null); // { km, durationSec, isRoad }
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [customizations, setCustomizations] = useState({});
  const [placing, setPlacing] = useState(false);
  const [stripeData, setStripeData] = useState(null);
  const pendingCartItems = useRef([]);
  const geocodeTimer = useRef(null);
  const suggestTimer = useRef(null);
  const suggestAbort = useRef(null);
  const roadAbort = useRef(null);

  const cartItems = foodList.filter(food => quantities[food.id] > 0);
  const subtotal = cartItems.reduce((acc, food) => acc + food.price * quantities[food.id], 0);
  const distKm = distanceInfo?.km ?? null;
  const deliveryFee = orderType === 'delivery' && subtotal > 0 ? calcDeliveryFee(distKm) : 0;
  const total = subtotal + deliveryFee;

  // Autocomplete suggestions — debounced, Sri Lanka only
  useEffect(() => {
    if (!deliveryAddress || deliveryAddress.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    clearTimeout(suggestTimer.current);
    if (suggestAbort.current) suggestAbort.current.abort();
    suggestTimer.current = setTimeout(async () => {
      const ac = new AbortController();
      suggestAbort.current = ac;
      const results = await fetchSuggestions(deliveryAddress, ac.signal);
      if (!ac.signal.aborted) {
        setSuggestions(results);
        setShowSuggestions(results.length > 0);
      }
    }, 500);
    return () => clearTimeout(suggestTimer.current);
  }, [deliveryAddress]);

  // Fallback geocode when no suggestion is selected — city-first parsing
  useEffect(() => {
    if (!deliveryAddress || deliveryAddress.length < 5) return;
    clearTimeout(geocodeTimer.current);
    geocodeTimer.current = setTimeout(async () => {
      setGeocoding(true);
      const result = await geocodeAddressSL(deliveryAddress);
      if (result) { setDeliveryLat(result.lat); setDeliveryLng(result.lng); }
      setGeocoding(false);
    }, 1200);
    return () => clearTimeout(geocodeTimer.current);
  }, [deliveryAddress]);

  // Road distance via OSRM whenever coordinates change; Haversine shown immediately
  useEffect(() => {
    if (!deliveryLat || !deliveryLng) { setDistanceInfo(null); return; }
    if (roadAbort.current) roadAbort.current.abort();
    const ac = new AbortController();
    roadAbort.current = ac;
    setDistanceInfo({ km: haversineKm(RESTAURANT_LAT, RESTAURANT_LNG, deliveryLat, deliveryLng), durationSec: null, isRoad: false });
    getRoadDistanceKm(RESTAURANT_LAT, RESTAURANT_LNG, deliveryLat, deliveryLng, ac.signal)
      .then(info => { if (!ac.signal.aborted) setDistanceInfo(info); });
    return () => ac.abort();
  }, [deliveryLat, deliveryLng]);

  const handleSuggestionSelect = (s) => {
    setDeliveryAddress(s.label);
    setDeliveryLat(s.lat);
    setDeliveryLng(s.lng);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleMapPick = (lat, lng, address) => {
    setDeliveryLat(lat);
    setDeliveryLng(lng);
    if (address) setDeliveryAddress(address);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const setSpice = (foodId, level) => {
    setCustomizations(prev => ({ ...prev, [foodId]: { ...prev[foodId], spiceLevel: level } }));
  };

  const toggleAvoid = (foodId, ingredient) => {
    setCustomizations(prev => {
      const current = prev[foodId]?.ingredientsToAvoid || [];
      const updated = current.includes(ingredient)
        ? current.filter(i => i !== ingredient)
        : [...current, ingredient];
      return { ...prev, [foodId]: { ...prev[foodId], ingredientsToAvoid: updated } };
    });
  };

  const handleCheckout = async () => {
    if (!user) {
      toast.warning('Please sign in to place an order.');
      return;
    }
    setPlacing(true);
    try {
      const items = cartItems.map(food => ({
        foodId: food.id,
        quantity: quantities[food.id],
        spiceLevel: customizations[food.id]?.spiceLevel || null,
        ingredientsToAvoid: customizations[food.id]?.ingredientsToAvoid || [],
      }));
      const order = await placeOrder({ items, orderType, deliveryAddress, deliveryLat, deliveryLng, mobileNumber }, token);
      const payData = await initiatePayment(order.id, token);
      pendingCartItems.current = [...cartItems];
      setStripeData({
        clientSecret: payData.clientSecret,
        publishableKey: payData.publishableKey,
        amount: payData.amount,
        currency: payData.currency,
      });
    } catch {
      toast.error('Failed to place order. Please try again.');
    } finally {
      setPlacing(false);
    }
  };

  const handlePaymentSuccess = () => {
    pendingCartItems.current.forEach(food => removeFromCart(food.id));
    setStripeData(null);
    navigate('/orders');
  };

  const handlePaymentClose = () => {
    toast.info('Payment cancelled. You can pay later from My Orders.');
    pendingCartItems.current.forEach(food => removeFromCart(food.id));
    setStripeData(null);
    navigate('/orders');
  };

  const distanceLabel = (() => {
    if (!distanceInfo) return 'Click map to pin location — or pick a suggestion';
    const km = distanceInfo.km.toFixed(1);
    const fee = calcDeliveryFee(distanceInfo.km);
    if (distanceInfo.isRoad) {
      const minutes = Math.ceil(distanceInfo.durationSec / 60) + 10;
      return `${km} km by road · Est. ${minutes} min · Fee: Rs.${fee}`;
    }
    const minutes = Math.ceil((distanceInfo.km / 25) * 60) + 10;
    return `~${km} km · Est. ${minutes} min · Fee: Rs.${fee}`;
  })();

  return (
    <div className="container py-5">
      {stripeData && (
        <StripeCheckout
          clientSecret={stripeData.clientSecret}
          publishableKey={stripeData.publishableKey}
          amount={stripeData.amount}
          currency={stripeData.currency}
          onSuccess={handlePaymentSuccess}
          onClose={handlePaymentClose}
        />
      )}
      <h1 className="mb-5">Your Shopping Cart</h1>
      <div className="row">
        <div className="col-lg-8">
          {cartItems.length === 0 ? (
            <div className="text-center py-5">
              <i className="bi bi-cart-x fs-1 text-muted"></i>
              <p className="mt-3 text-muted">Your cart is empty. Start adding some delicious food!</p>
              <Link to="/explore" className="btn btn-primary mt-2">Explore Menu</Link>
            </div>
          ) : (
            cartItems.map(food => (
              <div key={food.id} className="card mb-3">
                <div className="card-body">
                  <div className="row align-items-center mb-3">
                    <div className="col-md-2">
                      <img src={food.imageUrl} alt={food.name} className="img-fluid rounded" style={{ height: 60, objectFit: 'cover' }} />
                    </div>
                    <div className="col-md-4">
                      <h6 className="mb-0">{food.name}</h6>
                      <small className="text-muted">{food.category}</small>
                    </div>
                    <div className="col-md-3">
                      <div className="input-group input-group-sm">
                        <button className="btn btn-outline-secondary" onClick={() => decreaseQty(food.id)}>-</button>
                        <input type="text" className="form-control text-center" value={quantities[food.id]} readOnly style={{ maxWidth: 50 }} />
                        <button className="btn btn-outline-secondary" onClick={() => increaseQty(food.id)}>+</button>
                      </div>
                    </div>
                    <div className="col-md-2 text-end">
                      <strong>Rs.{(food.price * quantities[food.id]).toFixed(2)}</strong>
                    </div>
                    <div className="col-md-1 text-end">
                      <button className="btn btn-sm btn-outline-danger" onClick={() => removeFromCart(food.id)}>
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </div>

                  {(food.customizationOptions?.customizables?.length > 0 ||
                    food.customizationOptions?.spiceLevels?.length > 0 ||
                    food.customizationOptions?.ingredientsToAvoid?.length > 0) && (
                    <div className="border-top pt-3">
                      <small className="fw-semibold text-muted d-block mb-2"><i className="bi bi-sliders me-1"></i>Customize (optional)</small>
                      <div className="row g-2">
                        {food.customizationOptions?.customizables?.map(c => (
                          <div key={c.thing} className="col-md-6">
                            <label className="form-label small mb-1">{c.thing}</label>
                            <div className="d-flex flex-wrap gap-1">
                              {c.options.map(opt => (
                                <button key={opt} type="button"
                                  className={`btn btn-sm ${customizations[food.id]?.[c.thing] === opt ? 'btn-primary' : 'btn-outline-secondary'}`}
                                  onClick={() => setCustomizations(prev => ({ ...prev, [food.id]: { ...prev[food.id], [c.thing]: opt } }))}>
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                        {food.customizationOptions?.spiceLevels?.length > 0 && (
                          <div className="col-md-6">
                            <label className="form-label small mb-1">Spice Level</label>
                            <div className="d-flex flex-wrap gap-1">
                              {food.customizationOptions.spiceLevels.map(level => (
                                <button key={level} type="button"
                                  className={`btn btn-sm ${customizations[food.id]?.spiceLevel === level ? 'btn-warning' : 'btn-outline-secondary'}`}
                                  onClick={() => setSpice(food.id, level)}>
                                  {level}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {food.customizationOptions?.ingredientsToAvoid?.length > 0 && (
                          <div className="col-md-6">
                            <label className="form-label small mb-1">Avoid Ingredients</label>
                            <div className="d-flex flex-wrap gap-1">
                              {food.customizationOptions.ingredientsToAvoid.map(ing => (
                                <button key={ing} type="button"
                                  className={`btn btn-sm ${(customizations[food.id]?.ingredientsToAvoid || []).includes(ing) ? 'btn-danger' : 'btn-outline-secondary'}`}
                                  onClick={() => toggleAvoid(food.id, ing)}>
                                  {ing}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {cartItems.length > 0 && (
            <Link to="/" className="btn btn-outline-primary mt-2">
              <i className="bi bi-arrow-left me-2"></i>Continue Shopping
            </Link>
          )}
        </div>

        <div className="col-lg-4">
          <div className="card cart-summary">
            <div className="card-body">
              <h5 className="card-title mb-4">Order Summary</h5>

              <div className="btn-group w-100 mb-4" role="group">
                <button type="button" className={`btn ${orderType === 'takeaway' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setOrderType('takeaway')}>
                  Take-away
                </button>
                <button type="button" className={`btn ${orderType === 'delivery' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setOrderType('delivery')}>
                  Delivery
                </button>
              </div>

              {orderType === 'takeaway' && (
                <div className="mb-3">
                  <label className="form-label">Mobile Number <span className="text-danger">*</span></label>
                  <input type="tel" className="form-control" placeholder="Enter your mobile number" value={mobileNumber} onChange={e => setMobileNumber(e.target.value)} />
                </div>
              )}

              {orderType === 'delivery' && (
                <div className="mb-3">
                  <label className="form-label">
                    Delivery Address <span className="text-danger">*</span>
                    {geocoding && <span className="spinner-border spinner-border-sm ms-2" style={{ width: 12, height: 12, borderWidth: 2 }} />}
                  </label>
                  <div className="position-relative">
                    <textarea
                      className="form-control mb-1"
                      rows="2"
                      placeholder="e.g. 213/6, Puwakwatta Road, Meegoda"
                      value={deliveryAddress}
                      onChange={e => setDeliveryAddress(e.target.value)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                      onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                    />
                    {showSuggestions && (
                      <ul className="list-group position-absolute w-100" style={{ zIndex: 9999, top: '100%', maxHeight: 200, overflowY: 'auto', borderRadius: 6 }}>
                        {suggestions.map((s, i) => (
                          <li
                            key={i}
                            className="list-group-item list-group-item-action py-2 px-3"
                            style={{ fontSize: '0.8rem', cursor: 'pointer', background: '#1e1e1e', color: '#f0ece0', border: '1px solid rgba(201,168,76,0.2)' }}
                            onMouseDown={() => handleSuggestionSelect(s)}
                          >
                            <i className="bi bi-geo-alt me-2" style={{ color: 'var(--gold)' }}></i>
                            {s.label.length > 75 ? s.label.slice(0, 75) + '…' : s.label}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <small style={{ color: 'var(--gold)' }}>
                    <i className="bi bi-pin-map me-1"></i>
                    {distanceLabel}
                  </small>
                  <div style={{ height: 200, borderRadius: 8, overflow: 'hidden', marginTop: 8 }}>
                    <MapContainer
                      center={[RESTAURANT_LAT, RESTAURANT_LNG]}
                      zoom={13}
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                      <MapViewUpdater lat={deliveryLat} lng={deliveryLng} />
                      <LocationPicker onPick={handleMapPick} />
                      {deliveryLat && <Marker position={[deliveryLat, deliveryLng]} />}
                    </MapContainer>
                  </div>
                </div>
              )}

              <div className="d-flex justify-content-between mb-2">
                <span>Subtotal</span><span>Rs.{subtotal.toFixed(2)}</span>
              </div>
              {orderType === 'delivery' && (
                <div className="d-flex justify-content-between mb-2">
                  <span>Delivery Fee</span><span>Rs.{deliveryFee.toFixed(2)}</span>
                </div>
              )}
              <hr />
              <div className="d-flex justify-content-between mb-4">
                <strong>Total</strong><strong>Rs.{total.toFixed(2)}</strong>
              </div>

              <button
                className="btn btn-primary w-100"
                disabled={
                  cartItems.length === 0 || placing ||
                  (orderType === 'takeaway' && !mobileNumber) ||
                  (orderType === 'delivery' && !deliveryAddress && !deliveryLat)
                }
                onClick={handleCheckout}
              >
                {placing && <span className="spinner-border spinner-border-sm me-2"></span>}
                Place Order
              </button>

              {!user && (
                <p className="text-muted text-center mt-2 small">
                  <i className="bi bi-info-circle me-1"></i>Sign in required to place an order.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
