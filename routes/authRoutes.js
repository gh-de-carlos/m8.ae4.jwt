/**
 * Authentication Routes - M8.AE4 JWT Authentication
 * 
 * Defines all authentication-related endpoints:
 * - POST /register - User registration
 * - POST /login - User login
 * - POST /logout - User logout
 * - POST /logout-all - Logout from all devices
 * - POST /refresh - Token refresh
 * - GET /validate - Token validation
 */

import express from 'express';
import authController from '../controllers/authController.js';
import { authenticateJWT, authRateLimit } from '../middleware/authenticateJWT.js';
import { requestValidation } from '../controllers/middlewareController.js';

const router = express.Router();

// ============================================================================
// AUTHENTICATION ROUTES (PUBLIC)
// ============================================================================

/**
 * User Registration
 * POST /auth/register
 * 
 * Register a new user with email and password.
 * Applies rate limiting and request validation.
 */
router.post('/register', 
  authRateLimit(),           // Rate limiting for registration attempts
  requestValidation,         // Validate request format and size
  authController.register    // Registration controller
);

/**
 * User Login
 * POST /auth/login
 * 
 * Authenticate user and return JWT token.
 * Applies rate limiting and request validation.
 */
router.post('/login', 
  authRateLimit(),           // Rate limiting for login attempts
  requestValidation,         // Validate request format and size
  authController.login       // Login controller
);

// ============================================================================
// AUTHENTICATION ROUTES (PROTECTED)
// ============================================================================

/**
 * User Logout
 * POST /auth/logout
 * 
 * Logout current session and invalidate token.
 * Requires valid JWT authentication.
 */
router.post('/logout', 
  authenticateJWT,           // Require valid JWT token
  authController.logout      // Logout controller
);

/**
 * Logout from All Devices
 * POST /auth/logout-all
 * 
 * Logout from all active sessions across all devices.
 * Requires valid JWT authentication.
 */
router.post('/logout-all', 
  authenticateJWT,           // Require valid JWT token
  authController.logoutAll   // Logout all controller
);

/**
 * Token Refresh
 * POST /auth/refresh
 * 
 * Refresh JWT token if it's close to expiration.
 * Requires valid JWT authentication.
 */
router.post('/refresh', 
  authenticateJWT,           // Require valid JWT token
  authController.refreshToken // Token refresh controller
);

/**
 * Token Validation
 * GET /auth/validate
 * 
 * Validate current JWT token and return token information.
 * Requires valid JWT authentication.
 */
router.get('/validate', 
  authenticateJWT,           // Require valid JWT token
  authController.validateToken // Token validation controller
);

// ============================================================================
// ROUTE DOCUMENTATION
// ============================================================================

/**
 * Authentication endpoints summary:
 * 
 * PUBLIC ENDPOINTS:
 * - POST /auth/register - Register new user
 * - POST /auth/login - Login and get JWT token
 * 
 * PROTECTED ENDPOINTS (require Authorization header):
 * - POST /auth/logout - Logout current session
 * - POST /auth/logout-all - Logout all sessions
 * - POST /auth/refresh - Refresh JWT token
 * - GET /auth/validate - Validate current token
 * 
 * RATE LIMITING:
 * - Registration and login: 5 attempts per 15 minutes per IP
 * - Other endpoints: Follow general rate limiting
 * 
 * AUTHENTICATION HEADER FORMAT:
 * Authorization: Bearer <jwt_token>
 * 
 * ERROR RESPONSES:
 * - 400: Bad Request (missing/invalid data)
 * - 401: Unauthorized (invalid/expired token)
 * - 403: Forbidden (account locked/disabled)
 * - 409: Conflict (email already exists)
 * - 429: Too Many Requests (rate limit exceeded)
 * - 500: Internal Server Error
 */

export default router;