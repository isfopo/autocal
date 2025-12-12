# Testing Guide

This document provides information about testing the AutoCal application, including test accounts, setup instructions, and testing guidelines.

## Quick Start

```bash
# Install dependencies
pnpm install

# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run linting
pnpm lint

# Run type checking
pnpm check
```

## Test Accounts

The application uses dynamic test accounts created during testing. There are **no seeded test accounts** in the database. Test accounts are created programmatically in the test files.

### Auth Service Test Accounts

From `src/lib/server/services/auth.test.ts`, the following test accounts are created:

| Email                 | Password         | Test Purpose                    |
| --------------------- | ---------------- | ------------------------------- |
| `test@example.com`    | `StrongP@ssw0rd` | Basic registration test         |
| `dup@example.com`     | `Password1`      | Duplicate email prevention test |
| `login@example.com`   | `Pass123!`       | Login functionality test        |
| `badpass@example.com` | `GoodPass1`      | Invalid password test           |
| `refresh@example.com` | `PassRefresh1`   | Token refresh test              |
| `logout@example.com`  | `LogoutPass1`    | Logout functionality test       |

### LLM Provider Test Accounts

The LLM provider tests (`src/lib/server/llm/providers.test.ts`) are **skipped by default** unless API keys are provided:

- **OpenAI Tests**: Require `OPENAI_API_KEY` environment variable
- **Gemini Tests**: Require `GEMINI_API_KEY` environment variable

## Testing Environment

### Database

Tests use a **local SQLite database** at `file:./var/sqlite/local.db`. The database is created automatically when running tests.

**Important Notes:**

- Test data is **not persistent** between test runs
- Tests assume database migrations have been applied
- Each test file resets the environment before running

### Environment Variables

Tests use the local environment configuration. Key environment variables:

```bash
APP_ENV=local
DATABASE_URL="file:./var/sqlite/local.db"
JWT_ACCESS_SECRET="local-access-secret"
JWT_REFRESH_SECRET="local-refresh-secret"
```

For LLM testing, add:

```bash
OPENAI_API_KEY="your-openai-key"
GEMINI_API_KEY="your-gemini-key"
LLM_PROVIDER="openai"  # or "gemini"
```

## Test Structure

### Test Files

- `src/lib/server/config/env.test.ts` - Environment configuration tests
- `src/lib/server/services/auth.test.ts` - Authentication service tests
- `src/lib/server/llm/providers.test.ts` - LLM provider integration tests

### Test Setup

Tests use:

- **Vitest** as the test runner
- **Node.js** environment (server-side testing)
- **SQLite** for database testing
- **Environment seeding** for consistent test data

## Running Tests

### All Tests

```bash
pnpm test
```

### Specific Test File

```bash
pnpm test src/lib/server/services/auth.test.ts
```

### Watch Mode

```bash
pnpm test:watch
```

### Coverage (if configured)

```bash
pnpm test:coverage
```

## Manual Testing

### Creating Test Accounts

If you need persistent test accounts for manual testing:

#### Via API

```bash
curl -X POST http://localhost:5173/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"TestPassword123!"}'
```

#### Via UI

1. Start the development server: `pnpm dev`
2. Go to `/register` and create an account
3. Or use the login page at `/login`

#### Programmatically

```typescript
import { register } from '$lib/server/services/auth';
await register('test@example.com', 'TestPassword123!');
```

### Testing the Chat Interface

1. Start the development server: `pnpm dev`
2. Navigate to `/chat`
3. Login with a test account
4. Test the conversational schedule creation

### Testing Schedule Generation

1. Complete a conversation in the chat interface
2. Navigate to `/schedules` to view generated schedules
3. Test schedule export functionality

## Testing Guidelines

### Writing Tests

1. **Use descriptive test names** that explain what is being tested
2. **Reset environment** before each test using `resetEnv()` and `seedEnv()`
3. **Test both success and failure cases**
4. **Mock external dependencies** when possible (API calls, etc.)
5. **Use appropriate assertions** with descriptive error messages

### Example Test Structure

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { seedEnv, resetEnv } from '../config/env.test';

describe('My Service', () => {
	beforeEach(() => {
		resetEnv();
		seedEnv('local');
	});

	it('should do something correctly', async () => {
		// Test implementation
		expect(result).toBe(expected);
	});
});
```

### Test Categories

- **Unit Tests**: Test individual functions and services
- **Integration Tests**: Test API endpoints and database interactions
- **E2E Tests**: Full user workflows (not yet implemented)

## Environment Setup

### Local Development

1. Copy `.env.example` to `.env`
2. Fill in required environment variables
3. Run database migrations: `pnpm db:migrate`
4. Start development server: `pnpm dev`

### Testing Environment

Tests automatically set up their own environment. No additional setup required.

## Troubleshooting

### Common Issues

1. **Database not found**: Run `pnpm db:migrate` to apply migrations
2. **Tests failing**: Ensure you're in the correct directory and dependencies are installed
3. **LLM tests skipped**: Add API keys to environment variables
4. **Port conflicts**: Make sure no other services are running on test ports

### Debug Mode

Run tests with verbose output:

```bash
pnpm test --reporter=verbose
```

### Database Reset

To reset the test database:

```bash
rm -f var/sqlite/local.db
pnpm db:migrate
```

## CI/CD

Tests are configured to run in CI/CD pipelines. The test suite includes:

- **Linting**: `pnpm lint`
- **Type checking**: `pnpm check`
- **Unit tests**: `pnpm test`
- **Build verification**: `pnpm build`

## Contributing

When adding new features:

1. **Write tests first** (TDD approach)
2. **Test both happy path and error cases**
3. **Update this documentation** if new test accounts or procedures are added
4. **Ensure all tests pass** before submitting PRs

## Test Coverage

Current test coverage includes:

- ✅ Environment configuration
- ✅ Authentication (registration, login, token refresh, logout)
- ✅ LLM provider interfaces (skipped without API keys)
- 🔄 Database operations
- 🔄 API endpoints
- 🔄 UI components (E2E tests not yet implemented)

## Future Testing Improvements

- [ ] End-to-end tests with Playwright
- [ ] API integration tests
- [ ] Performance testing
- [ ] Load testing
- [ ] Accessibility testing
