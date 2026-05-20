package in.erandi.kukihabunapi.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromAddress;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendWelcome(String toEmail, String name) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(fromAddress);
            msg.setTo(toEmail);
            msg.setSubject("Welcome to KukiHabun!");
            msg.setText(
                "Hi " + name + ",\n\n" +
                "Thank you for signing up with KukiHabun!\n" +
                "Your account is now active. You can start ordering delicious food right away.\n\n" +
                "Enjoy your meal!\n" +
                "— The KukiHabun Team"
            );
            mailSender.send(msg);
        } catch (Exception e) {
            // Log but don't fail the signup if email fails
            System.err.println("Email send failed for " + toEmail + ": " + e.getMessage());
        }
    }
}
