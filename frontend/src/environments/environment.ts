export const environment = {
  production: false,
  /**
   * Flip this flag to false when the Spring Boot API is available.
   * Every domain service already contains the HTTP path used by the backend.
   */
  // Set to true for offline demos; false uses the Spring Boot API below.
  useMockApi: false,
  apiBaseUrl: 'http://localhost:8080/api',
};
