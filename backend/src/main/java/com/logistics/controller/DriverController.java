package com.logistics.controller;
import com.logistics.model.Driver;
import com.logistics.service.DriverService;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/drivers")
public class DriverController extends BaseController<Driver> {
    public DriverController(DriverService s) { super(s); }
}
