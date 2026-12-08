package com.logistics.service;
import com.logistics.exception.ApiException;
import java.util.List;
import org.springframework.beans.*;
import org.springframework.data.jpa.repository.JpaRepository;

public abstract class CrudService<T> {
    protected final JpaRepository<T, Long> repo;
    private final String idField;
    private final String label;
    protected CrudService(JpaRepository<T, Long> repo, String idField, String label) {
        this.repo = repo; this.idField = idField; this.label = label;
    }
    public List<T> findAll() { return repo.findAll(); }
    public T get(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound(label + " not found with id " + id));
    }
    public T create(T e) {
        new BeanWrapperImpl(e).setPropertyValue(idField, null);
        return repo.saveAndFlush(e);
    }
    public T update(Long id, T in) {
        T ex = get(id);
        BeanUtils.copyProperties(in, ex, idField, "createdAt");
        return repo.saveAndFlush(ex);
    }
    public void delete(Long id) { repo.delete(get(id)); repo.flush(); }
}
