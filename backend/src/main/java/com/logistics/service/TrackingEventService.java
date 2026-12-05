package com.logistics.service;

import com.logistics.exception.ApiException;
import com.logistics.model.*;
import com.logistics.repository.*;
import java.time.LocalDateTime;
import org.springframework.stereotype.Service;

@Service
public class TrackingEventService extends CrudService<TrackingEvent> {
    private final TrackingEventRepository events;
    private final ShipmentRepository shipments;
    private final HubRepository hubs;

    public TrackingEventService(TrackingEventRepository events, ShipmentRepository shipments, HubRepository hubs) {
        super(events, "eventId", "Tracking event");
        this.events = events;
        this.shipments = shipments;
        this.hubs = hubs;
    }

    private void resolve(TrackingEvent e) {
        if (e.getShipment() == null || e.getShipment().getShipmentId() == null) {
            throw ApiException.badRequest("Shipment is required");
        }
        e.setShipment(shipments.findById(e.getShipment().getShipmentId())
            .orElseThrow(() -> ApiException.badRequest("Shipment does not exist")));
        if (e.getHub() != null && e.getHub().getHubId() != null) {
            e.setHub(hubs.findById(e.getHub().getHubId())
                .orElseThrow(() -> ApiException.badRequest("Hub does not exist")));
        } else {
            e.setHub(null);
        }
        if (e.getEventDateTime() == null) {
            e.setEventDateTime(LocalDateTime.now());
        }
    }

    /**
     * A shipment may stay at its current milestone (multiple hub scans) or move
     * forward. Moving backwards is rejected so the customer timeline stays valid.
     */
    private void validateTransition(Shipment shipment, String nextStatus) {
        String currentStatus = events
            .findFirstByShipmentShipmentIdOrderByEventDateTimeDescEventIdDesc(shipment.getShipmentId())
            .map(TrackingEvent::getEventStatus)
            .orElse(shipment.getShipmentStatus());

        int from = ShipmentService.STATUSES.indexOf(currentStatus);
        int to = ShipmentService.STATUSES.indexOf(nextStatus);
        if (to < 0) {
            throw ApiException.badRequest("Invalid shipment status: " + nextStatus);
        }
        if (from < 0) {
            from = 0;
        }
        if (to < from) {
            throw ApiException.badRequest(
                "Invalid status transition from " + currentStatus + " to " + nextStatus
                    + ". Tracking status cannot move backwards."
            );
        }
    }

    /** Shipment status always mirrors its latest valid event. */
    private Shipment sync(Long shipmentId) {
        Shipment s = shipments.findById(shipmentId).orElseThrow();
        s.setShipmentStatus(events
            .findFirstByShipmentShipmentIdOrderByEventDateTimeDescEventIdDesc(shipmentId)
            .map(TrackingEvent::getEventStatus)
            .orElse("REGISTERED"));
        return shipments.saveAndFlush(s);
    }

    @Override
    public TrackingEvent create(TrackingEvent e) {
        e.setEventId(null);
        resolve(e);
        validateTransition(e.getShipment(), e.getEventStatus());
        if (e.getEdited() == null) {
            e.setEdited(false);
        }
        TrackingEvent saved = repo.saveAndFlush(e);
        saved.setShipment(sync(saved.getShipment().getShipmentId()));
        return saved;
    }

    @Override
    public TrackingEvent update(Long id, TrackingEvent in) {
        if (in.getRemarks() == null || in.getRemarks().isBlank()) {
            throw ApiException.badRequest("Remarks are required when correcting a tracking event");
        }
        TrackingEvent ex = get(id);
        in.setShipment(ex.getShipment());                 // an event cannot move to another shipment
        if (in.getEventDateTime() == null) {
            in.setEventDateTime(ex.getEventDateTime());
        }
        in.setEdited(true);
        resolve(in);
        TrackingEvent saved = super.update(id, in);
        saved.setShipment(sync(ex.getShipment().getShipmentId()));
        return saved;
    }

    @Override
    public void delete(Long id) {
        Long sid = get(id).getShipment().getShipmentId();
        super.delete(id);
        sync(sid);
    }
}
