package com.logistics.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import lombok.Data;

@Entity
@Data
public class Customer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long customerId;

    @NotBlank
    @Size(max = 20)
    @Column(nullable = false, unique = true, length = 20)
    private String customerCode;

    @NotBlank
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String name;

    @NotBlank
    @Pattern(regexp = "^[0-9+ -]{7,15}$", message = "Phone must be 7-15 digits")
    @Column(nullable = false, length = 15)
    private String phone;

    @NotBlank
    @Email
    @Size(max = 150)
    @Column(nullable = false, length = 150)
    private String email;

    @NotBlank
    @Pattern(regexp = "INDIVIDUAL|BUSINESS", message = "Must be INDIVIDUAL or BUSINESS")
    @Column(nullable = false, length = 20)
    private String customerType;

    @Size(max = 100)
    @Column(length = 100)
    private String company;

    @Size(max = 255)
    @Column(length = 255)
    private String address;

    @Size(max = 60)
    @Column(length = 60)
    private String city;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
