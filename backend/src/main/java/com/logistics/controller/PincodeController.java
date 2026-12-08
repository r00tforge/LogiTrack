package com.logistics.controller;

import com.logistics.exception.ApiException;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Additional feature: destination PIN code lookup.
 * The Spring Boot backend calls the public India Post PIN code API
 * (https://api.postalpincode.in) and returns the district (used as the
 * destination city), state and post offices for a 6-digit Indian PIN code.
 * Nothing is stored in the database, so the five-entity limit is unchanged.
 */
@RestController
@RequestMapping("/api/pincode")
public class PincodeController {

    private static final Logger log = LoggerFactory.getLogger(PincodeController.class);
    // HTTPS first; the public API's certificate chain is sometimes rejected by Java,
    // so plain HTTP is used as a fallback.
    private static final String[] BASE_URLS = {"https://api.postalpincode.in", "http://api.postalpincode.in"};

    private final RestClient client;
    private final ObjectMapper mapper = new ObjectMapper();

    public PincodeController() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(8000);
        this.client = RestClient.builder()
            .requestFactory(factory)
            .defaultHeader("User-Agent", "LogiTrack/1.0")
            .defaultHeader("Accept", "application/json")
            .build();
    }

    private List<Map<String, Object>> fetch(String pin) {
        RestClientException last = null;
        for (String base : BASE_URLS) {
            try {
                // The API does not always send a JSON content type, so read text and parse it here.
                String text = client.get()
                    .uri(base + "/pincode/{pin}", pin)
                    .retrieve()
                    .body(String.class);
                return mapper.readValue(text, new TypeReference<List<Map<String, Object>>>() {});
            } catch (RestClientException ex) {
                log.warn("PIN lookup via {} failed: {}", base, ex.getMessage());
                last = ex;
            } catch (Exception ex) {
                log.warn("PIN lookup via {} returned unreadable data: {}", base, ex.getMessage());
                last = new RestClientException("Unreadable response", ex);
            }
        }
        throw last;
    }

    @GetMapping("/{pin}")
    public Map<String, Object> lookup(@PathVariable String pin) {
        if (pin == null || !pin.matches("^[1-9][0-9]{5}$")) {
            throw ApiException.badRequest("PIN code must be 6 digits and cannot start with 0");
        }

        List<Map<String, Object>> body;
        try {
            body = fetch(pin);
        } catch (RestClientException ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "PIN code service is unavailable, enter the city manually");
        }

        if (body == null || body.isEmpty() || !"Success".equalsIgnoreCase(String.valueOf(body.get(0).get("Status")))) {
            throw ApiException.notFound("No post office found for PIN code " + pin);
        }

        Object raw = body.get(0).get("PostOffice");
        if (!(raw instanceof List<?> offices) || offices.isEmpty()) {
            throw ApiException.notFound("No post office found for PIN code " + pin);
        }

        Map<?, ?> first = (Map<?, ?>) offices.get(0);
        List<String> names = new ArrayList<>();
        for (Object o : offices) {
            if (o instanceof Map<?, ?> m && m.get("Name") != null) names.add(String.valueOf(m.get("Name")));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("pincode", pin);
        result.put("city", String.valueOf(first.get("District")));
        result.put("state", String.valueOf(first.get("State")));
        result.put("postOffices", names);
        result.put("source", "India Post PIN code API");
        return result;
    }
}
