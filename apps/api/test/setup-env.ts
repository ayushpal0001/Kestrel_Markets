// Tests import modules that read the env singleton at load time. Provide
// inert values so unit tests never touch a real environment or database.
process.env.DATABASE_URL ??= "postgresql://kestrel:test@127.0.0.1:5433/kestrel?schema=public";
process.env.JWT_SECRET ??= "test-jwt-secret";
process.env.JWT_REFRESH_SECRET ??= "test-jwt-refresh-secret";
process.env.CSRF_SECRET ??= "test-csrf-secret";
process.env.MFA_ENCRYPTION_KEY ??= "test-mfa-encryption-key-0123456789";
process.env.APP_URL ??= "http://localhost:3000";
process.env.API_URL ??= "http://localhost:4000";
process.env.REAL_MONEY_ENABLED ??= "false";