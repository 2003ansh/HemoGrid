# Routes and access

All non-login routes require an authenticated session. Donor, provider, and admin pages additionally enforce client-side role visibility; the API remains the authorization authority. Unauthorized routes redirect to the dashboard.
