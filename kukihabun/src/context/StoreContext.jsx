import { createContext, useEffect, useState } from "react";
import { fetchFoodList } from "../service/foodservice";

export const StoreContext = createContext(null);

const cartKey = (userId) => `kukihabun_cart_${userId || 'guest'}`;

export const StoreProvider = ({ children }) => {
  const [foodList, setFoodList] = useState([]);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("kukihabun_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("kukihabun_token") || null);

  // Load quantities from the user-specific cart key
  const [quantities, setQuantities] = useState(() => {
    const saved = localStorage.getItem("kukihabun_user");
    const u = saved ? JSON.parse(saved) : null;
    const cart = localStorage.getItem(cartKey(u?.id));
    return cart ? JSON.parse(cart) : {};
  });

  // Persist cart whenever quantities or user changes
  useEffect(() => {
    localStorage.setItem(cartKey(user?.id), JSON.stringify(quantities));
  }, [quantities, user]);

  const login = (userData, jwtToken) => {
    setUser(userData);
    setToken(jwtToken);
    localStorage.setItem("kukihabun_user", JSON.stringify(userData));
    localStorage.setItem("kukihabun_token", jwtToken);
    // Load this user's saved cart
    const saved = localStorage.getItem(cartKey(userData?.id));
    setQuantities(saved ? JSON.parse(saved) : {});
  };

  const logout = (navigateFn) => {
    localStorage.setItem(cartKey(user?.id), JSON.stringify(quantities));
    setUser(null);
    setToken(null);
    setQuantities({});
    localStorage.removeItem("kukihabun_user");
    localStorage.removeItem("kukihabun_token");
    if (navigateFn) navigateFn('/');
  };

  const increaseQty = (foodId) =>
    setQuantities(prev => ({ ...prev, [foodId]: (prev[foodId] || 0) + 1 }));

  const decreaseQty = (foodId) =>
    setQuantities(prev => ({ ...prev, [foodId]: prev[foodId] > 1 ? prev[foodId] - 1 : 0 }));

  const removeItem = (foodId) =>
    setQuantities(prev => ({ ...prev, [foodId]: 0 }));

  const removeFromCart = (foodId) =>
    setQuantities(prev => { const u = { ...prev }; delete u[foodId]; return u; });

  const reorderItems = (items) =>
    setQuantities(prev => {
      const next = { ...prev };
      items.forEach(item => { next[item.foodId] = (next[item.foodId] || 0) + item.quantity; });
      return next;
    });

  useEffect(() => {
    fetchFoodList().then(setFoodList).catch(() => {});
  }, []);

  return (
    <StoreContext.Provider value={{
      foodList, increaseQty, decreaseQty, removeItem,
      quantities, removeFromCart, reorderItems, user, token, login, logout,
    }}>
      {children}
    </StoreContext.Provider>
  );
};
