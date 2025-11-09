# M8.AE4 JWT Authentication API - Usage Guide

## 📚 **Complete API Reference with curl Examples**

This guide provides comprehensive examples for all API endpoints with curl commands, expected responses, and usage scenarios.

---

## 🚀 **Getting Started**

### **Base URL**
```bash
http://localhost:3000
```

### **Authentication Header Format**
```bash
Authorization: Bearer <JWT_TOKEN>
```

---

## 🔐 **Authentication Endpoints** (`/auth`)

### **1. User Registration**
**Endpoint:** `POST /auth/register`  
**Description:** Create a new user account with email and password

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!",
    "name": "John Doe"
  }'
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "Usuario registrado exitosamente",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "createdAt": "2025-11-09T16:32:46.114Z",
      "isActive": true
    }
  },
  "timestamp": "2025-11-09T16:32:46.116Z"
}
```

**Error Responses:**
- **400** - Invalid email format or weak password
- **409** - Email already registered

---

### **2. User Login**
**Endpoint:** `POST /auth/login`  
**Description:** Authenticate user and receive JWT token

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!"
  }'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Inicio de sesión exitoso",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "1h",
    "expiresAt": "2025-11-09T17:33:38.000Z",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "lastLogin": null,
      "createdAt": "2025-11-09T16:32:46.114Z"
    }
  },
  "timestamp": "2025-11-09T16:33:38.572Z"
}
```

**Error Responses:**
- **401** - Invalid credentials
- **429** - Too many login attempts

---

### **3. Token Validation**
**Endpoint:** `GET /auth/validate`  
**Description:** Validate JWT token and get token information

```bash
curl -X GET http://localhost:3000/auth/validate \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Token válido",
  "data": {
    "valid": true,
    "user": {
      "id": 1,
      "email": "user@example.com"
    },
    "token": {
      "iat": 1762706018,
      "exp": 1762709618,
      "jti": "66197916-967d-47d2-b04e-6e739e2e476a"
    }
  }
}
```

---

### **4. User Logout**
**Endpoint:** `POST /auth/logout`  
**Description:** Logout current session and invalidate token

```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Sesión cerrada exitosamente",
  "data": {
    "loggedOut": true,
    "sessionId": "66197916-967d-47d2-b04e-6e739e2e476a"
  }
}
```

---

### **5. Logout All Devices**
**Endpoint:** `POST /auth/logout-all`  
**Description:** Logout from all active sessions across all devices

```bash
curl -X POST http://localhost:3000/auth/logout-all \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Todas las sesiones cerradas exitosamente",
  "data": {
    "sessionsLoggedOut": 3,
    "currentSession": "66197916-967d-47d2-b04e-6e739e2e476a"
  }
}
```

---

### **6. Refresh Token**
**Endpoint:** `POST /auth/refresh`  
**Description:** Generate new JWT token from refresh token

```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "refresh_token_here"
  }'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Token renovado exitosamente",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": "1h",
    "expiresAt": "2025-11-09T18:33:38.000Z"
  }
}
```

---

## 👤 **User Profile Endpoints** (`/user`)

*All user endpoints require authentication with `Authorization: Bearer <token>` header*

### **7. Get User Profile**
**Endpoint:** `GET /user/profile`  
**Description:** Get authenticated user's profile with session information

```bash
curl -X GET http://localhost:3000/user/profile \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Perfil obtenido exitosamente",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "createdAt": "2025-11-09T16:32:46.114Z",
      "updatedAt": "2025-11-09T16:33:38.566Z",
      "lastLogin": "2025-11-09T19:33:38.566Z",
      "isActive": true
    },
    "currentSession": {
      "jti": "66197916-967d-47d2-b04e-6e739e2e476a",
      "issuedAt": "2025-11-09T16:33:38.000Z",
      "expiresAt": "2025-11-09T17:33:38.000Z",
      "lastAction": "login"
    },
    "sessionInfo": {
      "activeSessions": 1,
      "recentLogins": 1
    }
  }
}
```

---

### **8. Get Session History**
**Endpoint:** `GET /user/sessions`  
**Description:** Get paginated session history for the user

```bash
# Get recent sessions
curl -X GET "http://localhost:3000/user/sessions" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# Get sessions with pagination
curl -X GET "http://localhost:3000/user/sessions?page=1&limit=10" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Historial de sesiones obtenido exitosamente",
  "data": {
    "sessions": [
      {
        "sessionId": "66197916-967d-47d2-b04e-6e739e2e476a",
        "action": "login",
        "timestamp": "2025-11-09T16:33:38.566Z",
        "ipAddress": "127.0.0.1",
        "userAgent": "curl/7.68.0",
        "isActive": true
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

### **9. Get Active Sessions**
**Endpoint:** `GET /user/active-sessions`  
**Description:** Get all currently active (non-expired) sessions

```bash
curl -X GET http://localhost:3000/user/active-sessions \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Sesiones activas obtenidas exitosamente",
  "data": {
    "activeSessions": [
      {
        "sessionId": "66197916-967d-47d2-b04e-6e739e2e476a",
        "loginTime": "2025-11-09T16:33:38.566Z",
        "expiresAt": "2025-11-09T17:33:38.000Z",
        "ipAddress": "127.0.0.1",
        "userAgent": "curl/7.68.0",
        "isCurrent": true
      }
    ],
    "count": 1
  }
}
```

---

### **10. Get User Statistics**
**Endpoint:** `GET /user/stats`  
**Description:** Get user activity statistics and metrics

```bash
curl -X GET http://localhost:3000/user/stats \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Estadísticas de usuario obtenidas exitosamente",
  "data": {
    "user": {
      "totalLogins": 5,
      "lastLogin": "2025-11-09T16:33:38.566Z",
      "accountAge": "2 days",
      "totalSessions": 8
    },
    "activity": {
      "loginsLast7Days": 3,
      "loginsLast30Days": 5,
      "averageSessionDuration": "45 minutes"
    }
  }
}
```

---

### **11. Update Profile** 
**Endpoint:** `PUT /user/profile`  
**Description:** Update user profile information

```bash
curl -X PUT http://localhost:3000/user/profile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -d '{
    "name": "Jane Doe Updated",
    "email": "jane.updated@example.com"
  }'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Perfil actualizado exitosamente",
  "data": {
    "user": {
      "id": 1,
      "name": "Jane Doe Updated",
      "email": "jane.updated@example.com",
      "updatedAt": "2025-11-09T17:45:12.123Z"
    }
  }
}
```

---

### **12. Deactivate Account**
**Endpoint:** `DELETE /user/account`  
**Description:** Soft delete user account (can be recovered)

```bash
curl -X DELETE http://localhost:3000/user/account \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Cuenta desactivada exitosamente",
  "data": {
    "accountDeactivated": true,
    "recoveryPossible": true,
    "deactivatedAt": "2025-11-09T17:50:00.000Z"
  }
}
```

---

## 🏠 **System Endpoints**

### **13. API Welcome/Root**
**Endpoint:** `GET /`  
**Description:** Get API information and available endpoints

```bash
curl -X GET http://localhost:3000/
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "🚀 M8.AE4 JWT Authentication API",
  "description": "Sistema de autenticación con JSON Web Tokens",
  "version": "1.0.0",
  "endpoints": {
    "auth": "/auth (POST /register, POST /login)",
    "user": "/user (GET /profile - requiere autenticación)",
    "health": "/health",
    "api": "/api (documentación)",
    "documentation": "/api"
  },
  "server": {
    "timestamp": "2025-11-09T16:37:06.306Z",
    "environment": "development",
    "nodeVersion": "v22.18.0"
  }
}
```

---

### **14. Health Check**
**Endpoint:** `GET /health`  
**Description:** Check API and database health status

```bash
curl -X GET http://localhost:3000/health
```

**Expected Response (200):**
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2025-11-09T16:45:12.345Z",
  "api": {
    "status": "operational",
    "version": "1.0.0",
    "uptime": "00:15:32"
  },
  "database": {
    "status": "connected",
    "responseTime": "2ms",
    "connections": {
      "active": 1,
      "idle": 9,
      "total": 10
    }
  },
  "system": {
    "nodeVersion": "v22.18.0",
    "environment": "development",
    "pid": 12345
  }
}
```

---

### **15. API Documentation**
**Endpoint:** `GET /api`  
**Description:** Get comprehensive API documentation

```bash
curl -X GET http://localhost:3000/api
```

**Expected Response (200):** *Complete API schema and endpoint documentation*

---

## 🛡️ **Security Features**

### **Rate Limiting**
- **Authentication endpoints**: 100 requests per 15 minutes
- **General endpoints**: Higher limits for regular API usage
- **Headers returned**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

### **Security Headers**
All responses include security headers:
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `X-XSS-Protection: 1; mode=block`
- `Strict-Transport-Security` (HTTPS environments)

### **JWT Token Security**
- **Algorithm**: HS256 (HMAC SHA-256)
- **Expiration**: 1 hour (configurable)
- **Refresh tokens**: 7 days (configurable)
- **Unique JTI**: Each token has unique identifier
- **Session tracking**: All tokens logged and trackable

---

## 📝 **Common Usage Patterns**

### **Complete Authentication Flow**
```bash
# 1. Register new user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"SecurePass123!"}'

# 2. Login and get token
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"SecurePass123!"}' | \
  jq -r '.data.token')

# 3. Use token to access protected endpoint
curl -X GET http://localhost:3000/user/profile \
  -H "Authorization: Bearer $TOKEN"

# 4. Logout when done
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer $TOKEN"
```

### **Error Handling**
All endpoints return consistent error format:
```json
{
  "success": false,
  "error": "Error type",
  "message": "Human-readable error message",
  "timestamp": "2025-11-09T17:00:00.000Z",
  "path": "/auth/login"
}
```

**Total API Endpoints**: 15 endpoints across authentication, user management, and system monitoring 🚀