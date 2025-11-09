# M8.AE4 JWT Authentication - Dependency Tree Analysis

## 📊 **File Structure & Purpose Overview**

### **Root Level**
```
server.js                    → Main application entry point, orchestrates entire system
package.json                 → Project metadata and npm dependencies
.env                        → Environment variables configuration
README.md                   → Project documentation
```

### **Configuration Layer** (`/config/`)
```
constants/index.js          → Centralized constants (JWT config, security settings, messages)
database.js                 → PostgreSQL connection pool and table schema management
serverConfig.js             → Express server configuration and lifecycle management
```

### **Utilities Layer** (`/utils/`)
```
logger.js                   → ANSI color-coded logging system (info, error, success, debug, auth)
```

### **Data Layer** (`/repositories/`)
```
UserRepository.js           → User CRUD operations and authentication queries
SessionRepository.js        → JWT session tracking and management
```

### **Business Logic Layer** (`/services/`)
```
AuthService.js              → Password hashing (bcrypt) and JWT token operations
```

### **Presentation Layer** (`/controllers/`)
```
authController.js           → Authentication endpoints (register, login, logout, token)
userController.js           → User profile and session management endpoints
middlewareController.js     → HTTP middleware (CORS, security headers, rate limiting)
rootController.js           → Root endpoints (health, documentation, welcome)
```

### **Middleware Layer** (`/middleware/`)
```
authenticateJWT.js          → JWT authentication and authorization middleware
```

### **Routing Layer** (`/routes/`)
```
authRoutes.js              → Authentication route definitions with middleware
userRoutes.js              → User profile route definitions with middleware
```

---

## 🔗 **Dependency Flow Analysis**

### **Dependency Hierarchy** (Top → Bottom)

```
server.js
├── config/serverConfig.js
│   ├── utils/logger.js
│   └── config/constants/index.js
├── routes/authRoutes.js
│   ├── controllers/authController.js
│   │   ├── services/AuthService.js
│   │   │   ├── config/constants/index.js
│   │   │   └── utils/logger.js
│   │   ├── repositories/UserRepository.js
│   │   │   ├── config/database.js
│   │   │   │   ├── config/constants/index.js
│   │   │   │   └── utils/logger.js
│   │   │   ├── config/constants/index.js
│   │   │   └── utils/logger.js
│   │   └── repositories/SessionRepository.js
│   │       ├── config/database.js
│   │       ├── config/constants/index.js
│   │       └── utils/logger.js
│   └── middleware/authenticateJWT.js
│       ├── services/AuthService.js
│       ├── repositories/UserRepository.js
│       ├── repositories/SessionRepository.js
│       ├── config/constants/index.js
│       └── utils/logger.js
├── routes/userRoutes.js
│   └── controllers/userController.js
│       ├── repositories/UserRepository.js
│       ├── repositories/SessionRepository.js
│       ├── config/constants/index.js
│       └── utils/logger.js
└── controllers/middlewareController.js
    ├── config/constants/index.js
    └── utils/logger.js
```

---

## 📦 **External Dependencies** (package.json)

### **Production Dependencies**
```javascript
{
  "bcryptjs": "^3.0.3",        → Password hashing (salt factor 12)
  "dotenv": "^17.2.3",         → Environment variables loading
  "express": "^5.1.0",         → Web server framework
  "jsonwebtoken": "^9.0.2",    → JWT token generation/verification
  "pg": "^8.16.3"              → PostgreSQL database client
}
```

### **Dependency Usage Map**
```
bcryptjs       → services/AuthService.js (hashPassword, verifyPassword)
dotenv         → server.js (environment loading)
express        → server.js, routes/*, controllers/*, middleware/*
jsonwebtoken   → services/AuthService.js (generateToken, verifyToken)
pg             → config/database.js (PostgreSQL connection pool)
```

---

## 🔄 **Cross-Module Dependencies**

### **High Coupling Components**
- `config/constants/index.js` → Used by ALL modules (central configuration)
- `utils/logger.js` → Used by ALL modules (centralized logging)
- `config/database.js` → Used by all repository classes

### **Medium Coupling Components**
- `services/AuthService.js` → Used by auth middleware and controllers
- `repositories/UserRepository.js` → Used by auth/user controllers and middleware
- `repositories/SessionRepository.js` → Used by auth/user controllers and middleware

### **Low Coupling Components**
- `controllers/*` → Only used by their respective routes
- `routes/*` → Only imported by server.js
- `config/serverConfig.js` → Only used by server.js

---

## 🏗️ **Architecture Patterns**

### **Single Responsibility Principle (SRP)**
Each file has one clear responsibility:
- **Services** → Business logic (password hashing, JWT operations)
- **Repositories** → Data access layer (database operations)
- **Controllers** → Request/response handling (HTTP logic)
- **Middleware** → Cross-cutting concerns (authentication, logging)
- **Routes** → URL mapping and middleware composition

### **Dependency Inversion**
- High-level modules (controllers) depend on abstractions (services/repositories)
- Low-level modules (database) are abstracted behind repository interfaces
- Configuration is centralized and injected via constants

### **Layered Architecture**
```
Routes → Controllers → Services → Repositories → Database
                   ↓
               Middleware
```

---

## 🔍 **Circular Dependency Analysis**

### **No Circular Dependencies Detected** ✅
All dependencies flow in one direction (top-down), ensuring:
- Clean module imports
- Predictable initialization order
- Easy testing and mocking
- Maintainable code structure

### **Dependency Safety Measures**
- Constants are leaf nodes (no imports except built-ins)
- Logger is leaf node (no business logic imports)
- Database config only depends on constants and logger
- Repositories only depend on database config, constants, and logger
- Services only depend on constants and logger (no repository imports)
- Controllers orchestrate services and repositories without tight coupling