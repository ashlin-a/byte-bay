# Users

Tests the authenticated user profile endpoints.

**Sequence:**

1. **Get Me** — `GET /api/users/me` returns the current user's profile
2. **Update Me** — `PATCH /api/users/me` updates `name` and/or `image`

**Updatable fields:**

| Field   | Type         | Constraints              |
| ------- | ------------ | ------------------------ |
| `name`  | string       | 1–255 chars, optional    |
| `image` | string (URL) | max 2048 chars, optional |

Both fields are optional — send only the ones you want to update.

**Note:** Email and password changes are handled by Better Auth native routes,
not this module.
