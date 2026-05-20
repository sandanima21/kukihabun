package in.erandi.kukihabunapi.service;

import in.erandi.kukihabunapi.entity.FoodEntity;
import in.erandi.kukihabunapi.entity.OrderEntity;
import in.erandi.kukihabunapi.entity.OrderItemEntity;
import in.erandi.kukihabunapi.entity.UserEntity;
import in.erandi.kukihabunapi.io.OrderItemRequest;
import in.erandi.kukihabunapi.io.OrderItemResponse;
import in.erandi.kukihabunapi.io.OrderRequest;
import in.erandi.kukihabunapi.io.OrderResponse;
import in.erandi.kukihabunapi.repository.FoodRepository;
import in.erandi.kukihabunapi.repository.OrderRepository;
import in.erandi.kukihabunapi.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class OrderServiceImpl implements OrderService {

    private final OrderRepository orderRepository;
    private final FoodRepository foodRepository;
    private final UserRepository userRepository;

    public OrderServiceImpl(OrderRepository orderRepository, FoodRepository foodRepository, UserRepository userRepository) {
        this.orderRepository = orderRepository;
        this.foodRepository = foodRepository;
        this.userRepository = userRepository;
    }

    @Override
    public OrderResponse placeOrder(String userId, OrderRequest request) {
        List<OrderItemEntity> items = request.getItems().stream()
                .map(itemReq -> buildOrderItem(itemReq))
                .collect(Collectors.toList());

        double subtotal = items.stream()
                .mapToDouble(i -> i.getPrice() * i.getQuantity())
                .sum();
        double deliveryFee = "delivery".equals(request.getOrderType()) ? 10.0 : 0.0;
        double total = subtotal + deliveryFee;

        OrderEntity order = OrderEntity.builder()
                .userId(userId)
                .items(items)
                .orderType(request.getOrderType())
                .deliveryAddress(request.getDeliveryAddress())
                .deliveryLat(request.getDeliveryLat())
                .deliveryLng(request.getDeliveryLng())
                .mobileNumber(request.getMobileNumber())
                .subtotal(subtotal)
                .deliveryFee(deliveryFee)
                .total(total)
                .build();

        return toResponse(orderRepository.save(order));
    }

    @Override
    public List<OrderResponse> getOrdersByUser(String userId) {
        return orderRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Override
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Override
    public OrderResponse updateOrderStatus(String orderId, String status) {
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        order.setStatus(status);
        order.setUpdatedAt(LocalDateTime.now());
        return toResponse(orderRepository.save(order));
    }

    private OrderItemEntity buildOrderItem(OrderItemRequest req) {
        FoodEntity food = foodRepository.findById(req.getFoodId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Food not found: " + req.getFoodId()));
        return OrderItemEntity.builder()
                .foodId(food.getId())
                .foodName(food.getName())
                .foodImageUrl(food.getImageUrl())
                .price(food.getPrice())
                .quantity(req.getQuantity())
                .spiceLevel(req.getSpiceLevel())
                .ingredientsToAvoid(req.getIngredientsToAvoid())
                .build();
    }

    private OrderResponse toResponse(OrderEntity order) {
        String userName = userRepository.findById(order.getUserId())
                .map(UserEntity::getName).orElse("Unknown");

        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(i -> OrderItemResponse.builder()
                        .foodId(i.getFoodId())
                        .foodName(i.getFoodName())
                        .foodImageUrl(i.getFoodImageUrl())
                        .price(i.getPrice())
                        .quantity(i.getQuantity())
                        .spiceLevel(i.getSpiceLevel())
                        .ingredientsToAvoid(i.getIngredientsToAvoid())
                        .build())
                .collect(Collectors.toList());

        return OrderResponse.builder()
                .id(order.getId())
                .userId(order.getUserId())
                .userName(userName)
                .items(itemResponses)
                .orderType(order.getOrderType())
                .deliveryAddress(order.getDeliveryAddress())
                .deliveryLat(order.getDeliveryLat())
                .deliveryLng(order.getDeliveryLng())
                .mobileNumber(order.getMobileNumber())
                .deliveryPersonId(order.getDeliveryPersonId())
                .deliveryPersonCurrentLat(order.getDeliveryPersonCurrentLat())
                .deliveryPersonCurrentLng(order.getDeliveryPersonCurrentLng())
                .subtotal(order.getSubtotal())
                .deliveryFee(order.getDeliveryFee())
                .total(order.getTotal())
                .status(order.getStatus())
                .paymentStatus(order.getPaymentStatus())
                .paymentTime(order.getPaymentTime())
                .cancelableUntil(order.getCancelableUntil())
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .build();
    }
}
