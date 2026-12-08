package com.logistics.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Data;

@Entity
@Data
public class Shipment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long shipmentId;

    @Size(max = 30)
    @Column(nullable = false, unique = true, length = 30)
    private String trackingNumber;

    @NotNull(message = "Customer is required")
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "driver_id")
    private Driver driver;

    @NotNull(message = "Origin hub is required")
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "origin_hub_id", nullable = false)
    private Hub originHub;

    @NotBlank
    @Size(max = 255)
    @Column(nullable = false)
    private String destinationAddress;

    @NotBlank
    @Size(max = 60)
    @Column(nullable = false, length = 60)
    private String destinationCity;

    @Column(nullable = false)
    private LocalDate createdDate;

    @NotNull(message = "Expected delivery date is required")
    @Column(nullable = false)
    private LocalDate expectedDeliveryDate;

    @Column(nullable = false, length = 20)
    private String shipmentStatus;

    @NotNull
    @DecimalMin(value = "0.1", message = "Weight must be between 0.1 and 5000 kg")
    @DecimalMax(value = "5000", message = "Weight must be between 0.1 and 5000 kg")
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal weight;

    @Pattern(regexp = "EXPRESS|STANDARD|FREIGHT", message = "Must be EXPRESS, STANDARD or FREIGHT")
    @Column(length = 20)
    private String service = "STANDARD";

    @Min(value = 1, message = "Pieces must be at least 1")
    @Column
    private Integer pieces = 1;

    @Size(max = 500)
    @Column(length = 500)
    private String notes;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        if (service == null) service = "STANDARD";
        if (pieces == null) pieces = 1;
        if (updatedAt == null) updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
