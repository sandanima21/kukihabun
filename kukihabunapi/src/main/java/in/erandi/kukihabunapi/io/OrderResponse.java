package in.erandi.kukihabunapi.io;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderResponse {
    private String id;
    private String userId;
    private String userName;
    private List<OrderItemResponse> items;
    private String orderType;
    private String deliveryAddress;
    private Double deliveryLat;
    private Double deliveryLng;
    private String mobileNumber;
    private String deliveryPersonId;
    private Double deliveryPersonCurrentLat;
    private Double deliveryPersonCurrentLng;
    private double subtotal;
    private double deliveryFee;
    private double total;
    private String status;
    private String paymentStatus;
    private LocalDateTime paymentTime;
    private LocalDateTime cancelableUntil;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
