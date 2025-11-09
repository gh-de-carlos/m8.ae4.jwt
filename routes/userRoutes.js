/**
 * User Routes - M8.AE4 JWT Authentication
 * 
 * Defines all protected user-related endpoints:
 * - GET /profile - Get user profile
 * - GET /sessions - Get session history
 * - GET /active-sessions - Get active sessions
 * - GET /stats - Get user statistics
 * - PUT /profile - Update profile (future)
 * - DELETE /account - Deactivate account
 */

import express from 'express';
import userController from '../controllers/userController.js';
import { 
  authenticateJWT, 
  requireOwnership, 
  checkTokenRefresh 
} from '../middleware/authenticateJWT.js';
import { requestValidation } from '../controllers/middlewareController.js';

const router = express.Router();

// ============================================================================
// ALL USER ROUTES REQUIRE AUTHENTICATION
// ============================================================================

// Apply JWT authentication to all user routes
router.use(authenticateJWT);

// Apply token refresh check to suggest refresh when needed
router.use(checkTokenRefresh(15)); // Suggest refresh when <15 minutes left

// ============================================================================
// USER PROFILE ROUTES
// ============================================================================

/**
 * Get User Profile
 * GET /user/profile
 * 
 * Get authenticated user's profile information including:
 * - Basic user data (id, email, dates)
 * - Current session information
 * - Session statistics
 */
router.get('/profile', 
  userController.getProfile
);

/**
 * Update User Profile
 * PUT /user/profile
 * 
 * Update user profile information.
 * Currently reserved for future extensions.
 * Requires request validation for future JSON payloads.
 */
router.put('/profile', 
  requestValidation,         // Validate request format
  userController.updateProfile
);

// ============================================================================
// SESSION MANAGEMENT ROUTES
// ============================================================================

/**
 * Get Session History
 * GET /user/sessions
 * 
 * Get user's session history with optional filtering:
 * Query parameters:
 * - limit: number of records (max 100)
 * - offset: pagination offset
 * - action: filter by action type (login, logout, token_refresh)
 * - days: number of days to look back (max 365)
 */
router.get('/sessions', 
  userController.getSessions
);

/**
 * Get Active Sessions
 * GET /user/active-sessions
 * 
 * Get all currently active sessions for the user.
 * Shows sessions across all devices with:
 * - Session tokens (JTI)
 * - Creation and expiration times
 * - IP addresses and user agents
 * - Current session indicator
 */
router.get('/active-sessions', 
  userController.getActiveSessions
);

// ============================================================================
// USER STATISTICS ROUTES
// ============================================================================

/**
 * Get User Statistics
 * GET /user/stats
 * 
 * Get comprehensive user account statistics:
 * - Account information and age
 * - Session activity metrics
 * - Login frequency patterns
 * - Current session details
 */
router.get('/stats', 
  userController.getUserStats
);

// ============================================================================
// ACCOUNT MANAGEMENT ROUTES
// ============================================================================

/**
 * Deactivate User Account
 * DELETE /user/account
 * 
 * Soft delete (deactivate) user account.
 * This will:
 * - Set account as inactive
 * - Logout from all active sessions
 * - Preserve data for potential reactivation
 * 
 * Note: This is a destructive action that cannot be undone via API.
 */
router.delete('/account', 
  userController.deactivateAccount
);

// ============================================================================
// FUTURE EXTENSION ROUTES
// ============================================================================

/**
 * The following routes are placeholders for future extensions:
 * 
 * PROFILE EXTENSIONS:
 * - PATCH /profile/email - Change email address
 * - PATCH /profile/password - Change password
 * - GET /profile/preferences - User preferences
 * - PUT /profile/preferences - Update preferences
 * 
 * SECURITY EXTENSIONS:
 * - GET /security/devices - Registered devices
 * - DELETE /security/devices/:deviceId - Remove device
 * - GET /security/login-alerts - Security alerts
 * - POST /security/two-factor - Enable 2FA
 * 
 * DATA MANAGEMENT:
 * - GET /data/export - Export user data
 * - DELETE /data/sessions/:sessionId - Delete specific session
 * - GET /data/activity - Detailed activity log
 * 
 * PRIVACY & COMPLIANCE:
 * - GET /privacy/data - GDPR data request
 * - DELETE /privacy/data - GDPR deletion request
 * - GET /privacy/consents - Consent management
 */

// ============================================================================
// MIDDLEWARE EXAMPLES FOR FUTURE EXTENSIONS
// ============================================================================

/**
 * Example of ownership verification middleware usage:
 * 
 * router.get('/sessions/:sessionId', 
 *   requireOwnership((req) => req.session.userId), // Check session ownership
 *   userController.getSpecificSession
 * );
 * 
 * router.delete('/sessions/:sessionId', 
 *   requireOwnership((req) => req.session.userId), // Check session ownership
 *   userController.deleteSpecificSession
 * );
 */

// ============================================================================
// ROUTE DOCUMENTATION
// ============================================================================

/**
 * User endpoints summary:
 * 
 * ALL ENDPOINTS REQUIRE AUTHENTICATION:
 * Authorization: Bearer <jwt_token>
 * 
 * PROFILE ENDPOINTS:
 * - GET /user/profile - Get user profile and session info
 * - PUT /user/profile - Update profile (reserved for future)
 * 
 * SESSION ENDPOINTS:
 * - GET /user/sessions - Get session history with filtering
 * - GET /user/active-sessions - Get currently active sessions
 * 
 * STATISTICS ENDPOINTS:
 * - GET /user/stats - Get comprehensive account statistics
 * 
 * ACCOUNT MANAGEMENT:
 * - DELETE /user/account - Deactivate account (soft delete)
 * 
 * QUERY PARAMETERS (where applicable):
 * - limit: number (max 100) - Number of records to return
 * - offset: number - Pagination offset
 * - action: string - Filter by action type
 * - days: number (max 365) - Days to look back
 * 
 * RESPONSE HEADERS:
 * - X-Token-Refresh-Suggested: true (when token needs refresh)
 * - X-Token-Expires-At: ISO timestamp of token expiration
 * 
 * ERROR RESPONSES:
 * - 401: Unauthorized (invalid/expired token)
 * - 403: Forbidden (insufficient permissions)
 * - 404: Not Found (user/resource not found)
 * - 500: Internal Server Error
 * 
 * SECURITY FEATURES:
 * - All endpoints require valid JWT token
 * - Token refresh suggestions via headers
 * - Rate limiting applied globally
 * - Request validation for payload endpoints
 * - Comprehensive audit logging
 */

export default router;