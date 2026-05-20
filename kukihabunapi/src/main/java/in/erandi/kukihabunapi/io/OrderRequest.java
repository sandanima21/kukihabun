package in.erandi.kukihabunapi.io;

import lombok.Data;

import java.util.List;

@Data
public class OrderRequest {
    private List<OrderItemRequest> items;
    private String orderType;       // delivery | takeaway
    private String deliveryAddress;
    private Double deliveryLat;
    private Double deliveryLng;
    private String mobileNumber;
}
