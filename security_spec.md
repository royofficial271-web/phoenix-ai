# Security Specification - Phoenix AI

## 1. Data Invariants
- A user profile must match the authenticated `uid`.
- A conversation must belong to the user (`userId` matches `auth.uid`).
- A message must belong to a conversation owned by the user.
- Timestamps and IDs must be validated to prevent poisoning.

## 2. The "Dirty Dozen" Payloads (Red Team Test Cases)
1. **Identity Spoofing**: Creating a user profile with a different `uid` than the auth token.
2. **Access Escalation**: Reading another user's conversations by guessing the ID.
3. **Ghost Conversion**: Creating a conversation for another user.
4. **ID Poisoning**: Injecting a 1MB string as a conversation ID.
5. **Resource Exhaustion**: Writing a 1MB message content.
6. **Relational Break**: Adding a message to a conversation that doesn't exist (if checked).
7. **Timestamp Fraud**: Setting a future `createdAt` date from the client.
8. **Shadow Field Injection**: Adding an `isAdmin: true` field to a user profile.
9. **Deletion Hijack**: Deleting another user's conversation.
10. **Query Scraping**: Attempting to list all conversations across all users.
11. **State Shortcut**: Updating the `userId` of a conversation after creation.
12. **Immutable Violation**: Changing `createdAt` on an existing conversation.

## 3. Mitigation Strategies
- Use `isOwner()` helper for all paths.
- Mandatory `isValidId()` and `isValid[Entity]()` checks.
- `keys().size()` checks to prevent shadow fields.
- `resource.data.field == request.auth.uid` validation.
- PII (email) is isolated to the owner via `allow get: if isOwner(userId)`.
