package com.logistics.service;

import com.logistics.exception.ApiException;
import com.logistics.model.Hub;
import com.logistics.repository.HubRepository;
import com.logistics.repository.ShipmentRepository;
import com.logistics.repository.TrackingEventRepository;
import org.springframework.stereotype.Service;

@Service
public class HubService extends CrudService<Hub> {
    private final ShipmentRepository shipments;
    private final TrackingEventRepository events;

    public HubService(HubRepository repo, ShipmentRepository shipments, TrackingEventRepository events) {
        super(repo, "hubId", "Hub");
        this.shipments = shipments;
        this.events = events;
    }

    @Override
    public void delete(Long id) {
        get(id);
        if (shipments.existsByOriginHubHubId(id) || events.existsByHubHubId(id)) {
            throw ApiException.conflict("Hub is linked to one or more shipments or tracking events and cannot be deleted");
        }
        super.delete(id);
    }
}
