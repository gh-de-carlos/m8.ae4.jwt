/**
 * Authentication Controller - M8.AE4 JWT Authentication
 * 
 * Handles user registration and login endpoints.
 * Orchestrates authentication flow with services and repositories.
 */

import authService from '../services/AuthService.js';
import userRepository from '../repositories/UserRepository.js';
import sessionRepository from '../repositories/SessionRepository.js';
import { HTTP_STATUS, MESSAGES, VALIDATION } from '../config/constants/index.js';
import { error, success, auth, warn, info } from '../utils/logger.js';
import { getRequestInfo } from '../middleware/authenticateJWT.js';

// ============================================================================
// USER REGISTRATION
// ============================================================================

/**
 * Register a new user
 * POST /auth/register
 */
export const register = async (req, res) => {
  try {
    const startTime = Date.now();
    const { email, password } = req.body;
    const requestInfo = getRequestInfo(req);

    // Validate required fields
    if (!email || !password) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: MESSAGES.ERROR.REQUIRED_FIELDS,
        details: 'Email and password are required',
        timestamp: new Date().toISOString()
      });
    }

    // Validate email format
    if (!VALIDATION.EMAIL.REGEX.test(email)) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: MESSAGES.ERROR.INVALID_EMAIL,
        timestamp: new Date().toISOString()
      });
    }

    // Validate password strength
    const passwordValidation = authService.validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: MESSAGES.ERROR.PASSWORD_TOO_WEAK,
        details: passwordValidation.errors,
        timestamp: new Date().toISOString()
      });
    }

    // Check if email already exists
    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      auth('registration_failed', email, false, {
        reason: 'email_already_exists',
        ...requestInfo
      });

      return res.status(HTTP_STATUS.CONFLICT).json({
        success: false,
        error: MESSAGES.ERROR.EMAIL_ALREADY_EXISTS,
        timestamp: new Date().toISOString()
      });
    }

    // Hash password
    const passwordHash = await authService.hashPassword(password);

    // Create user in database
    const newUser = await userRepository.createUser({
      email: email.toLowerCase().trim(),
      password_hash: passwordHash
    });

    // Log successful registration
    const executionTime = Date.now() - startTime;
    
    auth('registration_success', newUser.email, true, {
      userId: newUser.id,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    // Return success response (without sensitive data)
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: MESSAGES.SUCCESS.USER_REGISTERED,
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          createdAt: newUser.created_at,
          isActive: newUser.is_active
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    // Handle duplicate email error from database
    if (err.code === 'DUPLICATE_EMAIL') {
      auth('registration_failed', req.body?.email, false, {
        reason: 'email_already_exists',
        ...getRequestInfo(req)
      });

      return res.status(HTTP_STATUS.CONFLICT).json({
        success: false,
        error: MESSAGES.ERROR.EMAIL_ALREADY_EXISTS,
        timestamp: new Date().toISOString()
      });
    }

    error('Registration failed', {
      error: err.message,
      stack: err.stack,
      email: req.body?.email,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// USER LOGIN
// ============================================================================

/**
 * Authenticate user and generate JWT token
 * POST /auth/login
 */
export const login = async (req, res) => {
  try {
    const startTime = Date.now();
    const { email, password } = req.body;
    const requestInfo = getRequestInfo(req);

    // Validate required fields
    if (!email || !password) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: MESSAGES.ERROR.REQUIRED_FIELDS,
        details: 'Email and password are required',
        timestamp: new Date().toISOString()
      });
    }

    // Find user for authentication
    const authResult = await userRepository.findByEmailForAuth(email);
    
    if (!authResult.canAttemptLogin) {
      let errorMessage = MESSAGES.ERROR.INVALID_CREDENTIALS;
      let statusCode = HTTP_STATUS.UNAUTHORIZED;

      if (authResult.reason === 'account_locked') {
        errorMessage = MESSAGES.ERROR.ACCOUNT_LOCKED;
        statusCode = HTTP_STATUS.FORBIDDEN;
      } else if (authResult.reason === 'account_disabled') {
        errorMessage = 'Account is disabled';
        statusCode = HTTP_STATUS.FORBIDDEN;
      }

      auth('login_failed', email, false, {
        reason: authResult.reason,
        lockedUntil: authResult.lockedUntil,
        ...requestInfo
      });

      return res.status(statusCode).json({
        success: false,
        error: errorMessage,
        ...(authResult.lockedUntil && { 
          lockedUntil: authResult.lockedUntil.toISOString() 
        }),
        timestamp: new Date().toISOString()
      });
    }

    const user = authResult.user;

    // Verify password
    const passwordValid = await authService.verifyPassword(password, user.password_hash);

    if (!passwordValid) {
      // Increment failed login attempts
      await userRepository.incrementFailedLoginAttempts(user.id);

      auth('login_failed', email, false, {
        reason: 'invalid_password',
        userId: user.id,
        ...requestInfo
      });

      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        error: MESSAGES.ERROR.INVALID_CREDENTIALS,
        timestamp: new Date().toISOString()
      });
    }

    // Generate JWT token
    const tokenInfo = authService.generateToken(user);

    // Update user's last login and reset failed attempts
    await userRepository.updateLastLogin(user.id);

    // Log the login session
    await sessionRepository.logLogin(user.id, tokenInfo, requestInfo);

    // Log successful authentication
    const executionTime = Date.now() - startTime;
    
    auth('login_success', user.email, true, {
      userId: user.id,
      jti: tokenInfo.jti,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    // Return success response with token
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.SUCCESS.LOGIN_SUCCESSFUL,
      data: {
        token: tokenInfo.token,
        expiresIn: tokenInfo.expiresIn,
        expiresAt: new Date(tokenInfo.expiresAt * 1000).toISOString(),
        user: {
          id: user.id,
          email: user.email,
          lastLogin: user.last_login,
          createdAt: user.created_at
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Login failed', {
      error: err.message,
      stack: err.stack,
      email: req.body?.email,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// USER LOGOUT
// ============================================================================

/**
 * Logout user and invalidate JWT token
 * POST /auth/logout
 */
export const logout = async (req, res) => {
  try {
    const startTime = Date.now();
    const requestInfo = getRequestInfo(req);

    // Get user and token information from middleware
    if (!req.user || !req.token) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: 'No active session found',
        timestamp: new Date().toISOString()
      });
    }

    const { id: userId, email } = req.user;
    const { jti } = req.token;

    // Log the logout session
    await sessionRepository.logLogout(userId, jti, {
      ...requestInfo,
      logoutType: 'manual'
    });

    // Log successful logout
    const executionTime = Date.now() - startTime;
    
    auth('logout_success', email, true, {
      userId,
      jti,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.SUCCESS.LOGOUT_SUCCESSFUL,
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Logout failed', {
      error: err.message,
      stack: err.stack,
      userId: req.user?.id,
      email: req.user?.email,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// LOGOUT FROM ALL DEVICES
// ============================================================================

/**
 * Logout user from all devices (invalidate all tokens)
 * POST /auth/logout-all
 */
export const logoutAll = async (req, res) => {
  try {
    const startTime = Date.now();
    const requestInfo = getRequestInfo(req);

    if (!req.user) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: 'No active session found',
        timestamp: new Date().toISOString()
      });
    }

    const { id: userId, email } = req.user;

    // Log out all user sessions
    const logoutResults = await sessionRepository.logoutAllUserSessions(userId, {
      ...requestInfo,
      logoutType: 'logout_all'
    });

    // Log successful logout from all devices
    const executionTime = Date.now() - startTime;
    
    auth('logout_all_success', email, true, {
      userId,
      sessionsLoggedOut: logoutResults.length,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: `Logged out from all devices (${logoutResults.length} sessions)`,
      data: {
        sessionsLoggedOut: logoutResults.length
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Logout all failed', {
      error: err.message,
      stack: err.stack,
      userId: req.user?.id,
      email: req.user?.email,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// TOKEN REFRESH (FOR FUTURE EXTENSION)
// ============================================================================

/**
 * Refresh JWT token (extend session)
 * POST /auth/refresh
 */
export const refreshToken = async (req, res) => {
  try {
    const startTime = Date.now();
    const requestInfo = getRequestInfo(req);

    if (!req.user || !req.token) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: 'No active session found',
        timestamp: new Date().toISOString()
      });
    }

    const user = req.user;
    const oldJti = req.token.jti;

    // Check if token should be refreshed
    const shouldRefresh = authService.shouldRefreshToken(
      { exp: req.token.expiresAt }, 
      15 // 15 minutes threshold
    );

    if (!shouldRefresh) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: 'Token does not need refresh yet',
        data: {
          currentExpiresAt: new Date(req.token.expiresAt * 1000).toISOString(),
          suggestion: 'Refresh when token has less than 15 minutes remaining'
        },
        timestamp: new Date().toISOString()
      });
    }

    // Generate new token
    const newTokenInfo = authService.generateToken(user);

    // Log the token refresh
    await sessionRepository.logTokenRefresh(user.id, oldJti, newTokenInfo, requestInfo);

    // Log successful token refresh
    const executionTime = Date.now() - startTime;
    
    auth('token_refresh_success', user.email, true, {
      userId: user.id,
      oldJti,
      newJti: newTokenInfo.jti,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token: newTokenInfo.token,
        expiresIn: newTokenInfo.expiresIn,
        expiresAt: new Date(newTokenInfo.expiresAt * 1000).toISOString(),
        previousToken: {
          jti: oldJti,
          expiresAt: new Date(req.token.expiresAt * 1000).toISOString()
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Token refresh failed', {
      error: err.message,
      stack: err.stack,
      userId: req.user?.id,
      email: req.user?.email,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// VALIDATE TOKEN
// ============================================================================

/**
 * Validate current JWT token status
 * GET /auth/validate
 */
export const validateToken = async (req, res) => {
  try {
    // If middleware passed, token is valid
    if (!req.user || !req.token) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        error: MESSAGES.ERROR.TOKEN_INVALID,
        timestamp: new Date().toISOString()
      });
    }

    const { user, token, session } = req;
    
    // Calculate time until expiration
    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = token.expiresAt - now;
    const minutesUntilExpiry = Math.floor(timeUntilExpiry / 60);

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Token is valid',
      data: {
        user: {
          id: user.id,
          email: user.email,
          lastLogin: user.lastLogin
        },
        token: {
          jti: token.jti,
          issuedAt: new Date(token.issuedAt * 1000).toISOString(),
          expiresAt: new Date(token.expiresAt * 1000).toISOString(),
          timeUntilExpiry: `${minutesUntilExpiry} minutes`,
          shouldRefresh: minutesUntilExpiry <= 15
        },
        session: {
          lastAction: session.lastAction,
          expiresAt: session.expiresAt
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Token validation endpoint error', {
      error: err.message,
      userId: req.user?.id,
      ...getRequestInfo(req)
    });

    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  register,
  login,
  logout,
  logoutAll,
  refreshToken,
  validateToken
};