# EduTrio API Contract & Development Guide

`api-contract.json` is the **single source of truth** for all EduTrio REST endpoints, enums, permission keys, and entity models.

## 1. How to Add a New Endpoint

When adding an endpoint to EduTrio:
1. Open `api-contract.json`.
2. Locate the corresponding module in the `modules` array (e.g., `Fee Management` or `Attendance`).
3. Add the endpoint definition under `endpoints`:
   ```json
   {
     "path": "/fees/receipts/:id/refund",
     "method": "POST",
     "description": "Process a fee refund with administrative authorization",
     "permission": "fees.concessions.manage",
     "request": {
       "body": {
         "amount": { "type": "number", "required": true },
         "reason": { "type": "string", "required": true }
       }
     },
     "response": {
       "status": 200,
       "body": {
         "success": true,
         "data": { "refundId": "string", "status": "string" }
       }
     }
   }
   ```
4. Update the TypeScript interface in the corresponding API service (`src/api/services/`).
5. Update or extend the mock handler in `src/services/LocalStorageSync.ts` or `src/mocks/` to support offline test simulation.

## 2. Standard API Envelope

Every backend response must conform to the standard envelope:
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "total": 120,
    "page": 1,
    "pageSize": 20,
    "totalPages": 6
  },
  "requestId": "req_89f2a014e"
}
```

Error responses return standard RFC error structures:
```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_PERMISSIONS",
    "message": "User does not possess fees.collect permission",
    "details": []
  },
  "requestId": "req_89f2a014e"
}
```

