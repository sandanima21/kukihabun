import axios from "axios";

const API_URL = "http://localhost:8080/api/orders";

const authHeader = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

export const placeOrder = async (orderData, token) => {
    const response = await axios.post(API_URL, orderData, authHeader(token));
    return response.data;
};

export const getMyOrders = async (token) => {
    const response = await axios.get(`${API_URL}/my`, authHeader(token));
    return response.data;
};

export const getAllOrders = async () => {
    const response = await axios.get(API_URL);
    return response.data;
};

export const updateOrderStatus = async (orderId, status) => {
    const response = await axios.patch(`${API_URL}/${orderId}/status`, { status });
    return response.data;
};

export const cancelOrder = async (orderId, token) => {
    const response = await axios.post(`http://localhost:8080/api/payments/cancel/${orderId}`, {}, authHeader(token));
    return response.data;
};

export const initiatePayment = async (orderId, token) => {
    const response = await axios.post(`http://localhost:8080/api/payments/initiate/${orderId}`, {}, authHeader(token));
    return response.data;
};
