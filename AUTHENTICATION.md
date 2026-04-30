# ProofRail Authentication System

## Overview

ProofRail now includes a complete authentication system supporting:
- **Email/Password Registration and Login**
- **Google OAuth 2.0 Integration**
- **JWT-based Token Management**
- **Role-based Access Control** (Sponsors & Contributors)

## Architecture

### Backend (Express.js + SQLite)
- JWT token generation and validation
- Bcrypt password hashing
- Google OAuth callback handling
- Email/password credentials verification

### Frontend (Next.js + NextAuth.js)
- NextAuth.js session management
- Google OAuth provider integration
- Protected pages and routes
- Automatic token refresh

## Setup Instructions

### 1. Backend Setup

#### Install Dependencies
```bash
cd backend
npm install
```

#### Environment Variables
Copy `.env.example` to `.env` and configure:

```env
PORT=4000
NODE_ENV=development
DB_PATH=./proofrail.db

# JWT Configuration
JWT_SECRET=your-very-secure-secret-key-change-this-in-production
JWT_EXPIRY=7d

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Frontend URL for CORS
FRONTEND_URL=http://localhost:3000
```

#### Google OAuth Setup
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable the Google+ API
4. Create OAuth 2.0 credentials (Web application type)
5. Add authorized redirect URIs:
   - `http://localhost:3000` (development)
   - `http://localhost:3000/api/auth/callback/google` (NextAuth callback)
6. Copy the Client ID and Client Secret to your `.env`

#### Running the Backend
```bash
npm run dev
```

The API will be available at `http://localhost:4000`

### 2. Frontend Setup

#### Install Dependencies
```bash
cd frontend
npm install
```

#### Environment Variables
Copy `.env.example` to `.env.local` and configure:

```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:4000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-very-secure-secret-key-change-this-in-production

# Google OAuth (same as backend)
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

#### Running the Frontend
```bash
npm run dev
```

The app will be available at `http://localhost:3000`

## API Endpoints

### Authentication Routes (`/api/auth`)

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword123",
  "passwordConfirm": "securepassword123",
  "userType": "contributor",  // "contributor" or "sponsor"
  "walletAddress": "0x..."    // Optional
}

Response:
{
  "message": "User registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "userType": "contributor",
    "walletAddress": "0x..."
  }
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securepassword123"
}

Response:
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "userType": "contributor",
    "walletAddress": "0x..."
  }
}
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer {token}

Response:
{
  "user": {
    "id": 1,
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "userType": "contributor",
    "walletAddress": "0x...",
    "avatarUrl": "https://...",
    "isVerified": true,
    "createdAt": 1234567890
  }
}
```

#### Update Profile
```http
PUT /api/auth/profile
Authorization: Bearer {token}
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "walletAddress": "0x...",
  "avatarUrl": "https://..."
}
```

#### Logout
```http
POST /api/auth/logout
Authorization: Bearer {token}

Response:
{
  "message": "Logged out successfully"
}
```

#### Google Sign-In (Internal Backend Endpoint)
```http
POST /api/auth/google-signin
Content-Type: application/json

{
  "email": "user@gmail.com",
  "googleId": "110123456789...",
  "firstName": "John",
  "lastName": "Doe",
  "avatarUrl": "https://..."
}
```

## Frontend Usage

### Using the Session Hook
```javascript
import { useSession, signIn, signOut } from "next-auth/react";

export default function MyComponent() {
  const { data: session, status } = useSession();

  if (status === "loading") return <p>Loading...</p>;
  if (!session) return <p>Not authenticated</p>;

  return (
    <div>
      <p>Welcome, {session.user.email}</p>
      <p>Type: {session.user.userType}</p>
      <button onClick={() => signOut()}>Sign Out</button>
    </div>
  );
}
```

### Protecting Routes
```javascript
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";

export default function ProtectedPage() {
  const { data: session } = useSession();
  const router = useRouter();

  if (!session) {
    router.push("/login");
    return null;
  }

  return (
    <div>
      <h1>Protected Content</h1>
    </div>
  );
}
```

### API Calls with Token
```javascript
import { useSession } from "next-auth/react";
import axios from "axios";

export default function MyComponent() {
  const { data: session } = useSession();

  const createTask = async (taskData) => {
    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/tasks`,
        taskData,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );
      return response.data;
    } catch (error) {
      console.error("Error creating task:", error);
    }
  };

  return <button onClick={() => createTask({...})}>Create Task</button>;
}
```

## Database Schema

### Users Table
```sql
CREATE TABLE users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    UNIQUE,
  wallet_address  TEXT,
  password_hash   TEXT,
  user_type       TEXT    NOT NULL DEFAULT 'contributor',  -- 'sponsor' or 'contributor'
  auth_provider   TEXT    DEFAULT 'email',                 -- 'email' or 'google'
  google_id       TEXT    UNIQUE,
  first_name      TEXT,
  last_name       TEXT,
  avatar_url      TEXT,
  is_verified     BOOLEAN DEFAULT 0,
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  last_login      INTEGER
);
```

## Security Considerations

1. **JWT Secret**: Change `JWT_SECRET` to a strong, randomly generated value in production
2. **HTTPS**: Always use HTTPS in production
3. **CORS**: Configure `FRONTEND_URL` and CORS origins appropriately
4. **Password Requirements**: Minimum 8 characters enforced
5. **Email Verification**: Consider implementing email verification for production
6. **Rate Limiting**: Add rate limiting to auth endpoints in production
7. **Refresh Tokens**: Consider implementing refresh token rotation

## User Types

### Contributor
- Can browse and submit to tasks
- Earns reputation and rewards
- Cannot create tasks

### Sponsor
- Can create and manage tasks
- Pays rewards to contributors
- Cannot submit to tasks

Users select their type during registration and can manage both a regular account and blockchain wallet independently.

## Troubleshooting

### Google OAuth not working
- Verify `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are correct
- Check that authorized redirect URIs include `http://localhost:3000/api/auth/callback/google`
- Ensure `NEXTAUTH_SECRET` is set on the frontend

### Token issues
- If tokens keep expiring, check `JWT_EXPIRY` configuration (default: 7 days)
- Session duration on frontend can be adjusted in NextAuth config

### Database errors
- Ensure SQLite file is writable
- Check `DB_PATH` configuration points to correct location
- Reset database with `rm proofrail.db` if schema errors occur

## Next Steps

1. ✅ Basic email/password authentication
2. ✅ Google OAuth integration
3. Future: Email verification flow
4. Future: Password reset functionality
5. Future: Two-factor authentication
6. Future: Social provider integrations (GitHub, Discord)
