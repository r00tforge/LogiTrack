package com.logistics.controller;
import com.logistics.model.Hub;
import com.logistics.service.HubService;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/hubs")
public class HubController extends BaseController<Hub> {
    public HubController(HubService s) { super(s); }
}
