# Repair book

A landlord’s record of repairs and this month’s rent, for a handful of flats. The tenant files a repair from a link. The page stores the landlord’s note of what arrived. It does not collect a payment.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints. Sign in with your name and phone. Add a flat, copy the tenant link, and open that link in the browser.

```bash
npm run build
```

## API

The app reads `VITE_API_BASE_URL` (see `.env.example`). On startup it calls `GET {base}/health`. If that answers with a 2xx, every screen uses the typed client in `src/api/http.ts`. If the variable is unset, or the API is not up, the same screens use the local mock in `src/api/mock.ts`. The mock keeps the record in this browser only.

Copy `.env.example` to `.env` and point it at the NestJS API when that service is running. The client speaks the paths below. Amounts are whole rupees. Photos are sent as `photoDataUrl` (`data:image/...`) and returned as `{ "url": "..." }`, either a data URL or an absolute URL. Errors are `{ "message": "..." }`.

Landlord routes send `Authorization: Bearer <accessToken>`. Tenant routes use the link token only.

| Method | Path | Body |
| --- | --- | --- |
| `GET` | `/health` | |
| `POST` | `/auth/login` | `{ "name", "phone" }` → `{ "accessToken", "landlord" }` |
| `GET` | `/units` | |
| `POST` | `/units` | `UnitWrite` |
| `GET` | `/units/:id` | unit, its repairs, and its rent lines |
| `PATCH` | `/units/:id` | `UnitWrite` |
| `GET` | `/repairs` | |
| `POST` | `/repairs` | `{ "unitId", "description", "photoDataUrl" }` |
| `GET` | `/repairs/:id` | |
| `PATCH` | `/repairs/:id` | `{ "status": "open" \| "in_progress" \| "closed" }` |
| `POST` | `/repairs/:id/notes` | `{ "text", "photoDataUrl" }` |
| `GET` | `/rent?month=YYYY-MM` | one line per occupied flat |
| `POST` | `/units/:unitId/rent/receipts` | `{ "month", "amountRupees", "date", "method", "reference" }` |
| `GET` | `/tenant/:token` | that flat’s repairs only |
| `POST` | `/tenant/:token/repairs` | `{ "description", "photoDataUrl" }` |
| `POST` | `/tenant/:token/repairs/:id/notes` | `{ "text", "photoDataUrl" }` |

`UnitWrite` is `{ "label", "occupancy": "occupied" | "vacant", "tenancy" }`. For an occupied flat, `tenancy` is `{ "tenantName", "tenantPhone", "monthlyRentRupees", "dueDay", "leaseEndDate" }`. A blank `dueDay` is the 1st. A vacant flat has `tenancy: null`, no tenant link, and no rent line.

A repair starts as `open`. Status history stores who changed it and when. Notes can carry one more photo; the opening photo stays the one photo the repair was filed with. The method on a rent receipt is text the landlord types. Further receipts in the same month add to that month’s received total. A flat stays unpaid while received is below due.

The tenant link does not show rent, and it cannot change a status.
