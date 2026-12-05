package com.logistics.controller;
import com.logistics.service.CrudService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

public abstract class BaseController<T> {
    protected final CrudService<T> service;
    protected BaseController(CrudService<T> service) { this.service = service; }
    @GetMapping public List<T> all() { return service.findAll(); }
    @GetMapping("/{id}") public T one(@PathVariable Long id) { return service.get(id); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public T create(@Valid @RequestBody T body) { return service.create(body); }
    @PutMapping("/{id}") public T update(@PathVariable Long id, @Valid @RequestBody T body) { return service.update(id, body); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable Long id) { service.delete(id); }
}
