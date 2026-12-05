package com.logistics.service;

import com.logistics.exception.ApiException;
import com.logistics.model.Customer;
import com.logistics.repository.CustomerRepository;
import com.logistics.repository.ShipmentRepository;
import org.springframework.stereotype.Service;

@Service
public class CustomerService extends CrudService<Customer> {
    private final ShipmentRepository shipments;

    public CustomerService(CustomerRepository repo, ShipmentRepository shipments) {
        super(repo, "customerId", "Customer");
        this.shipments = shipments;
    }

    @Override
    public void delete(Long id) {
        get(id);
        if (shipments.existsByCustomerCustomerId(id)) {
            throw ApiException.conflict("Customer is linked to one or more shipments and cannot be deleted");
        }
        super.delete(id);
    }
}
