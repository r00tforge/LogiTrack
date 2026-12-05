package com.logistics.controller;
import com.logistics.model.TrackingEvent;
import com.logistics.service.TrackingEventService;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/tracking-events")
public class TrackingEventController extends BaseController<TrackingEvent> {
    public TrackingEventController(TrackingEventService s) { super(s); }
}
