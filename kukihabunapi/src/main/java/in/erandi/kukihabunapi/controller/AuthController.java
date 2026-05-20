package in.erandi.kukihabunapi.controller;

import in.erandi.kukihabunapi.entity.UserEntity;
import in.erandi.kukihabunapi.io.*;
import in.erandi.kukihabunapi.repository.UserRepository;
import in.erandi.kukihabunapi.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5174", "http://localhost:3000"})
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    public AuthController(AuthService authService, UserRepository userRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> googleSignIn(@RequestBody AuthRequest request) {
        try {
            return ResponseEntity.ok(authService.authenticateWithGoogle(request.getIdToken()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signupManual(@RequestBody ManualSignupRequest request) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(authService.signupManual(request));
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).build();
        }
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> loginManual(@RequestBody ManualLoginRequest request) {
        try {
            return ResponseEntity.ok(authService.loginManual(request));
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).build();
        }
    }

    @PostMapping("/set-password")
    public ResponseEntity<AuthResponse> setPassword(@RequestBody SetPasswordRequest request) {
        try {
            return ResponseEntity.ok(authService.setDeliveryPassword(request));
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode()).build();
        }
    }

    // Admin: register a delivery person (creates a user with no password yet)
    @PostMapping("/delivery/register")
    public ResponseEntity<Map<String, Object>> registerDelivery(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String username = body.get("username");
        String name = body.get("name");

        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Email already exists."));
        }
        if (userRepository.findByUsername(username).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "Username already exists."));
        }

        UserEntity user = userRepository.save(UserEntity.builder()
                .name(name)
                .email(email)
                .username(username)
                .role("DELIVERY")
                .passwordSet(false)
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "id", user.getId(),
            "name", user.getName(),
            "email", user.getEmail(),
            "username", user.getUsername(),
            "role", user.getRole(),
            "passwordSet", user.isPasswordSet()
        ));
    }

    // Get all delivery personnel
    @GetMapping("/delivery/personnel")
    public ResponseEntity<List<UserEntity>> getDeliveryPersonnel() {
        return ResponseEntity.ok(userRepository.findByRole("DELIVERY"));
    }
}
