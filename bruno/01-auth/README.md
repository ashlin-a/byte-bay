# Auth

Bootstraps the session used by all subsequent folders.

**Sequence:**

1. **Sign Up** — generates a unique timestamped email, creates the account, saves `testEmail`
2. **Sign In** — authenticates with that email, extracts `better-auth.session_token` from the `Set-Cookie` header, saves it as `sessionCookie`
3. **Me** — verifies the session is valid before proceeding

**Notes:**

- Sign-up uses a dynamic email (`test+{timestamp}@bytebay.dev`) so the collection can run repeatedly without conflicts
- Sign-in and sign-out require an `Origin` header — Better Auth returns 403 without it
- `sessionCookie` holds only the token value (not the full header), injected via `Cookie: better-auth.session_token={{sessionCookie}}`

**Custom routes** (`/api/auth/sign-up`, `/api/auth/me`) are handled by the Express router.
**Native Better Auth routes** (`/sign-in/email`, `/sign-out`) are handled by `toNodeHandler`.
