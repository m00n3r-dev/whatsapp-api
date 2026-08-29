/**
 * Express middleware guarding the /api/* routes.
 *
 * Will validate the X-API-Key header against API_KEY and reject requests
 * without a valid key with 401.
 */
