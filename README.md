# Stakers Choice homepage redesign

Responsive front-end prototype for the TegaTips/Stakers Choice football pool betting homepage.

## Run locally

From this directory, start a local web server:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Data integration

The interface contains no coupon, fixture, payout, winner or announcement records inside the HTML templates. The browser loads homepage data through the endpoint defined in `config.js`.

For local preview, `useProductionApi` is `false`, so the interface reads `data/homepage.json`. This JSON file is demonstration data modelled from the public website and is not a production source of truth.

For production:

1. Set `useProductionApi` to `true` in `config.js`.
2. Implement `GET /api/homepage` in the existing application.
3. Return the same JSON shape as `data/homepage.json`.
4. Generate the response from the application database and admin settings.

## Dynamic fields

- Current coupon and closing time
- Fixtures and results
- Pool products and availability
- Payout ranges and multipliers
- Announcements
- Verified winners
- Company, licence and support details
- FAQ content
- All operational links

## Important production checks

- Confirm whether the public brand is `TegaTips` or `Stakers Choice` and use one name consistently.
- Replace the short licence description with the exact approved licence information.
- Confirm the minimum stake for every product before publishing it.
- Return only approved winner records.
- Enforce authentication, staking, wallet and payout rules on the server.
