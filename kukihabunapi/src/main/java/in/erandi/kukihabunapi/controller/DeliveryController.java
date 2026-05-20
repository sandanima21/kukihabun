package in.erandi.kukihabunapi.controller;

import in.erandi.kukihabunapi.entity.OrderEntity;
import in.erandi.kukihabunapi.io.OrderResponse;
import in.erandi.kukihabunapi.repository.OrderRepository;
import in.erandi.kukihabunapi.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/delivery")
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5174", "http://localhost:3000"})
public class DeliveryController {

    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final SimpMessagingTemplate messagingTemplate;

    public DeliveryController(OrderRepository orderRepository, OrderService orderService,
                              SimpMessagingTemplate messagingTemplate) {
        this.orderRepository = orderRepository;
        this.orderService = orderService;
        this.messagingTemplate = messagingTemplate;
    }

    // All delivery-type orders (for delivery dashboard)
    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> getDeliveryOrders() {
        List<OrderResponse> orders = orderService.getAllOrders().stream()
                .filter(o -> "delivery".equalsIgnoreCase(o.getOrderType()))
                .collect(Collectors.toList());
        return ResponseEntity.ok(orders);
    }

    // Delivery person self-assigns to an order
    @PutMapping("/orders/{orderId}/assign")
    public ResponseEntity<OrderResponse> assignDeliveryPerson(
            @PathVariable String orderId,
            @RequestBody Map<String, String> body) {
        String deliveryPersonId = body.get("deliveryPersonId");
        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found: " + orderId));
        order.setDeliveryPersonId(deliveryPersonId);
        order.setUpdatedAt(LocalDateTime.now());
        orderRepository.save(order);
        return ResponseEntity.ok(orderService.updateOrderStatus(orderId, order.getStatus()));
    }

    // REST fallback: update delivery person's current GPS location
    @PutMapping("/orders/{orderId}/location")
    public ResponseEntity<Void> updateLocationRest(
            @PathVariable String orderId,
            @RequestBody Map<String, Double> body) {
        updateAndBroadcast(orderId, body.get("lat"), body.get("lng"));
        return ResponseEntity.ok().build();
    }

    // WebSocket: delivery person sends location -> broadcast to customer
    @MessageMapping("/delivery/{orderId}/location")
    public void updateLocationWs(
            @DestinationVariable String orderId,
            @Payload Map<String, Double> location) {
        updateAndBroadcast(orderId, location.get("lat"), location.get("lng"));
    }

    private void updateAndBroadcast(String orderId, Double lat, Double lng) {
        orderRepository.findById(orderId).ifPresent(order -> {
            order.setDeliveryPersonCurrentLat(lat);
            order.setDeliveryPersonCurrentLng(lng);
            order.setUpdatedAt(LocalDateTime.now());
            orderRepository.save(order);
        });
        java.util.HashMap<String, Object> payload = new java.util.HashMap<>();
        payload.put("lat", lat);
        payload.put("lng", lng);
        payload.put("orderId", orderId);
        messagingTemplate.convertAndSend("/topic/delivery/" + orderId, (Object) payload);
    }
}
