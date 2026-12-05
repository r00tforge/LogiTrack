package com.logistics.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import lombok.Data;

@Entity
@Data
public class TrackingEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long eventId;

    @NotNull(message = "Shipment is required")
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "shipment_id", nullable = false)
    private Shipment shipment;

    @Column(nullable = false)
    private LocalDateTime eventDateTime;

    @NotBlank
    @Pattern(regexp = "REGISTERED|PICKED_UP|IN_TRANSIT|OUT_FOR_DELIVERY|DELIVERED", message = "Invalid event status")
    @Column(nullable = false, length = 20)
    private String eventStatus;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "hub_id")
    private Hub hub;

    @Size(max = 255)
    private String remarks;

    @NotBlank
    @Size(max = 60)
    @Column(nullable = false, length = 60)
    private String updatedBy;

    @Column
    private Boolean edited = false;
}
