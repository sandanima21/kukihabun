package in.erandi.kukihabunapi.io;

import lombok.Data;

import java.util.List;

@Data
public class OrderItemRequest {
    private String foodId;
    private int quantity;
    private String spiceLevel;
    private List<String> ingredientsToAvoid;
}
