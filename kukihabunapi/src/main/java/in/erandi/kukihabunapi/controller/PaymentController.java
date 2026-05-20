package in.erandi.kukihabunapi.controller;

import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.PaymentIntent;
import com.stripe.model.StripeObject;
import com.stripe.net.Webhook;
import com.stripe.param.PaymentIntentCreateParams;
import in.erandi.kukihabunapi.config.JwtUtil;
import in.erandi.kukihabunapi.entity.OrderEntity;
import in.erandi.kukihabunapi.entity.PaymentEntity;
import in.erandi.kukihabunapi.repository.OrderRepository;
import in.erandi.kukihabunapi.repository.PaymentRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5174", "http://localhost:3000"})
public class PaymentController {

    @Value("${stripe.publishable-key}")
    private String publishableKey;

    @Value("${stripe.webhook-secret}")
    private String webhookSecret;

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final JwtUtil jwtUtil;

    public PaymentController(PaymentRepository paymentRepository, OrderRepository orderRepository, JwtUtil jwtUtil) {
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.jwtUtil = jwtUtil;
    }

    // Customer: create a Stripe PaymentIntent for an order
    @PostMapping("/initiate/{orderId}")
    public ResponseEntity<Map<String, Object>> initiate(
            @PathVariable String orderId,
            @RequestHeader("Authorization") String authHeader) {

        String userId = extractUserId(authHeader);
        if (userId == null) return ResponseEntity.status(401).build();

        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found"));

        Optional<PaymentEntity> existing = paymentRepository.findByOrderId(orderId);
        if (existing.isPresent() && "SUCCESS".equals(existing.get().getStatus())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Order is already paid"));
        }

        try {
            // Stripe amounts are in the smallest currency unit (cents)
            long amountInCents = Math.round(order.getTotal() * 100);

            PaymentIntentCreateParams params = PaymentIntentCreateParams.builder()
                    .setAmount(amountInCents)
                    .setCurrency("lkr")
                    .putMetadata("orderId", orderId)
                    .putMetadata("userId", userId)
                    .setAutomaticPaymentMethods(
                            PaymentIntentCreateParams.AutomaticPaymentMethods.builder()
                                    .setEnabled(true)
                                    .build()
                    )
                    .build();

            PaymentIntent paymentIntent = PaymentIntent.create(params);

            PaymentEntity payment = existing.orElseGet(() -> PaymentEntity.builder()
                    .orderId(orderId)
                    .userId(userId)
                    .amount(order.getTotal())
                    .currency("LKR")
                    .build());
            payment.setStripePaymentIntentId(paymentIntent.getId());
            payment.setStripeClientSecret(paymentIntent.getClientSecret());
            paymentRepository.save(payment);

            return ResponseEntity.ok(Map.of(
                    "clientSecret", paymentIntent.getClientSecret(),
                    "publishableKey", publishableKey,
                    "amount", order.getTotal(),
                    "currency", "LKR"
            ));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("error", "Payment initiation failed: " + e.getMessage()));
        }
    }

    // Stripe webhook — called by Stripe after payment events
    @PostMapping("/webhook")
    public ResponseEntity<String> webhook(
            @RequestBody String payload,
            @RequestHeader("Stripe-Signature") String sigHeader) {

        Event event;
        try {
            event = Webhook.constructEvent(payload, sigHeader, webhookSecret);
        } catch (SignatureVerificationException e) {
            return ResponseEntity.status(400).body("Invalid signature");
        }

        switch (event.getType()) {
            case "payment_intent.succeeded" -> {
                StripeObject stripeObject = event.getDataObjectDeserializer().getObject().orElse(null);
                if (stripeObject instanceof PaymentIntent paymentIntent) {
                    String orderId = paymentIntent.getMetadata().get("orderId");
                    LocalDateTime now = LocalDateTime.now();
                    orderRepository.findById(orderId).ifPresent(order -> {
                        order.setPaymentStatus("PAID");
                        order.setPaymentTime(now);
                        orderRepository.save(order);
                    });
                    paymentRepository.findByOrderId(orderId).ifPresent(p -> {
                        p.setStatus("SUCCESS");
                        p.setPaidAt(now);
                        p.setMethod("card");
                        paymentRepository.save(p);
                    });
                }
            }
            case "payment_intent.payment_failed" -> {
                StripeObject stripeObject = event.getDataObjectDeserializer().getObject().orElse(null);
                if (stripeObject instanceof PaymentIntent paymentIntent) {
                    String orderId = paymentIntent.getMetadata().get("orderId");
                    orderRepository.findById(orderId).ifPresent(order -> {
                        order.setPaymentStatus("FAILED");
                        orderRepository.save(order);
                    });
                    paymentRepository.findByOrderId(orderId).ifPresent(p -> {
                        p.setStatus("FAILED");
                        paymentRepository.save(p);
                    });
                }
            }
        }

        return ResponseEntity.ok("OK");
    }

    // Admin: view all payments
    @GetMapping
    public ResponseEntity<List<PaymentEntity>> getAllPayments() {
        return ResponseEntity.ok(paymentRepository.findAllByOrderByCreatedAtDesc());
    }

    private String extractUserId(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) return null;
        String token = authHeader.substring(7);
        if (!jwtUtil.validateToken(token)) return null;
        return jwtUtil.extractUserId(token);
    }
}
