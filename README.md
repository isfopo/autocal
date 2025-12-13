# AutoCal - Intelligent Scheduling Assistant

AutoCal is an AI-powered scheduling assistant built with [SvelteKit](https://svelte.dev/docs/kit/introduction/), [Hono](https://hono.dev/), and [Cloudflare Workers](https://workers.cloudflare.com/). It uses conversational AI to create personalized schedules based on your goals, constraints, routines, and habits.

## Features

- **Conversational AI**: Natural language chat interface powered by Gemini AI
- **Personalized Schedules**: AI-generated calendars tailored to your lifestyle
- **Cloudflare D1 Database**: Scalable SQLite-compatible database
- **JWT Authentication**: Secure user management with refresh tokens
- **ICS Calendar Export**: Subscribe to your schedules in any calendar app
- **Responsive UI**: Built with Tailwind CSS and Skeleton UI

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm v10
- Cloudflare account (for D1 and deployment)

### Installation

1. Clone the repository:

   ```bash
   git clone <repository-url>
   cd autocal
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your API keys
   ```

### Development

Run the development server with D1 (requires D1 setup):

```bash
pnpm run dev:workers
```

Open [http://localhost:5173](http://localhost:5173) with your browser to see the result.

### Database Setup

1. Authenticate with Cloudflare:

   ```bash
   wrangler auth login
   ```

2. Create D1 database:

   ```bash
   wrangler d1 create autocal-db
   ```

3. Update `wrangler.toml` with the database ID

4. Push schema:
   ```bash
   wrangler d1 migrations apply autocal-db
   ```

### Deployment

Deploy to Cloudflare Workers:

```bash
pnpm run deploy:workers
```

Set production secrets:

```bash
wrangler secret put GEMINI_API_KEY
wrangler secret put JWT_ACCESS_SECRET
wrangler secret put JWT_REFRESH_SECRET
```

## Learn More

To learn more about Hono and SvelteKit, take a look at the following resources:

- [SvelteKit Documentation](https://svelte.dev/docs/kit/introduction) - learn about SvelteKit features and API.
- [Learn SvelteKit](https://svelte.dev/tutorial/kit/introducing-sveltekit) - an interactive SvelteKit tutorial.

You can check out [the SvelteKit GitHub repository](https://github.com/sveltejs/kit/) - your feedback and contributions are welcome!
