package com.logistics.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import lombok.Data;

@Entity
@Data
public class Driver {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long driverId;

    @NotBlank
    @Size(max = 20)
    @Column(nullable = false, unique = true, length = 20)
    private String driverCode;

    @NotBlank
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String fullName;

    @NotBlank
    @Pattern(regexp = "^[0-9+ -]{7,15}$", message = "Phone must be 7-15 digits")
    @Column(nullable = false, length = 15)
    private String phone;

    @NotBlank
    @Size(max = 30)
    @Column(nullable = false, unique = true, length = 30)
    private String licenceNumber;

    @NotBlank
    @Pattern(regexp = "AVAILABLE|ON_DUTY|OFF_DUTY", message = "Must be AVAILABLE, ON_DUTY or OFF_DUTY")
    @Column(nullable = false, length = 20)
    private String availabilityStatus;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "hub_id")
    private Hub hub;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
