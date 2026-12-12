# Components

`App.jsx` currently contains the shared shell, status badges, authentication screen, dashboard, request workflow, profile, donor, provider, and admin views. API calls are isolated under `src/services/api`; session data lives in `src/store/authStore.js`. As the API contract stabilizes, split page views and reusable UI primitives into the planned `pages/` and `components/` folders without changing service boundaries.
