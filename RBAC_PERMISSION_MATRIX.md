# RBAC Permission Matrix — KSY Global Service

> Source of truth: `ROLE_PERMISSIONS` in `src/lib/types.ts`, enforced server-side
> on every API route. This table is kept in sync with it.

## Role Hierarchy

```
OWNER (100) > IT_ADMIN (90) > DEVELOPER (85) > ADMIN (80) > ACCOUNTANT (75) > SALES (60) > PROJECT_MANAGER (55) > ASSISTANT (50) > COMPLIANCE (45) > DELIVERY (40) > WAREHOUSE (35) > VIEWER (10)
```

> **DEVELOPER (85)** — technical maintenance, read-only on business data:
> `documents.read`, `delivery.read`, `customers.read`, `company.read`,
> `audit.read`, `system.manage`, `reports.view`, `inventory.read`.
> Explicitly denied: `documents.create/update/finalize/cancel/delete/print`,
> `proforma.*`, `company.update`, `users.*`, `roles.manage`, `security.manage`,
> `delivery.create/update/confirm/delete/print`, `inventory.update`.

## Permission Matrix

### Documents

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `documents.read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `documents.create` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `documents.update` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `documents.finalize` | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `documents.cancel` | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `documents.delete` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `documents.print` | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

### Proforma

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `proforma.create` | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `proforma.convert` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

> A pro forma is created when the caller has `proforma.create` **or**
> `documents.create`; a definitive invoice requires `documents.create`.
> This is what lets ACCOUNTANT (`proforma.create` only) issue pro formas
> while still being blocked from definitive invoices.

### Customers

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `customers.read` | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `customers.create` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `customers.update` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `customers.delete` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

### Company

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `company.read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ |
| `company.read_sensitive` | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `company.update` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

### Delivery

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `delivery.read` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `delivery.create` | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `delivery.update` | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `delivery.confirm` | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| `delivery.delete` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `delivery.print` | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |

### Users & Access

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `users.read` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `users.create` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `users.update` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `users.disable` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `roles.manage` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

### System

| Permission | OWNER | IT_ADMIN | DEVELOPER | ADMIN | ACCOUNTANT | SALES | PROJECT_MANAGER | ASSISTANT | COMPLIANCE | DELIVERY | WAREHOUSE | VIEWER |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `audit.read` | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `security.manage` | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `system.manage` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `reports.view` | ✅ | ❌ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `inventory.read` | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| `inventory.update` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |

## Role Descriptions

| Role | Description |
|---|---|
| **OWNER** | Highest business authority. Full access to all features, settings, users, and audit. |
| **IT_ADMIN** | Technical operations. User management, security monitoring, system health. Limited business data access. |
| **DEVELOPER** | Technical maintenance only. Read business data, manage system health. No user management, no financial mutations, no company update. |
| **ADMIN** | Operational administration. Document management, customer management, delivery oversight. No user management. |
| **ACCOUNTANT** | Financial read access. View and print documents, create pro formas, view company sensitive data, view reports. |
| **SALES** | Create and manage proforma/definitive invoices. Manage customers. Print documents and delivery notes. |
| **PROJECT_MANAGER** | Delivery management. Create/update/confirm delivery notes. Print documents. View reports and inventory. |
| **ASSISTANT** | Prepare drafts. Assist with customers. Limited finalization access. |
| **COMPLIANCE** | Read-only audit and compliance access. View documents, customers, audit events, reports. |
| **DELIVERY** | View and update delivery notes. Print BL. Access delivery-related customer data and inventory read. |
| **WAREHOUSE** | Inventory read/update. View documents and delivery notes. |
| **VIEWER** | Read-only access to documents, customers, company settings, and delivery notes. |

## Security Rules

1. **Server-side enforcement**: All permissions are checked on the API routes, not just in the UI. Status transitions require granular perms: `EMISE` on documents requires `documents.finalize`, `CANCELLED` requires `documents.cancel`, `EMISE` on delivery requires `delivery.confirm`; mixed status+content writes are rejected (400).
2. **Object-level authorization**: Users can only access records they own (unless they have admin-level roles).
3. **Self-edit restriction**: Users cannot change their own role or status.
4. **Last owner protection**: The last active OWNER cannot be disabled, deleted, or demoted to a non-OWNER role.
5. **Role escalation prevention**: Users cannot assign roles higher than their own hierarchy level.
6. **Finalized status canonical**: `EMISE` is the canonical finalized state; legacy `FINALIZED` rows are backfilled to `EMISE` (migration `20260910000000`) and accepted transitionally (normalized server-side, aggregated in dashboards).
7. **Deletion guard**: Only `DRAFT` and `CANCELLED` documents/delivery notes can be deleted (`canDeleteDocument`), and records with linked delivery notes or conversions are rejected with 409. The documents list blocks the request up front instead of promising a "force delete" that the server would refuse.
8. **Create gate by type**: `POST /api/documents` authorises by document type — `proforma.create` **or** `documents.create` for a pro forma, `documents.create` for a definitive invoice. An invalid `date`/`validity` or unknown `customerId` is rejected with 400 before touching the database.
