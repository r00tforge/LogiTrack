package com.logistics.service;

import com.logistics.exception.ApiException;
import com.logistics.model.Driver;
import com.logistics.repository.DriverRepository;
import com.logistics.repository.ShipmentRepository;
import org.springframework.stereotype.Service;

@Service
public class DriverService extends CrudService<Driver> {
    private final ShipmentRepository shipments;

    public DriverService(DriverRepository repo, ShipmentRepository shipments) {
        super(repo, "driverId", "Driver");
        this.shipments = shipments;
    }

    @Override
    public void delete(Long id) {
        get(id);
        if (shipments.existsByDriverDriverId(id)) {
            throw ApiException.conflict("Driver is assigned to one or more shipments and cannot be deleted");
        }
        super.delete(id);
    }
}
