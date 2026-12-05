package com.logistics.service;

import com.logistics.exception.ApiException;
import com.logistics.model.*;
import com.logistics.repository.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class ShipmentService extends CrudService<Shipment> {
    public record Timeline(Shipment shipment, List<TrackingEvent> events) {}

    public static final List<String> STATUSES = List.of(
        "REGISTERED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"
    );

    private final ShipmentRepository shipments;
    private final CustomerRepository customers;
    private final DriverRepository drivers;
    private final HubRepository hubs;
    private final TrackingEventRepository events;

    public ShipmentService(ShipmentRepository shipments, CustomerRepository customers, DriverRepository drivers,
                           HubRepository hubs, TrackingEventRepository events) {
        super(shipments, "shipmentId", "Shipment");
        this.shipments = shipments;
        this.customers = customers;
        this.drivers = drivers;
        this.hubs = hubs;
        this.events = events;
    }

    private void resolve(Shipment s) {
        if (s.getCustomer() == null || s.getCustomer().getCustomerId() == null) {
            throw ApiException.badRequest("Customer is required");
        }
        s.setCustomer(customers.findById(s.getCustomer().getCustomerId())
            .orElseThrow(() -> ApiException.badRequest("Customer does not exist")));

        if (s.getOriginHub() == null || s.getOriginHub().getHubId() == null) {
            throw ApiException.badRequest("Origin hub is required");
        }
        s.setOriginHub(hubs.findById(s.getOriginHub().getHubId())
            .orElseThrow(() -> ApiException.badRequest("Hub does not exist")));

        if (s.getDriver() != null && s.getDriver().getDriverId() != null) {
            s.setDriver(drivers.findById(s.getDriver().getDriverId())
                .orElseThrow(() -> ApiException.badRequest("Driver does not exist")));
        } else {
            s.setDriver(null);
        }

        if (s.getExpectedDeliveryDate().isBefore(s.getCreatedDate())) {
            throw ApiException.badRequest("Expected delivery date cannot be before the created date");
        }
        if (s.getService() == null || s.getService().isBlank()) {
            s.setService("STANDARD");
        }
        if (s.getPieces() == null) {
            s.setPieces(1);
        }
    }

    @Override
    public Shipment create(Shipment s) {
        s.setShipmentId(null);
        if (s.getTrackingNumber() == null || s.getTrackingNumber().isBlank()) {
            s.setTrackingNumber("TRK" + System.currentTimeMillis());
        } else if (shipments.existsByTrackingNumber(s.getTrackingNumber())) {
            throw ApiException.conflict("Tracking number already exists");
        }
        if (s.getCreatedDate() == null) {
            s.setCreatedDate(LocalDate.now());
        }
        s.setShipmentStatus("REGISTERED");
        resolve(s);
        return shipments.saveAndFlush(s);
    }

    @Override
    public Shipment update(Long id, Shipment in) {
        Shipment ex = get(id);
        if (in.getCreatedDate() == null) {
            in.setCreatedDate(ex.getCreatedDate());
        }
        if (in.getService() == null || in.getService().isBlank()) {
            in.setService(ex.getService());
        }
        if (in.getPieces() == null) {
            in.setPieces(ex.getPieces());
        }
        in.setTrackingNumber(ex.getTrackingNumber());   // tracking number is immutable
        in.setShipmentStatus(ex.getShipmentStatus());   // status only changes through tracking events
        resolve(in);
        return super.update(id, in);
    }

    @Override
    public void delete(Long id) {
        get(id);
        if (events.existsByShipmentShipmentId(id)) {
            throw ApiException.conflict("Shipment has tracking history and cannot be deleted");
        }
        super.delete(id);
    }

    public List<Shipment> search(String tn, String status, LocalDate from, LocalDate to) {
        return shipments.findAll(Sort.by(Sort.Direction.DESC, "shipmentId")).stream()
            .filter(s -> tn == null || tn.isBlank() || s.getTrackingNumber().toLowerCase().contains(tn.toLowerCase()))
            .filter(s -> status == null || status.isBlank() || s.getShipmentStatus().equals(status))
            .filter(s -> from == null || !s.getCreatedDate().isBefore(from))
            .filter(s -> to == null || !s.getCreatedDate().isAfter(to))
            .toList();
    }

    public Timeline timeline(String trackingNumber) {
        Shipment s = shipments.findByTrackingNumber(trackingNumber)
            .orElseThrow(() -> ApiException.notFound("No shipment with tracking number " + trackingNumber));
        return new Timeline(s, events.findByShipmentShipmentIdOrderByEventDateTimeAscEventIdAsc(s.getShipmentId()));
    }

    public Map<String, Object> dashboard() {
        List<Shipment> all = shipments.findAll();
        Map<String, Long> counts = new LinkedHashMap<>();
        STATUSES.forEach(st -> counts.put(st, 0L));
        all.forEach(s -> counts.merge(s.getShipmentStatus(), 1L, Long::sum));
        List<Shipment> overdue = all.stream()
            .filter(s -> !"DELIVERED".equals(s.getShipmentStatus()))
            .filter(s -> s.getExpectedDeliveryDate().isBefore(LocalDate.now()))
            .toList();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("total", all.size());
        m.put("statusCounts", counts);
        m.put("overdueCount", overdue.size());
        m.put("overdue", overdue);
        return m;
    }
}
