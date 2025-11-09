# M8.AE4 JWT Authentication - Exported Functions Reference

## 📋 **Overview**
This document provides a concise overview of every exported function in the services, repositories, middleware, and controllers directories. Each function is described in one line with its primary purpose.

---

## 🔧 **Services** (`/services/`)

### **AuthService.js**
```javascript
// Password Management
hashPassword(plainPassword)                → Hashes password using bcrypt with salt rounds 12
verifyPassword(plainPassword, hashedPassword) → Verifies plaintext password against bcrypt hash
validatePasswordStrength(password)         → Validates password meets security requirements (length, complexity)

// JWT Token Operations  
generateToken(user, sessionId)            → Creates JWT token with user payload and optional session ID
verifyToken(token)                        → Validates JWT token signature and expiration, returns decoded payload
decodeToken(token)                        → Decodes JWT token without verification (for inspection only)
extractTokenFromHeader(authHeader)        → Extracts Bearer token from Authorization header string
shouldRefreshToken(decodedToken, threshold) → Determines if token is close to expiration and needs refresh
generateRefreshToken(user)                → Creates refresh token with longer expiration (7 days default)

// Utility Functions
generateSecureRandom(length)              → Generates cryptographically secure random string
hashString(input)                         → Creates SHA-256 hash of input string
getTokenExpiration(expiresIn)             → Calculates token expiration timestamp from duration string
```

---

## 🗄️ **Repositories** (`/repositories/`)

### **UserRepository.js**
```javascript
// User CRUD Operations
createUser(userData)                      → Creates new user with email, password hash, and optional name
findById(userId)                          → Retrieves user by ID, returns user object or null
findByEmail(email)                        → Finds user by email address for general queries
findByEmailForAuth(email)                 → Finds user by email including password hash for authentication
getUserProfile(userId)                    → Gets complete user profile with metadata (last login, creation date)

// Authentication & Security
updateLastLogin(userId, loginTimestamp)   → Updates user's last login timestamp
incrementFailedLoginAttempts(userId)      → Increments failed login counter and sets lockout if needed
resetFailedLoginAttempts(userId)          → Clears failed login attempts counter after successful login
updatePassword(userId, newPasswordHash)   → Updates user's password hash
updateAccountStatus(userId, isActive)     → Activates or deactivates user account

// User Management
softDeleteUser(userId)                    → Marks user as deleted without removing from database
hardDeleteUser(userId)                    → Permanently removes user and all related data
emailExists(email)                        → Checks if email is already registered, returns boolean
getUserStats()                            → Returns aggregate user statistics (total, active, recent registrations)
cleanupExpiredLocks()                     → Removes expired account lockouts from failed login attempts
```

### **SessionRepository.js**
```javascript
// Session Management
createSession(sessionData)                → Creates new session record with JWT ID and metadata
logLogin(userId, tokenInfo, requestInfo)  → Records successful login with token details and request context
logLogout(userId, jti, requestInfo)       → Records logout event for specific JWT token
logTokenRefresh(userId, oldJti, newTokenInfo) → Logs token refresh operation with old and new token details
findByJwtId(jti)                          → Finds session by JWT ID (jti claim)

// Session Queries
getUserSessions(userId, options)          → Gets paginated user sessions with optional filtering
getActiveSessions(userId)                 → Returns currently active (non-expired) sessions for user
isTokenValid(jti)                         → Checks if JWT token ID is valid and not logged out
getUserLoginFrequency(userId, days)       → Analyzes user login patterns over specified days

// Session Cleanup
logoutAllUserSessions(userId, requestInfo) → Invalidates all active sessions for user (logout all devices)
deleteExpiredSessions(daysOld)            → Removes sessions older than specified days
deleteOldSessionLogs(daysToKeep)          → Cleans up old session logs beyond retention period
deleteUserSessions(userId)                → Removes all sessions for specific user
getSessionStats(fromDate, toDate)         → Returns session analytics and statistics for date range
```

---

## 🔒 **Middleware** (`/middleware/`)

### **authenticateJWT.js**
```javascript
// Core Authentication
authenticateJWT(req, res, next)           → Main JWT authentication middleware, validates token and sets req.user
optionalJWT(req, res, next)              → Optional authentication, continues if no token provided
requireRole(roles)                        → Authorization middleware factory, requires specific user roles
requireOwnership(getUserIdFromParams)     → Ensures user can only access their own resources
checkTokenRefresh(thresholdMinutes)       → Adds token refresh suggestion to response if near expiration

// Utility Functions  
getRequestInfo(req)                       → Extracts client IP, user agent, and request metadata
authRateLimit()                           → Creates rate limiter for authentication endpoints (100 req/15min)
```

---

## 🎮 **Controllers** (`/controllers/`)

### **authController.js**
```javascript
// Authentication Endpoints
register(req, res)                        → Handles user registration with email/password validation
login(req, res)                           → Processes login, validates credentials, returns JWT token
logout(req, res)                          → Logs out current session, invalidates JWT token
logoutAll(req, res)                       → Logs out all user sessions across devices
refreshToken(req, res)                    → Generates new JWT token from valid refresh token
validateToken(req, res)                   → Validates JWT token and returns token information
```

### **userController.js**
```javascript
// User Profile Management
getProfile(req, res)                      → Returns authenticated user's profile with session info
getSessions(req, res)                     → Lists user's session history with pagination
getActiveSessions(req, res)               → Shows currently active sessions for user
getUserStats(req, res)                    → Returns user activity statistics and metrics
updateProfile(req, res)                   → Updates user profile information (name, email, etc.)
deactivateAccount(req, res)               → Soft deletes user account, preserves data for recovery
```

### **middlewareController.js**
```javascript
// HTTP Middleware
securityHeaders(req, res, next)           → Adds security headers (X-Frame-Options, CSP, etc.)
corsMiddleware(req, res, next)            → Handles Cross-Origin Resource Sharing configuration
requestLogger(req, res, next)             → Logs HTTP requests with timing and response status
requestValidation(req, res, next)         → Validates request format and required headers
responseTime(req, res, next)              → Adds X-Response-Time header to responses

// Error Handling
notFoundHandler(req, res)                 → Handles 404 errors with helpful endpoint suggestions
errorHandler(err, req, res, next)         → Global error handler with detailed error responses
generalRateLimit()                        → Creates general rate limiter for API endpoints
```

### **rootController.js**
```javascript
// System Endpoints
welcome(req, res)                         → Root endpoint, returns API information and available routes
healthCheck(req, res)                     → Health check endpoint with system status and metrics
getApiDocumentation(req, res)             → Comprehensive API documentation with examples and schemas
```

---

## 📊 **Function Statistics**

### **By Category**
- **Authentication**: 6 functions (register, login, logout, token operations)
- **User Management**: 13 functions (CRUD, profile, sessions, stats)  
- **JWT Operations**: 9 functions (generate, verify, decode, refresh)
- **Security**: 8 functions (password hashing, rate limiting, validation)
- **Database Operations**: 20 functions (user/session CRUD, cleanup)
- **HTTP Middleware**: 8 functions (CORS, security, logging, error handling)
- **System**: 3 functions (health, documentation, welcome)

### **By Layer**
- **Controllers**: 19 functions (HTTP request/response handling)
- **Services**: 11 functions (Business logic and utilities)  
- **Repositories**: 20 functions (Data access and queries)
- **Middleware**: 7 functions (Authentication and HTTP middleware)

**Total**: 57 exported functions across 4 directories, each following Single Responsibility Principle