package com.logistics.repository;

import com.logistics.model.TrackingEvent;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrackingEventRepository extends JpaRepository<TrackingEvent, Long> {
    boolean existsByShipmentShipmentId(Long shipmentId);

    boolean existsByHubHubId(Long hubId);

    List<TrackingEvent> findByShipmentShipmentIdOrderByEventDateTimeAscEventIdAsc(Long shipmentId);

    Optional<TrackingEvent> findFirstByShipmentShipmentIdOrderByEventDateTimeDescEventIdDesc(Long shipmentId);
}
