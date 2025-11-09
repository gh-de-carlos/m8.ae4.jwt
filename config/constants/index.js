/**
 * Application Constants - M8.AE4 JWT Authentication
 * 
 * Centralized configuration constants for HTTP status codes,
 * JWT settings, validation rules, and application messages.
 */

// ============================================================================
// HTTP STATUS CODES
// ============================================================================

export const HTTP_STATUS = {
  // Success responses
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  
  // Client error responses  
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  
  // Server error responses
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
};

// ============================================================================
// JWT CONFIGURATION
// ============================================================================

export const JWT_CONFIG = {
  ALGORITHM: 'HS256',
  ISSUER: 'm8.ae4.jwt',
  AUDIENCE: 'm8.ae4.jwt.users',
  DEFAULT_EXPIRES_IN: '1h',
  CLOCK_TOLERANCE: 30, // seconds
  
  // JWT Claims
  CLAIMS: {
    USER_ID: 'sub',    // Subject (user ID)
    EMAIL: 'email',    // User email
    JTI: 'jti',        // JWT ID (for session tracking)
    ISSUED_AT: 'iat',  // Issued at
    EXPIRES_AT: 'exp', // Expiration time
    NOT_BEFORE: 'nbf', // Not valid before
    ISSUER: 'iss',     // Issuer
    AUDIENCE: 'aud'    // Audience
  }
};

// ============================================================================
// VALIDATION RULES
// ============================================================================

export const VALIDATION = {
  // Password requirements
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 128,
    REQUIRE_UPPERCASE: true,
    REQUIRE_LOWERCASE: true,
    REQUIRE_NUMBERS: true,
    REQUIRE_SPECIAL_CHARS: false
  },
  
  // Email validation
  EMAIL: {
    MAX_LENGTH: 255,
    REGEX: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
  },
  
  // Name validation
  NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 100,
    REGEX: /^[a-zA-ZÀ-ÿ\s'-]+$/
  }
};

// ============================================================================
// SECURITY CONFIGURATION
// ============================================================================

export const SECURITY = {
  // Bcrypt configuration
  BCRYPT: {
    SALT_ROUNDS: 12,
    MAX_PASSWORD_LENGTH: 72 // bcrypt limitation
  },
  
  // Rate limiting
  RATE_LIMIT: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100,
    LOGIN_ATTEMPTS: {
      WINDOW_MS: 15 * 60 * 1000, // 15 minutes
      MAX_ATTEMPTS: 5
    }
  },
  
  // Security headers
  HEADERS: {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
  }
};

// ============================================================================
// APPLICATION MESSAGES
// ============================================================================

export const MESSAGES = {
  // Success messages
  SUCCESS: {
    USER_REGISTERED: 'Usuario registrado exitosamente',
    LOGIN_SUCCESSFUL: 'Inicio de sesión exitoso',
    LOGOUT_SUCCESSFUL: 'Cierre de sesión exitoso',
    PROFILE_RETRIEVED: 'Perfil obtenido exitosamente'
  },
  
  // Error messages
  ERROR: {
    // Authentication errors
    INVALID_CREDENTIALS: 'Credenciales inválidas',
    USER_NOT_FOUND: 'Usuario no encontrado',
    EMAIL_ALREADY_EXISTS: 'El email ya está registrado',
    ACCOUNT_LOCKED: 'Cuenta bloqueada por múltiples intentos fallidos',
    
    // Authorization errors
    TOKEN_MISSING: 'Token de autenticación requerido',
    TOKEN_INVALID: 'Token de autenticación inválido',
    TOKEN_EXPIRED: 'Token de autenticación expirado',
    ACCESS_DENIED: 'Acceso denegado',
    
    // Validation errors
    INVALID_EMAIL: 'Formato de email inválido',
    PASSWORD_TOO_WEAK: 'La contraseña no cumple con los requisitos de seguridad',
    PASSWORD_TOO_SHORT: 'La contraseña debe tener al menos 8 caracteres',
    PASSWORD_TOO_LONG: 'La contraseña no puede tener más de 128 caracteres',
    REQUIRED_FIELDS: 'Todos los campos son requeridos',
    
    // Server errors
    DATABASE_ERROR: 'Error de base de datos',
    INTERNAL_ERROR: 'Error interno del servidor',
    SERVICE_UNAVAILABLE: 'Servicio no disponible temporalmente'
  },
  
  // API Documentation
  API: {
    WELCOME: {
      message: '🚀 M8.AE4 JWT Authentication API',
      description: 'Sistema de autenticación con JSON Web Tokens',
      version: '1.0.0',
      endpoints: {
        auth: '/auth (POST /register, POST /login)',
        user: '/user (GET /profile - requiere autenticación)',
        health: '/health',
        api: '/api (documentación)'
      }
    },
    
    HEALTH: {
      status: 'OK',
      timestamp: null, // Will be set at runtime
      uptime: null,    // Will be set at runtime
      service: 'M8.AE4 JWT Auth Service'
    }
  }
};

// ============================================================================
// DATABASE CONFIGURATION
// ============================================================================

export const DATABASE = {
  // Connection pool settings
  POOL: {
    MIN: 2,
    MAX: 20,
    IDLE_TIMEOUT: 30000,
    CONNECTION_TIMEOUT: 10000
  },
  
  // Table names
  TABLES: {
    USUARIOS: 'usuarios',
    USER_SESSIONS: 'user_sessions'
  },
  
  // Query timeouts
  TIMEOUTS: {
    QUERY: 5000,
    TRANSACTION: 10000
  }
};

// ============================================================================
// ENVIRONMENT VARIABLES
// ============================================================================

export const ENV_VARS = {
  // Required environment variables
  REQUIRED: [
    'DB_HOST',
    'DB_USER', 
    'DB_PASSWORD',
    'DB_NAME',
    'JWT_SECRET'
  ],
  
  // Optional with defaults
  OPTIONAL: {
    PORT: 3000,
    DB_PORT: 5432,
    JWT_EXPIRES_IN: '1h',
    NODE_ENV: 'development'
  }
};

export default {
  HTTP_STATUS,
  JWT_CONFIG,
  VALIDATION,
  SECURITY,
  MESSAGES,
  DATABASE,
  ENV_VARS
};