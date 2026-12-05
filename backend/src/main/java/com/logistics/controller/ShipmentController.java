package com.logistics.controller;
import com.logistics.model.Shipment;
import com.logistics.service.ShipmentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/shipments")
public class ShipmentController {
    private final ShipmentService service;
    public ShipmentController(ShipmentService service) { this.service = service; }

    @GetMapping
    public List<Shipment> list(@RequestParam(required = false) String trackingNumber,
                               @RequestParam(required = false) String status,
                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.search(trackingNumber, status, from, to);
    }
    @GetMapping("/dashboard") public Map<String, Object> dashboard() { return service.dashboard(); }
    @GetMapping("/{id}") public Shipment one(@PathVariable Long id) { return service.get(id); }
    @GetMapping("/{trackingNumber}/timeline") public ShipmentService.Timeline timeline(@PathVariable String trackingNumber) { return service.timeline(trackingNumber); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Shipment create(@Valid @RequestBody Shipment s) { return service.create(s); }
    @PutMapping("/{id}") public Shipment update(@PathVariable Long id, @Valid @RequestBody Shipment s) { return service.update(id, s); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id) { service.delete(id); }
}
