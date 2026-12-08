package com.logistics.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import lombok.Data;

@Entity
@Data
public class Hub {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long hubId;

    @NotBlank
    @Size(max = 20)
    @Column(nullable = false, unique = true, length = 20)
    private String hubCode;

    @NotBlank
    @Size(max = 100)
    @Column(nullable = false, length = 100)
    private String hubName;

    @NotBlank
    @Size(max = 60)
    @Column(nullable = false, length = 60)
    private String city;

    @NotBlank
    @Size(max = 255)
    @Column(nullable = false)
    private String address;

    @NotBlank
    @Pattern(regexp = "^[0-9+ -]{7,15}$", message = "Contact must be 7-15 digits")
    @Column(nullable = false, length = 15)
    private String contactNumber;

    @Size(max = 100)
    @Column(length = 100)
    private String manager;

    @Min(value = 1, message = "Capacity must be at least 1")
    @Column
    private Integer capacity;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
