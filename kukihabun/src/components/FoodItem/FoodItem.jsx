import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StoreContext } from '../../context/StoreContext';
import './FoodItem.css';

const FoodItem = ({ food }) => {
  const { increaseQty, decreaseQty, quantities, user } = useContext(StoreContext);
  const navigate = useNavigate();
  const [showCustomizePrompt, setShowCustomizePrompt] = useState(false);
  const hasCustomizations = food.customizationOptions &&
    ((food.customizationOptions.spiceLevels?.length > 0) ||
     (food.customizationOptions.ingredientsToAvoid?.length > 0));

  const handleAdd = () => {
    if (!user) { navigate('/signin'); return; }
    if (hasCustomizations) {
      setShowCustomizePrompt(true);
    } else {
      increaseQty(food.id);
    }
  };

  const addWithoutCustomize = () => {
    setShowCustomizePrompt(false);
    increaseQty(food.id);
  };

  const goToDetails = () => {
    setShowCustomizePrompt(false);
    navigate(`/food/${food.id}`);
  };

  return (
    <div className="col-12 col-sm-6 col-md-4 col-lg-3 mb-4 d-flex justify-content-center">
      <div className="card food-item-card h-100">
        <Link to={`/food/${food.id}`}>
          <img
            src={food.imageUrl || 'https://via.placeholder.com/320x200'}
            className="card-img-top food-item-image"
            alt={food.name || 'Food Image'}
          />
        </Link>
        <div className="card-body d-flex flex-column">
          <h5 className="card-title">{food.name}</h5>
          <p className="card-text text-muted small flex-fill">{food.description}</p>
          <div className="d-flex justify-content-between align-items-center mt-2">
            <span className="h5 mb-0 fw-bold">Rs.{food.price}</span>
            {food.averageRating > 0 && (
              <div className="d-flex align-items-center gap-1">
                <i className="bi bi-star-fill text-warning small"></i>
                <small className="text-muted">{food.averageRating?.toFixed(1)}</small>
              </div>
            )}
          </div>
        </div>
        <div className="card-footer d-flex justify-content-between align-items-center bg-transparent border-top">
          <Link className="btn btn-outline-primary btn-sm" to={`/food/${food.id}`}>Details</Link>
          {quantities[food.id] > 0 ? (
            <div className="d-flex align-items-center gap-2">
              <button className="btn btn-danger btn-sm" onClick={() => decreaseQty(food.id)}>
                <i className="bi bi-dash-circle"></i>
              </button>
              <span className="fw-bold">{quantities[food.id]}</span>
              <button className="btn btn-success btn-sm" onClick={() => increaseQty(food.id)}>
                <i className="bi bi-plus-circle"></i>
              </button>
            </div>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={handleAdd}>
              <i className="bi bi-cart-plus me-1"></i>Add
            </button>
          )}
        </div>
      </div>

      {/* Customize prompt */}
      {showCustomizePrompt && (
        <div className="customize-backdrop" onClick={() => setShowCustomizePrompt(false)}>
          <div className="customize-prompt" onClick={e => e.stopPropagation()}>
            <div className="mb-3 text-center">
              <i className="bi bi-sliders2 fs-2 mb-2" style={{ color: 'var(--gold)' }}></i>
              <h6 className="fw-bold mb-1">Customize your order?</h6>
              <p className="small text-muted mb-0">This dish has customization options available.</p>
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-primary flex-fill btn-sm" onClick={goToDetails}>
                <i className="bi bi-sliders2 me-1"></i>Yes, Customize
              </button>
              <button className="btn btn-outline-secondary flex-fill btn-sm" onClick={addWithoutCustomize}>
                <i className="bi bi-cart-plus me-1"></i>No, Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodItem;
