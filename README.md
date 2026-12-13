# Laravel Company

The official website for [Laravel Company](https://laravelcompany.com), built with a modern tech stack focused on performance, SEO, and developer experience.

## 🚀 Tech Stack

- **Framework**: [Astro 5](https://astro.build/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Phosphor Icons](https://phosphoricons.com/) via `astro-icon`
- **Fonts**: [Inter Variable](https://fontsource.org/fonts/inter)
- **Deployment**: Static Site Generation (SSG)

## ✨ Key Features

- **Product Showcases**: Dedicated landing pages for [Laravel SEO](https://laravelseo.com), [Laravel Mail](https://laravelmail.com), [Laravel GPT](https://laravelgpt.com), and [Laravel Social](https://laravelsocial.com).
- **Integrated Shop**: A dynamic shop section fetching products from the Laravel Company API with built-in caching and optimization.
- **Dark Mode**: Fully converted and optimized dark theme for better accessibility and modern look.
- **Performance Optimized**: 
  - Image optimization via Sharp
  - 100/100 Lighthouse scores for SEO and Accessibility
  - Automatic sitemap generation
  - Zero-JS by default where possible

## 🛠️ Development

### Prerequisites

- Node.js (Latest LTS recommended)
- npm

### Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

### Command Palette

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts local dev server at `localhost:4321` |
| `npm run build` | Builds your static site to `dist/` |
| `npm run preview` | Previews your build locally |
| `npm run astro ...` | Run any Astro CLI command |

## 📁 Project Structure

```text
/
├── public/          # Static assets (favicons, etc.)
├── src/
│   ├── assets/      # Images and SVG icons used in components
│   ├── components/  # Reusable UI components (Footer, Header, Hero, etc.)
│   ├── layouts/     # Base layouts (Layout.astro)
│   ├── pages/       # Route components (Home, Software, Shop, Contact)
│   └── styles/      # Global CSS and Tailwind directives
├── astro.config.mjs # Astro configuration & integrations
└── tailwind.config.mjs
```

## 📄 License

&copy; 2026 Laravel Company. All rights reserved.

## Booking country eligibility

The contact page resolves booking eligibility through the /api/booking-eligibility Cloudflare Pages Function. Country detection uses Cloudflare trusted request country metadata, so no visitor IP is stored, logged, sent to the browser, or passed to an external geolocation service. Query parameters and visitor-supplied headers are ignored.

Restricted ISO country codes are configured with the Cloudflare Pages environment variable BOOKING_RESTRICTED_COUNTRIES as a comma-separated list. Values are trimmed and normalised to uppercase. The default is IN,PK; set the binding in both preview and production environments before deployment if a different list is required.

The endpoint fails open: missing country metadata, invalid data, endpoint errors, non-success responses, and the browser 2.5-second timeout all preserve the normal Calendly experience. The response is privately cached for five minutes. Restricted visitors never receive the Calendly iframe or script and the Calendly CTA remains hidden; existing clients can still call or email directly.

Cloudflare request metadata is the existing hosting platform geolocation provider, so this implementation does not call ip-api.com and has no extra provider licence or API key. If the hosting platform changes, replace functions/_lib/cloudflareCountryProvider.js without changing the contact page or eligibility rules. The free ip-api.com endpoint must not be introduced for production use because it has no HTTPS support and is not licensed for commercial use.

## Agent prompt generator

Compose task-specific agent briefs offline from the existing prompt database:

```sh
python3 scripts/generate_agent_prompt.py --search "code review" --developers --list
python3 scripts/generate_agent_prompt.py --id 217 --task "Review queue retry handling; return findings and tests, do not deploy." --output /tmp/review-agent.md
```

See [the CLI guide](docs/agent-prompts.md) for context files, Markdown/JSON output, source provenance and tests. No API keys, model calls or deployment required.

## Laravel Company website chat

The shared layout can show a WhatsApp button in the header and a floating launcher. Both open the same in-page message panel. It stays hidden in production unless `PUBLIC_WHATSAPP_VISITOR_CHAT=true` is present at Astro build time. The development UI is visible by default, but `astro dev` does not run Pages Functions. Use an isolated Pages preview or a fixture for `/api/visitor-chat`.

The Pages function holds `WHATSAPP_VISITOR_CHAT_KEY` as a private runtime secret and takes the exact site origin from `WHATSAPP_VISITOR_CHAT_ORIGIN`. The latter must match the origin serving the page. Never set the key as a `PUBLIC_` variable. The worker uses the trusted Cloudflare client address for abuse limits and never accepts an operator number or a recipient from browsers. `GET /api/visitor-chat` starts or resumes a private browser session with a Secure, HttpOnly, SameSite cookie; `POST` queues a text message with an idempotency UUID. A 202 means queued, not delivered. Browser replies are read only while the panel is open, using the same session cookie. No private chat credentials or raw Chat responses are sent to the browser.

Example against an isolated HTTPS Pages preview with a fixture operator (do not run a write against production as a smoke test):

```sh
origin=https://your-isolated-preview.example
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT
curl -fsS -b "$jar" -c "$jar" "$origin/api/visitor-chat"
curl -fsS -b "$jar" -c "$jar" -H "Origin: $origin" \
  -H 'Content-Type: application/json' \
  -d '{"id":"82cb7306-6f84-4815-8ade-404308dd2f81","message":"Fixture enquiry"}' \
  "$origin/api/visitor-chat"
curl -fsS -b "$jar" -c "$jar" "$origin/api/visitor-chat"
```

Before enabling: provision the matching Chat service key, verify the dedicated WhatsApp sender and separate operator inbox, run the Chat migration and transcript-pruning schedule, and set up edge abuse limits. Disclose the actual WhatsApp processing and applicable retention in the privacy notice before launch. Expiring the website transcript does not erase copies held in the WhatsApp inbox or the normal Chat message history. Keep the build flag off until the end-to-end gate passes. Rollback: turn off the site flag, remove the runtime key to stop traffic immediately, and leave the data in place until the owner confirms cleanup.
