package in.erandi.kukihabunapi.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderItemEntity {
    private String foodId;
    private String foodName;
    private String foodImageUrl;
    private double price;
    private int quantity;

    // Customization options
    private String spiceLevel;             // mild | medium | hot | extra-hot
    private List<String> ingredientsToAvoid; // e.g. ["sugar", "nuts"]
}
