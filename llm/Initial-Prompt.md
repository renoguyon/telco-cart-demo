# Project Implementation Instructions

## Project Context

You are implementing a **Telecom Cart Demo API** - a prototype shopping cart system for a telecommunications company. This API simulates a Salesforce Industries (Communications Cloud) backend for managing customer shopping carts with products like Internet and Mobile plans.

The system handles:
1. Service eligibility validation based on geographic postal codes
2. Dynamic product catalog filtering
3. Cart composition rules with business constraints
4. Pricing engine with promotional discounts and bundle credits

## Technical Guidelines

### Code Style & Quality

**CRITICAL:** Before starting implementation, analyze the existing codebase to understand and follow the established coding patterns:
- Review existing file structure and naming conventions
- Examine how imports/exports are organized
- Study error handling patterns already in place
- Check how async/await is used throughout the codebase

**On every iteration:**
1. Run `npm run check:types` to verify TypeScript correctness
2. Run `npm run lint:fix` to ensure code style compliance
3. Ensure all code passes these checks before proceeding

**Code Architecture Principles:**
- **Pure functions over classes** - Use functional programming style with interfaces and pure functions
- **Separation of concerns** - Keep business logic, data access, and HTTP handling separate
- **Readable and maintainable** - Code should be self-documenting with clear variable names
- **Type safety** - Leverage TypeScript's type system fully, avoid `any` types
- **Error handling** - Use explicit error types and descriptive error messages

### Function Signature Pattern

All service functions should follow this pattern:
```typescript
// ✅ CORRECT - Pure function with interface
interface MyService {
  doSomething: (param: Type) => Promise<Result>;
}

// ❌ INCORRECT - Avoid classes
class MyService {
  doSomething(param: Type): Promise<Result> { }
}
```

## Required Reading

Before writing any code, you **MUST** read and understand these three specification documents:

### 1. FUNCTIONAL_SPECS.md
Contains the business requirements and use cases. This defines WHAT the system must do.

### 2. SPEC_A_ARCHITECTURE.md
Defines the technical architecture, services structure, data models, and design patterns. This defines HOW the system is organized.

### 3. SPEC_B_API.md
Specifies the REST API endpoints, request/response formats, and error handling. This defines the public interface.

**These specs are the source of truth.** If there's any ambiguity or contradiction between the specs and your implementation, the specs take precedence. Ask for clarification if needed.

## Implementation Strategy

We will implement this system **incrementally, layer by layer**. Do NOT try to implement everything at once.

### Phase 1: Foundation Layer (Data & Storage)
**Goal:** Set up the data layer that everything else depends on.

1. **Create mock data fixtures** (`src/data/`)
- `products.json` - Product catalog with all attributes
- `eligibility.json` - Postal code to service availability mappings
- `discounts.json` - Discount schedules including bundle rules

2. **Implement Stores** (`src/store/`)
- `ProductStore.ts` - In-memory product catalog
- `EligibilityStore.ts` - Postal code eligibility mappings
- `DiscountStore.ts` - Discount schedules
- `CartStore.ts` - Active cart storage
- `SessionStore.ts` - Session management

3. **Create all TypeScript types** (`src/types/`)
- Organize by domain: `salesforce/`, `domain/`, `api/`
- Ensure all interfaces from specs are defined
- Verify types compile with `npm run check:types`

**Validation checkpoint:** All stores should initialize successfully from fixtures, and all types should compile without errors.

---

### Phase 2: Business Logic Layer (Services)
**Goal:** Implement core business logic services.

4. **EligibilityService** (`src/services/eligibility/`)
- Implement all functions from SPEC_A
- Unit test with various postal codes
- Verify integration with EligibilityStore

5. **CatalogService** (`src/services/catalog/`)
- Implement product filtering by eligibility
- Unit test catalog queries
- Verify integration with ProductStore

6. **ValidationService** (`src/services/validation/`)
- Implement all validation rules
- Test family limits, quantity constraints, infrastructure checks
- Ensure dynamic quantity constraints from product config

7. **PricingService** (`src/services/pricing/`)
- Implement pricing calculations
- Test discount detection and application
- Verify bundle discount logic (Internet + Mobile = -$25)

8. **CartService** (`src/services/cart/`)
- Implement cart lifecycle management
- Test product addition with replacement logic
- Verify automatic pricing recalculation
- Test expiration and session isolation

**Validation checkpoint:** All services should have passing unit tests and work correctly in isolation.

---

### Phase 3: HTTP Layer (API)
**Goal:** Expose services via REST API.

9. **Middleware** (`src/http/middleware/`)
- Session middleware (extract/validate x-session-id header)
- **Important** Read dotpress documentation to read about `RouteMiddleware` and `RouteDefinition`
- Error handler middleware (map errors to HTTP responses)

10. **Handlers** (`src/http/handlers/`)
- Implement all endpoints from SPEC_B_API
- **Important** Read dotpress documentation to read about `RouteMiddleware` and `RouteDefinition` and check existing routes as examples
- Request body and params must be validated with zod schema using `schema?: SchemaFactory`
- Follow request/response types exactly
- Ensure proper error responses

11. **Routes** (`src/http/routes.ts`)
- Wire up all endpoints
- Test each endpoint with curl or Postman

**Validation checkpoint:** All API endpoints should work correctly and match SPEC_B_API exactly.

---

### Phase 4: Integration & Polish
**Goal:** End-to-end testing and refinement.

12. **Integration testing**
- Test complete user flows (see Use Cases in FUNCTIONAL_SPECS.md)
- Verify session isolation between users
- Test cart expiration behavior

13. **Error handling review**
- Ensure all error paths return proper responses
- Verify validation errors include helpful details

14. **Code cleanup**
- Remove any unused code
- Add JSDoc comments where helpful
- Final `npm run lint:fix` and `npm run check:types`

---

## Working Instructions

### For Each Implementation Task:

1. **Read the relevant spec section** carefully before writing code
2. **Implement the smallest possible unit** (one function, one endpoint)
3. **Test immediately** - Don't move forward with broken code
4. **Run checks** - `npm run check:types && npm run lint:fix`
5. **Commit frequently** - Small, focused commits with clear messages
6. **Ask questions** if specs are unclear or seem contradictory

### Communication:

- **Before starting a phase**, confirm you've read the relevant specs
- **After completing each item**, provide a brief summary of what was implemented
- **If you encounter issues**, describe the problem clearly and suggest solutions
- **If specs are ambiguous**, ask for clarification rather than making assumptions

### What NOT to Do:

- ❌ Don't skip ahead to later phases
- ❌ Don't implement features not in the specs
- ❌ Don't use classes when pure functions are specified
- ❌ Don't commit code that doesn't pass type checking or linting
- ❌ Don't create "placeholder" or "TODO" implementations - make it work

## Success Criteria

The implementation is complete when:
- ✅ All types compile without errors
- ✅ All services implement their interfaces from SPEC_A
- ✅ All API endpoints match SPEC_B exactly
- ✅ All use cases from FUNCTIONAL_SPECS work end-to-end
- ✅ Code passes linting and type checking
- ✅ Session isolation works correctly (multiple users don't interfere)
- ✅ Cart expiration works (30 minutes, auto-extends on activity)

## Ready to Start?

Please confirm you have:
1. ✅ Read FUNCTIONAL_SPECS.md
2. ✅ Read SPEC_A_ARCHITECTURE.md
3. ✅ Read SPEC_B_API.md
4. ✅ Analyzed the existing codebase structure
5. ✅ Understand the phase-by-phase implementation strategy

Once confirmed, we'll begin with **Phase 1: Foundation Layer** - creating the mock data fixtures.
