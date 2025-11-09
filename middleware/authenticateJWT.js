/**
 * JWT Authentication Middleware - M8.AE4 JWT Authentication
 * 
 * Middleware for verifying JWT tokens with Bearer token extraction.
 * Handles token validation, user verification, and session tracking.
 */

import authService from '../services/AuthService.js';
import userRepository from '../repositories/UserRepository.js';
import sessionRepository from '../repositories/SessionRepository.js';
import { HTTP_STATUS, MESSAGES } from '../config/constants/index.js';
import { error, debug, auth, warn, security } from '../utils/logger.js';

// ============================================================================
// JWT AUTHENTICATION MIDDLEWARE
// ============================================================================

/**
 * Main JWT authentication middleware
 * Extracts and verifies Bearer token, validates user and session
 */
export const authenticateJWT = async (req, res, next) => {
  try {
    const startTime = Date.now();
    
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    const tokenExtraction = authService.extractTokenFromHeader(authHeader);
    
    if (!tokenExtraction.success) {
      return sendUnauthorizedResponse(res, tokenExtraction.error, req);
    }

    const token = tokenExtraction.token;
    
    // Verify JWT token
    const tokenVerification = authService.verifyToken(token);
    
    if (!tokenVerification.valid) {
      return sendUnauthorizedResponse(res, tokenVerification.error, req, {
        errorType: tokenVerification.errorType
      });
    }

    const decoded = tokenVerification.decoded;
    const jti = decoded.jti;
    const userId = decoded.sub;

    // Validate session in database
    const sessionValidation = await sessionRepository.isTokenValid(jti);
    
    if (!sessionValidation.isValid) {
      let errorMessage = MESSAGES.ERROR.TOKEN_INVALID;
      
      if (sessionValidation.reason === 'logged_out') {
        errorMessage = 'Token has been invalidated (logged out)';
      } else if (sessionValidation.reason === 'expired') {
        errorMessage = MESSAGES.ERROR.TOKEN_EXPIRED;
      } else if (sessionValidation.reason === 'token_not_found') {
        errorMessage = 'Token session not found';
      }
      
      return sendUnauthorizedResponse(res, errorMessage, req, {
        reason: sessionValidation.reason,
        jti: jti
      });
    }

    // Get current user information
    const user = await userRepository.getUserProfile(userId);
    
    if (!user) {
      return sendUnauthorizedResponse(res, 'User not found or inactive', req, {
        userId: userId
      });
    }

    // Check if user account is still active
    if (!user.is_active) {
      return sendUnauthorizedResponse(res, 'User account is disabled', req, {
        userId: userId
      });
    }

    // Attach user and token information to request object
    req.user = {
      id: user.id,
      email: user.email,
      createdAt: user.created_at,
      lastLogin: user.last_login
    };
    
    req.token = {
      jti: jti,
      expiresAt: decoded.exp,
      issuedAt: decoded.iat,
      issuer: decoded.iss,
      audience: decoded.aud
    };

    req.session = {
      userId: sessionValidation.userId,
      lastAction: sessionValidation.lastAction,
      expiresAt: sessionValidation.expiresAt
    };

    // Log successful authentication
    const executionTime = Date.now() - startTime;
    
    auth('token_verified', user.email, true, {
      userId: user.id,
      jti: jti,
      executionTime: `${executionTime}ms`,
      ip: getClientIp(req),
      userAgent: req.headers['user-agent']
    });

    // Continue to next middleware
    next();

  } catch (err) {
    error('JWT authentication middleware error', {
      error: err.message,
      stack: err.stack,
      ip: getClientIp(req),
      userAgent: req.headers['user-agent']
    });

    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: MESSAGES.ERROR.INTERNAL_ERROR,
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// OPTIONAL JWT MIDDLEWARE (FOR OPTIONAL AUTHENTICATION)
// ============================================================================

/**
 * Optional JWT authentication middleware
 * Similar to authenticateJWT but doesn't require authentication
 * Sets req.user if valid token is provided, otherwise continues
 */
export const optionalJWT = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    // If no authorization header, continue without authentication
    if (!authHeader) {
      req.user = null;
      req.token = null;
      req.session = null;
      return next();
    }

    // Try to authenticate, but don't fail if unsuccessful
    const tokenExtraction = authService.extractTokenFromHeader(authHeader);
    
    if (!tokenExtraction.success) {
      req.user = null;
      req.token = null;
      req.session = null;
      return next();
    }

    const tokenVerification = authService.verifyToken(tokenExtraction.token);
    
    if (!tokenVerification.valid) {
      req.user = null;
      req.token = null;
      req.session = null;
      return next();
    }

    // Validate session and user (similar to authenticateJWT)
    const decoded = tokenVerification.decoded;
    const jti = decoded.jti;
    const userId = decoded.sub;

    const sessionValidation = await sessionRepository.isTokenValid(jti);
    
    if (!sessionValidation.isValid) {
      req.user = null;
      req.token = null;
      req.session = null;
      return next();
    }

    const user = await userRepository.getUserProfile(userId);
    
    if (!user || !user.is_active) {
      req.user = null;
      req.token = null;
      req.session = null;
      return next();
    }

    // Set user information
    req.user = {
      id: user.id,
      email: user.email,
      createdAt: user.created_at,
      lastLogin: user.last_login
    };
    
    req.token = {
      jti: jti,
      expiresAt: decoded.exp,
      issuedAt: decoded.iat,
      issuer: decoded.iss,
      audience: decoded.aud
    };

    req.session = {
      userId: sessionValidation.userId,
      lastAction: sessionValidation.lastAction,
      expiresAt: sessionValidation.expiresAt
    };

    debug('Optional JWT authentication successful', {
      userId: user.id,
      email: user.email,
      jti: jti
    });

    next();

  } catch (err) {
    error('Optional JWT middleware error', {
      error: err.message,
      ip: getClientIp(req)
    });

    // On error, continue without authentication
    req.user = null;
    req.token = null;
    req.session = null;
    next();
  }
};

// ============================================================================
// ROLE-BASED ACCESS CONTROL MIDDLEWARE
// ============================================================================

/**
 * Require specific user roles (for future extension)
 * Currently not used but provides framework for role-based access
 */
export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendUnauthorizedResponse(res, MESSAGES.ERROR.TOKEN_MISSING, req);
    }

    // For now, all authenticated users have access
    // In the future, you could add role checking here:
    // if (!req.user.roles || !req.user.roles.some(role => roles.includes(role))) {
    //   return sendForbiddenResponse(res, 'Insufficient permissions', req);
    // }

    next();
  };
};

/**
 * Require user to be the owner of the resource
 */
export const requireOwnership = (getUserIdFromParams = (req) => req.params.id) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendUnauthorizedResponse(res, MESSAGES.ERROR.TOKEN_MISSING, req);
    }

    const resourceUserId = getUserIdFromParams(req);
    
    if (req.user.id !== parseInt(resourceUserId)) {
      security('unauthorized_resource_access', {
        userId: req.user.id,
        email: req.user.email,
        requestedUserId: resourceUserId,
        ip: getClientIp(req)
      }, 'WARN');

      return sendForbiddenResponse(res, 'Access denied - resource ownership required', req);
    }

    next();
  };
};

// ============================================================================
// TOKEN REFRESH MIDDLEWARE
// ============================================================================

/**
 * Middleware to check if token needs refresh and suggest refresh
 * Adds refresh recommendation to response headers
 */
export const checkTokenRefresh = (thresholdMinutes = 15) => {
  return (req, res, next) => {
    if (!req.token) {
      return next();
    }

    try {
      const shouldRefresh = authService.shouldRefreshToken(
        { exp: req.token.expiresAt }, 
        thresholdMinutes
      );

      if (shouldRefresh) {
        res.set('X-Token-Refresh-Suggested', 'true');
        res.set('X-Token-Expires-At', new Date(req.token.expiresAt * 1000).toISOString());
        
        debug('Token refresh suggested', {
          userId: req.user.id,
          jti: req.token.jti,
          expiresAt: new Date(req.token.expiresAt * 1000).toISOString()
        });
      }

      next();

    } catch (err) {
      error('Token refresh check error', { error: err.message });
      next(); // Continue without refresh check
    }
  };
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Send standardized unauthorized response
 */
const sendUnauthorizedResponse = (res, message, req, additional = {}) => {
  const response = {
    success: false,
    error: message || MESSAGES.ERROR.TOKEN_INVALID,
    timestamp: new Date().toISOString(),
    ...additional
  };

  // Log authentication failure
  auth('authentication_failed', null, false, {
    error: message,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'],
    path: req.path,
    method: req.method,
    ...additional
  });

  return res.status(HTTP_STATUS.UNAUTHORIZED).json(response);
};

/**
 * Send standardized forbidden response
 */
const sendForbiddenResponse = (res, message, req, additional = {}) => {
  const response = {
    success: false,
    error: message || MESSAGES.ERROR.ACCESS_DENIED,
    timestamp: new Date().toISOString(),
    ...additional
  };

  return res.status(HTTP_STATUS.FORBIDDEN).json(response);
};

/**
 * Extract client IP address from request
 */
const getClientIp = (req) => {
  return req.headers['x-forwarded-for'] 
    || req.headers['x-real-ip']
    || req.connection?.remoteAddress 
    || req.socket?.remoteAddress
    || req.connection?.socket?.remoteAddress
    || req.ip
    || 'unknown';
};

/**
 * Extract user agent from request headers
 */
const getUserAgent = (req) => {
  return req.headers['user-agent'] || 'unknown';
};

/**
 * Get request information for logging
 */
export const getRequestInfo = (req) => {
  return {
    ip: getClientIp(req),
    userAgent: getUserAgent(req),
    method: req.method,
    path: req.path,
    query: req.query,
    timestamp: new Date().toISOString()
  };
};

// ============================================================================
// RATE LIMITING MIDDLEWARE (BASIC)
// ============================================================================

/**
 * Basic rate limiting for authentication endpoints
 */
export const authRateLimit = () => {
  const attempts = new Map();
  const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  const MAX_ATTEMPTS = 5;

  return (req, res, next) => {
    const ip = getClientIp(req);
    const now = Date.now();
    
    // Clean old entries
    for (const [key, data] of attempts.entries()) {
      if (now - data.firstAttempt > WINDOW_MS) {
        attempts.delete(key);
      }
    }

    // Check current IP
    const ipAttempts = attempts.get(ip) || { count: 0, firstAttempt: now };
    
    if (ipAttempts.count >= MAX_ATTEMPTS) {
      warn('Rate limit exceeded for authentication', {
        ip,
        attempts: ipAttempts.count,
        windowMs: WINDOW_MS
      });

      return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        error: 'Too many authentication attempts. Please try again later.',
        retryAfter: Math.ceil((WINDOW_MS - (now - ipAttempts.firstAttempt)) / 1000),
        timestamp: new Date().toISOString()
      });
    }

    // Update attempts
    ipAttempts.count++;
    attempts.set(ip, ipAttempts);

    next();
  };
};

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  authenticateJWT,
  optionalJWT,
  requireRole,
  requireOwnership,
  checkTokenRefresh,
  authRateLimit,
  getRequestInfo
};