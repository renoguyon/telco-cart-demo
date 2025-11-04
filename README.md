# Telco cart demo

This is a prototype of cart management for a telecom company, build with Node, Typescript, Express, unit tested with Vitest.

### Setup locally

```bash
cp .env.sample .env
# Configure your env variables as needed
npm i
npm run dev
```

### Code Quality tools

```bash
# Lint + Prettier
npm run lint
npm run lint:fix

# Typecheck
npm run check:types

# Run unit tests
npm run test:unit
npm run test:unit:ui

# Run functional tests
npm run test:func
npm run test:func:ui

# Run all tests
npm run test:all
```

### Build and start

```bash
npm run build
npm run start
```

### Happy path testing

Import included `postman_collection.json` and run endpoints in their respecting order.

- Creating a session with a given postal code will check and store eligibility status
- Catalog queries should return products based on eligibility context
- Adding an Internet plan will result in a cart with regular price
- Adding a mobile plan will result in a cart with a combo discount
- Adding another internet plan will result in a cart with replaced internet plan
