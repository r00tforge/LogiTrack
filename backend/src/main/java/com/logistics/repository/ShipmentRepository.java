package com.logistics.repository;

import com.logistics.model.Shipment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShipmentRepository extends JpaRepository<Shipment, Long> {
    boolean existsByTrackingNumber(String trackingNumber);

    Optional<Shipment> findByTrackingNumber(String trackingNumber);

    boolean existsByCustomerCustomerId(Long customerId);

    boolean existsByDriverDriverId(Long driverId);

    boolean existsByOriginHubHubId(Long hubId);
}
