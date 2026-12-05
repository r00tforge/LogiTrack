package com.logistics.controller;
import com.logistics.model.Customer;
import com.logistics.service.CustomerService;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/customers")
public class CustomerController extends BaseController<Customer> {
    public CustomerController(CustomerService s) { super(s); }
}
