import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { getFoodList } from '../../services/foodService';
import { toast } from 'react-toastify';

const StarRating = ({ value }) => (
  <span>
    {[1, 2, 3, 4, 5].map(n => (
      <i key={n} className={`bi ${n <= value ? 'bi-star-fill text-warning' : 'bi-star'} small`}
        style={n > value ? { color: 'rgba(255,255,255,0.2)' } : {}} />
    ))}
  </span>
);

const Reviews = () => {
  const [reviews, setReviews] = useState([]);
  const [foodMap, setFoodMap] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axios.get('http://localhost:8080/api/reviews').then(r => r.data),
      getFoodList().catch(() => []),
    ])
      .then(([reviewsData, foods]) => {
        setReviews(reviewsData);
        const map = {};
        foods.forEach(f => { map[f.id] = f.name; });
        setFoodMap(map);
      })
      .catch(() => toast.error('Failed to load reviews.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="py-5 text-center"><div className="spinner-border" style={{ color: 'var(--gold)' }}></div></div>;

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : 0;

  return (
    <div className="py-4 px-3">
      <div className="d-flex align-items-center gap-3 mb-4">
        <h4 className="mb-0 fw-bold">
          <i className="bi bi-star me-2" style={{ color: 'var(--gold)' }}></i>Food Reviews
        </h4>
        <span className="badge bg-secondary">{reviews.length}</span>
        {reviews.length > 0 && (
          <span className="text-muted small">Avg: <StarRating value={Math.round(avgRating)} /> <strong style={{ color: 'var(--gold)' }}>{avgRating}</strong></span>
        )}
      </div>

      {reviews.length === 0 ? (
        <div className="text-center py-5 text-muted">
          <i className="bi bi-star fs-1 d-block mb-2 opacity-25"></i>
          No reviews yet.
        </div>
      ) : (
        <div className="card">
          <table className="table table-hover mb-0 align-middle">
            <thead style={{ borderBottom: '1px solid rgba(201,168,76,0.15)' }}>
              <tr>
                <th>Customer</th>
                <th>Food</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map(r => (
                <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td className="align-middle">
                    <div className="d-flex align-items-center gap-2">
                      {r.userPicture
                        ? <img src={r.userPicture} alt={r.userName} width={28} height={28} className="rounded-circle" referrerPolicy="no-referrer" onError={e => { e.target.style.display = 'none'; }} />
                        : <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(201,168,76,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: 'var(--gold)', fontWeight: 700 }}>{r.userName?.charAt(0)}</div>
                      }
                      <small style={{ color: '#c8c4bc' }}>{r.userName}</small>
                    </div>
                  </td>
                  <td className="align-middle">
                    <span style={{ color: '#e0ddd4', fontSize: '0.85rem' }}>
                      {foodMap[r.foodId] || <span className="text-muted small">{r.foodId?.slice(-8) || '—'}</span>}
                    </span>
                  </td>
                  <td className="align-middle"><StarRating value={r.rating} /></td>
                  <td className="align-middle" style={{ maxWidth: 250, color: '#c8c4bc', fontSize: '0.85rem' }}>{r.comment || <span className="text-muted">—</span>}</td>
                  <td className="align-middle" style={{ color: 'rgba(200,196,188,0.6)', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Reviews;
