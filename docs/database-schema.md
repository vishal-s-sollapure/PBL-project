# Cloud Firestore Database Schema

All timestamps use Firestore `serverTimestamp()` unless otherwise noted. Passwords are never stored in Firestore.

---

## 1. `users/{userId}` (Private Account Document)

Document ID equals `FirebaseAuth.uid`. Readable only by the owner or an admin.

| Field | Type | Required | Constraints / Notes |
| --- | --- | --- | --- |
| `uid` | `string` | Yes | Must match `userId` and `request.auth.uid` |
| `fullName` | `string` | Yes | 1–120 characters |
| `email` | `string` | Yes | Immutable by user after creation |
| `phoneNumber` | `string` | Yes | 10-digit Indian mobile (`^[6-9][0-9]{9}$`) |
| `role` | `string` | Yes | `'donor' \| 'requester' \| 'volunteer'` (immutable by user) |
| `city` | `string` | Yes | 1–80 characters |
| `locality` | `string` | Yes | Approximate area/locality, 1–120 chars |
| `isActive` | `boolean` | Yes | `true` on creation; admin can toggle |
| `contactConsent` | `boolean` | Yes | Explicit user consent for coordination contact |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | Yes | Server timestamp |

---

## 2. `donorProfiles/{userId}` (Discovery Profile)

Document ID equals `FirebaseAuth.uid`. Readable by signed-in users. Never stores phone numbers, emails, or exact home addresses.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `userId` | `string` | Yes | Matches `userId` |
| `displayName` | `string` | Yes | Display name for donor cards |
| `bloodGroup` | `string` | Yes | `'A+' \| 'A-' \| 'B+' \| 'B-' \| 'AB+' \| 'AB-' \| 'O+' \| 'O-'` |
| `availability` | `string` | Yes | `'available' \| 'temporarily_unavailable' \| 'not_donating'` |
| `city` | `string` | Yes | Display city |
| `cityNormalized` | `string` | Yes | Lowercase trimmed city for exact filtering |
| `locality` | `string` | Yes | Approximate area/locality |
| `localityNormalized` | `string` | Yes | Lowercase trimmed locality for prefix/client filtering |
| `contactConsent` | `boolean` | Yes | Whether donor permits coordination contact |
| `lastAvailabilityUpdate` | `timestamp` | Yes | Server timestamp |
| `profileUpdatedAt` | `timestamp` | Yes | Server timestamp |

---

## 3. `bloodRequests/{requestId}`

Auto-generated document ID. Readable by signed-in users.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `requesterId` | `string` | Yes | `uid` of creating user |
| `requesterName` | `string` | Yes | Patient or requester contact name |
| `bloodGroup` | `string` | Yes | One of the 8 standard blood groups |
| `hospitalName` | `string` | Yes | Hospital/clinic name |
| `city` | `string` | Yes | City name |
| `cityNormalized` | `string` | Yes | Lowercase trimmed city |
| `locality` | `string` | Yes | Approximate hospital area |
| `unitsRequested` | `number` | Yes | Integer 1–10 |
| `requiredDate` | `string` | Yes | ISO date `YYYY-MM-DD` |
| `urgency` | `string` | Yes | `'normal' \| 'urgent' \| 'critical'` |
| `notes` | `string` | No | Optional non-sensitive coordination notes (max 500 chars) |
| `contactMethod` | `string` | Yes | `'in_app' \| 'consented_phone'` |
| `contactConsent` | `boolean` | Yes | Requester consent |
| `status` | `string` | Yes | `'open' \| 'in_progress' \| 'fulfilled' \| 'cancelled'` |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | Yes | Server timestamp |
| `closedAt` | `timestamp \| null` | No | Set when fulfilled or cancelled |

---

## 4. `donorResponses/{responseId}`

Deterministic document ID: `{requestId}_{donorId}` to enforce one response record per donor per request at the database rule level.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `requestId` | `string` | Yes | Target `bloodRequests` doc ID |
| `donorId` | `string` | Yes | Responding donor `uid` |
| `donorName` | `string` | Yes | Donor display name |
| `donorCity` | `string` | Yes | Donor city |
| `donorLocality` | `string` | Yes | Donor approximate area |
| `requesterId` | `string` | Yes | Owner of the blood request |
| `responseStatus` | `string` | Yes | `'accepted' \| 'declined' \| 'withdrawn'` |
| `shareContact` | `boolean` | Yes | Donor chooses whether to share contact with requester |
| `sharedPhone` | `string \| null` | No | Populated only if `shareContact == true` |
| `note` | `string` | No | Optional short message |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | Yes | Server timestamp |

---

## 5. `volunteerProfiles/{userId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `userId` | `string` | Yes | Matches `userId` |
| `displayName` | `string` | Yes | Volunteer name |
| `assistanceTypes` | `array<string>` | Yes | Subset of `['donor_coordination', 'hospital_coordination', 'community_support', 'request_follow_up']` |
| `city` | `string` | Yes | Display city |
| `locality` | `string` | Yes | Approximate locality |
| `availability` | `string` | Yes | `'available' \| 'busy' \| 'unavailable'` |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | Yes | Server timestamp |

---

## 6. `volunteerTasks/{taskId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `requestId` | `string` | Yes | Related `bloodRequests` doc ID |
| `requesterId` | `string` | Yes | Requester `uid` |
| `volunteerId` | `string` | Yes | Assigned/volunteering user `uid` |
| `taskType` | `string` | Yes | `'donor_coordination' \| 'hospital_coordination' \| 'community_support' \| 'request_follow_up'` |
| `taskStatus` | `string` | Yes | `'assigned' \| 'in_progress' \| 'completed' \| 'declined'` |
| `description` | `string` | Yes | Coordination summary (non-medical) |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | Yes | Server timestamp |

---

## 7. `notifications/{notificationId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `recipientId` | `string` | Yes | Target user `uid` |
| `senderId` | `string` | Yes | Originating user `uid` |
| `title` | `string` | Yes | Short notification title |
| `message` | `string` | Yes | Notification body |
| `type` | `string` | Yes | `'donor_response' \| 'request_update' \| 'volunteer_task' \| 'system'` |
| `relatedDocumentId` | `string` | No | Related request/task ID |
| `read` | `boolean` | Yes | Starts `false` |
| `createdAt` | `timestamp` | Yes | Server timestamp |

---

## 8. `adminReports/{reportId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `reportedBy` | `string` | Yes | Reporting user `uid` |
| `targetType` | `string` | Yes | `'bloodRequest' \| 'donorProfile' \| 'user'` |
| `targetId` | `string` | Yes | Target document ID |
| `reason` | `string` | Yes | Reason for moderation review |
| `status` | `string` | Yes | `'pending' \| 'reviewed' \| 'resolved' \| 'dismissed'` |
| `reviewedBy` | `string \| null` | No | Admin `uid` |
| `createdAt` | `timestamp` | Yes | Server timestamp |
| `updatedAt` | `timestamp` | No | Server timestamp |
