package com.logistics.config;

import com.logistics.model.*;
import com.logistics.repository.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Seeds a small demo dataset only when the database is completely empty.
 * This keeps the first dashboard/report run meaningful for screenshots.
 */
@Component
public class DataSeeder implements CommandLineRunner {
    private final CustomerRepository customers;
    private final DriverRepository drivers;
    private final HubRepository hubs;
    private final ShipmentRepository shipments;
    private final TrackingEventRepository events;

    public DataSeeder(CustomerRepository customers, DriverRepository drivers, HubRepository hubs,
                      ShipmentRepository shipments, TrackingEventRepository events) {
        this.customers = customers;
        this.drivers = drivers;
        this.hubs = hubs;
        this.shipments = shipments;
        this.events = events;
    }

    @Override
    public void run(String... args) {
        if (customers.count() > 0) {
            return;
        }

        Hub bengaluru = hub("HUB001", "Bengaluru Central Hub", "Bengaluru",
            "Peenya Industrial Area", "8012345678", "Rakesh Menon", 18000);
        Hub chennai = hub("HUB002", "Chennai Hub", "Chennai",
            "Guindy Industrial Estate", "4412345678", "Lakshmi Narayan", 14000);

        Customer asha = customer("CUS001", "Asha Traders", "9876543210", "asha@example.com",
            "BUSINESS", "Asha Traders Pvt Ltd", "12 MG Road", "Bengaluru");
        Customer ravi = customer("CUS002", "Ravi Kumar", "9123456780", "ravi@example.com",
            "INDIVIDUAL", null, "45 Park Street", "Chennai");

        Driver manoj = driver("DRV001", "Manoj Singh", "9988776655", "KA0120230001", "AVAILABLE", bengaluru);
        Driver suresh = driver("DRV002", "Suresh Babu", "9871234560", "KA0120230002", "ON_DUTY", bengaluru);

        LocalDate today = LocalDate.now();
        Shipment inTransit = shipment("TRK1001", asha, manoj, bengaluru,
            "12 MG Road", "Chennai", today.minusDays(4), today.plusDays(2),
            "IN_TRANSIT", new BigDecimal("12.50"), "EXPRESS", 3,
            "Handle as fragile. Priority retail replenishment.");
        Shipment registered = shipment("TRK1002", ravi, null, bengaluru,
            "45 Park Street", "Mumbai", today, today.plusDays(7),
            "REGISTERED", new BigDecimal("3.20"), "STANDARD", 1,
            "Awaiting pickup.");
        Shipment overdue = shipment("TRK1003", asha, suresh, bengaluru,
            "8 Industrial Layout", "Hyderabad", today.minusDays(10), today.minusDays(2),
            "OUT_FOR_DELIVERY", new BigDecimal("8.00"), "STANDARD", 2,
            "Overdue sample: delivery missed expected date.");
        Shipment delivered = shipment("TRK1004", ravi, manoj, chennai,
            "45 Park Street", "Chennai", today.minusDays(6), today.minusDays(1),
            "DELIVERED", new BigDecimal("5.75"), "EXPRESS", 1,
            "Delivered sample: full milestone history.");

        event(inTransit, "REGISTERED", bengaluru, LocalDateTime.now().minusDays(4).withHour(9).withMinute(0),
            "Shipment registered", "dispatch1");
        event(inTransit, "PICKED_UP", bengaluru, LocalDateTime.now().minusDays(3).withHour(11).withMinute(30),
            "Picked up by driver", "hub1");
        event(inTransit, "IN_TRANSIT", null, LocalDateTime.now().minusDays(2).withHour(16).withMinute(0),
            "Departed Bengaluru hub", "hub1");
        event(registered, "REGISTERED", bengaluru, LocalDateTime.now().withHour(10).withMinute(0),
            "Shipment registered", "dispatch1");
        event(overdue, "REGISTERED", bengaluru, LocalDateTime.now().minusDays(10).withHour(9).withMinute(0),
            "Shipment registered", "dispatch1");
        event(overdue, "PICKED_UP", bengaluru, LocalDateTime.now().minusDays(9).withHour(10).withMinute(0),
            "Picked up by driver", "hub1");
        event(overdue, "IN_TRANSIT", null, LocalDateTime.now().minusDays(4).withHour(14).withMinute(0),
            "Departed origin hub", "hub1");
        event(overdue, "OUT_FOR_DELIVERY", chennai, LocalDateTime.now().minusDays(3).withHour(9).withMinute(30),
            "Out for delivery but delayed", "hub2");
        event(delivered, "REGISTERED", chennai, LocalDateTime.now().minusDays(6).withHour(9).withMinute(0),
            "Shipment registered", "dispatch1");
        event(delivered, "PICKED_UP", chennai, LocalDateTime.now().minusDays(5).withHour(10).withMinute(15),
            "Picked up by driver", "hub2");
        event(delivered, "IN_TRANSIT", null, LocalDateTime.now().minusDays(4).withHour(13).withMinute(0),
            "In transit to destination city", "hub2");
        event(delivered, "OUT_FOR_DELIVERY", chennai, LocalDateTime.now().minusDays(2).withHour(8).withMinute(45),
            "Out for delivery", "hub2");
        event(delivered, "DELIVERED", null, LocalDateTime.now().minusDays(2).withHour(14).withMinute(20),
            "Delivered and signed by recipient", "driver1");
    }

    private Hub hub(String code, String name, String city, String address, String contact,
                    String manager, int capacity) {
        Hub hub = new Hub();
        hub.setHubCode(code);
        hub.setHubName(name);
        hub.setCity(city);
        hub.setAddress(address);
        hub.setContactNumber(contact);
        hub.setManager(manager);
        hub.setCapacity(capacity);
        return hubs.save(hub);
    }

    private Customer customer(String code, String name, String phone, String email, String type,
                              String company, String address, String city) {
        Customer customer = new Customer();
        customer.setCustomerCode(code);
        customer.setName(name);
        customer.setPhone(phone);
        customer.setEmail(email);
        customer.setCustomerType(type);
        customer.setCompany(company);
        customer.setAddress(address);
        customer.setCity(city);
        return customers.save(customer);
    }

    private Driver driver(String code, String name, String phone, String licence, String availability, Hub hub) {
        Driver driver = new Driver();
        driver.setDriverCode(code);
        driver.setFullName(name);
        driver.setPhone(phone);
        driver.setLicenceNumber(licence);
        driver.setAvailabilityStatus(availability);
        driver.setHub(hub);
        return drivers.save(driver);
    }

    private Shipment shipment(String tracking, Customer customer, Driver driver, Hub hub,
                              String address, String city, LocalDate created, LocalDate expected,
                              String status, BigDecimal weight, String service, int pieces, String notes) {
        Shipment shipment = new Shipment();
        shipment.setTrackingNumber(tracking);
        shipment.setCustomer(customer);
        shipment.setDriver(driver);
        shipment.setOriginHub(hub);
        shipment.setDestinationAddress(address);
        shipment.setDestinationCity(city);
        shipment.setCreatedDate(created);
        shipment.setExpectedDeliveryDate(expected);
        shipment.setShipmentStatus(status);
        shipment.setWeight(weight);
        shipment.setService(service);
        shipment.setPieces(pieces);
        shipment.setNotes(notes);
        return shipments.save(shipment);
    }

    private void event(Shipment shipment, String status, Hub hub, LocalDateTime when,
                       String remarks, String updatedBy) {
        TrackingEvent event = new TrackingEvent();
        event.setShipment(shipment);
        event.setEventStatus(status);
        event.setHub(hub);
        event.setEventDateTime(when);
        event.setRemarks(remarks);
        event.setUpdatedBy(updatedBy);
        event.setEdited(false);
        events.save(event);
    }
}
