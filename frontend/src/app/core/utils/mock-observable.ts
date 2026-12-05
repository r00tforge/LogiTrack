import { Observable, defer, delay, of, throwError } from 'rxjs';

/** Gives mock requests the same asynchronous shape as an HTTP request. */
export function mockResult<T>(factory: () => T, delayMs = 260): Observable<T> {
  return defer(() => {
    try {
      return of(factory());
    } catch (error) {
      return throwError(() => error);
    }
  }).pipe(delay(delayMs));
}
