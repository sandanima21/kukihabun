import React, { useState, useEffect, useContext } from 'react';
import { useParams } from 'react-router-dom';
import { fetchFoodDetails } from '../../service/foodservice';
import { getReviewsByFood } from '../../service/reviewservice';
import { StoreContext } from '../../context/StoreContext';

const StarRating = ({ value }) => (
  <span>
    {[1, 2, 3, 4, 5].map(n => (
      <i key={n} className={`bi ${n <= value ? 'bi-star-fill text-warning' : 'bi-star text-muted'}`} />
    ))}
  </span>
);

const FoodDetails = () => {
  const { id } = useParams();
  const { increaseQty, decreaseQty, quantities } = useContext(StoreContext);
  const [data, setData] = useState({});
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [food, rev] = await Promise.all([fetchFoodDetails(id), getReviewsByFood(id)]);
        setData(food);
        setReviews(rev);
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, [id]);

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  return (
    <section className="py-5">
      <div className="container px-4 px-lg-5 my-5">
        <div className="row gx-4 gx-lg-5 align-items-center">
          <div className="col-md-6">
            <img className="card-img-top mb-5 mb-md-0 rounded" src={data.imageUrl} alt={data.name} />
          </div>
          <div className="col-md-6">
            <div className="small mb-1">
              Category: <span className="badge text-bg-warning">{data.category}</span>
            </div>
            <h1 className="display-5 fw-bolder">{data.name}</h1>
            {avgRating && (
              <div className="d-flex align-items-center gap-2 mb-2">
                <StarRating value={Math.round(avgRating)} />
                <span className="fw-semibold">{avgRating}</span>
                <span className="text-muted small">({reviews.length} reviews)</span>
              </div>
            )}
            <div className="fs-5 mb-4">
              <span className="fw-bold">Rs. {data.price}</span>
            </div>
            <p className="lead">{data.description}</p>

            {/* Customization options */}
            {data.customizationOptions?.customizables?.length > 0 && (
              <div className="mb-4 p-3 rounded" style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.15)' }}>
                <div className="small fw-semibold mb-2" style={{ color: 'var(--gold)' }}>
                  <i className="bi bi-sliders2 me-1"></i>Available Customizations
                </div>
                {data.customizationOptions.customizables.map(c => (
                  <div key={c.thing} className="mb-2">
                    <span className="small fw-semibold me-2">{c.thing}:</span>
                    {c.options.map(opt => (
                      <span key={opt} className="badge me-1" style={{ background: 'rgba(255,255,255,0.08)', color: '#c8c4bc', fontSize: '0.75rem' }}>{opt}</span>
                    ))}
                  </div>
                ))}
                <small className="text-muted">Customizations can be selected when adding to cart.</small>
              </div>
            )}

            <div className="d-flex align-items-center gap-3 mt-3">
              {quantities[id] > 0 ? (
                <div className="d-flex align-items-center gap-2">
                  <button className="btn btn-outline-danger btn-sm" onClick={() => decreaseQty(id)}>-</button>
                  <span className="fw-bold fs-5">{quantities[id]}</span>
                  <button className="btn btn-outline-success btn-sm" onClick={() => increaseQty(id)}>+</button>
                </div>
              ) : (
                <button className="btn btn-primary" onClick={() => increaseQty(id)}>
                  <i className="bi bi-cart-plus me-2"></i>Add to Cart
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <h4 className="mb-4">
            Customer Reviews
            {reviews.length > 0 && <span className="text-muted fs-6 ms-2">({reviews.length})</span>}
          </h4>
          {reviews.length === 0 ? (
            <p className="text-muted">No reviews yet. Order this dish and be the first to review!</p>
          ) : (
            <div className="row">
              {reviews.map(review => (
                <div key={review.id} className="col-md-6 mb-3">
                  <div className="card h-100">
                    <div className="card-body">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <img
                          src={review.userPicture}
                          alt={review.userName}
                          width={36} height={36}
                          className="rounded-circle"
                          referrerPolicy="no-referrer"
                          onError={e => { e.target.style.display = 'none'; }}
                        />
                        <div>
                          <div className="fw-semibold small">{review.userName}</div>
                          <StarRating value={review.rating} />
                        </div>
                        <span className="ms-auto text-muted small">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mb-0 small">{review.comment}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default FoodDetails;
