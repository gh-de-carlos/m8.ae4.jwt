/**
 * Authentication Service - M8.AE4 JWT Authentication
 * 
 * Handles password hashing with bcrypt (factor 12) and JWT token operations.
 * Provides secure authentication and token management functionality.
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { SECURITY, JWT_CONFIG, MESSAGES, ENV_VARS, VALIDATION } from '../config/constants/index.js';
import { error, success, debug, auth, warn } from '../utils/logger.js';

// ============================================================================
// AUTHENTICATION SERVICE CLASS
// ============================================================================

class AuthService {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET;
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || JWT_CONFIG.DEFAULT_EXPIRES_IN;
    
    // Validate JWT secret on initialization
    if (!this.jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    
    if (this.jwtSecret.length < 32) {
      warn('JWT secret is shorter than recommended 32 characters', {
        currentLength: this.jwtSecret.length,
        recommendedMinimum: 32
      });
    }
  }

  // ============================================================================
  // PASSWORD MANAGEMENT
  // ============================================================================

  /**
   * Hash password using bcrypt with salt rounds 12
   */
  async hashPassword(plainPassword) {
    try {
      // Validate password length (bcrypt has 72 character limit)
      if (plainPassword.length > SECURITY.BCRYPT.MAX_PASSWORD_LENGTH) {
        throw new Error(MESSAGES.ERROR.PASSWORD_TOO_LONG);
      }

      const startTime = Date.now();
      
      // Hash password with configured salt rounds
      const hashedPassword = await bcrypt.hash(plainPassword, SECURITY.BCRYPT.SALT_ROUNDS);
      
      const executionTime = Date.now() - startTime;
      
      debug('Password hashed successfully', {
        saltRounds: SECURITY.BCRYPT.SALT_ROUNDS,
        executionTime: `${executionTime}ms`,
        hashLength: hashedPassword.length
      });

      return hashedPassword;

    } catch (err) {
      error('Password hashing failed', {
        error: err.message,
        saltRounds: SECURITY.BCRYPT.SALT_ROUNDS
      });
      throw err;
    }
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(plainPassword, hashedPassword) {
    try {
      const startTime = Date.now();
      
      // Compare password with hash
      const isValid = await bcrypt.compare(plainPassword, hashedPassword);
      
      const executionTime = Date.now() - startTime;
      
      debug('Password verification completed', {
        isValid,
        executionTime: `${executionTime}ms`
      });

      return isValid;

    } catch (err) {
      error('Password verification failed', {
        error: err.message
      });
      throw err;
    }
  }

  /**
   * Validate password strength
   */
  validatePasswordStrength(password) {
    const errors = [];
    const rules = VALIDATION.PASSWORD;

    // Check minimum length
    if (password.length < rules.MIN_LENGTH) {
      errors.push(`Password must be at least ${rules.MIN_LENGTH} characters long`);
    }

    // Check maximum length (use bcrypt limitation)
    if (password.length > SECURITY.BCRYPT.MAX_PASSWORD_LENGTH) {
      errors.push(`Password cannot exceed ${SECURITY.BCRYPT.MAX_PASSWORD_LENGTH} characters`);
    }

    // Check for uppercase letters (if required)
    if (rules.REQUIRE_UPPERCASE && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check for lowercase letters (if required)  
    if (rules.REQUIRE_LOWERCASE && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check for numbers (if required)
    if (rules.REQUIRE_NUMBERS && !/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check for special characters (if required)
    if (rules.REQUIRE_SPECIAL_CHARS && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // ============================================================================
  // JWT TOKEN MANAGEMENT
  // ============================================================================

  /**
   * Generate JWT token for authenticated user
   */
  generateToken(user, sessionId = null) {
    try {
      // Generate unique JWT ID for session tracking
      const jti = crypto.randomUUID();
      
      // Prepare JWT payload
      const payload = {
        [JWT_CONFIG.CLAIMS.USER_ID]: user.id,
        [JWT_CONFIG.CLAIMS.EMAIL]: user.email,
        [JWT_CONFIG.CLAIMS.JTI]: jti,
        ...(sessionId && { sessionId })
      };

      // JWT options
      const options = {
        algorithm: JWT_CONFIG.ALGORITHM,
        expiresIn: this.jwtExpiresIn,
        issuer: JWT_CONFIG.ISSUER,
        audience: JWT_CONFIG.AUDIENCE,
        notBefore: '0s' // Token is valid immediately
      };

      // Generate token
      const token = jwt.sign(payload, this.jwtSecret, options);
      
      // Decode to get expiration info
      const decoded = jwt.decode(token);
      
      success('JWT token generated successfully', {
        userId: user.id,
        email: user.email,
        jti,
        expiresAt: new Date(decoded.exp * 1000).toISOString(),
        algorithm: JWT_CONFIG.ALGORITHM
      });

      return {
        token,
        jti,
        expiresAt: decoded.exp,
        expiresIn: this.jwtExpiresIn
      };

    } catch (err) {
      error('JWT token generation failed', {
        error: err.message,
        userId: user?.id,
        email: user?.email
      });
      throw err;
    }
  }

  /**
   * Verify and decode JWT token
   */
  verifyToken(token) {
    try {
      // JWT verification options
      const options = {
        algorithms: [JWT_CONFIG.ALGORITHM],
        issuer: JWT_CONFIG.ISSUER,
        audience: JWT_CONFIG.AUDIENCE,
        clockTolerance: JWT_CONFIG.CLOCK_TOLERANCE
      };

      // Verify token
      const decoded = jwt.verify(token, this.jwtSecret, options);
      
      debug('JWT token verified successfully', {
        userId: decoded[JWT_CONFIG.CLAIMS.USER_ID],
        email: decoded[JWT_CONFIG.CLAIMS.EMAIL],
        jti: decoded[JWT_CONFIG.CLAIMS.JTI],
        expiresAt: new Date(decoded.exp * 1000).toISOString()
      });

      return {
        valid: true,
        decoded,
        userId: decoded[JWT_CONFIG.CLAIMS.USER_ID],
        email: decoded[JWT_CONFIG.CLAIMS.EMAIL],
        jti: decoded[JWT_CONFIG.CLAIMS.JTI],
        expiresAt: decoded.exp
      };

    } catch (err) {
      // Handle specific JWT errors
      let errorMessage = MESSAGES.ERROR.TOKEN_INVALID;
      
      if (err.name === 'TokenExpiredError') {
        errorMessage = MESSAGES.ERROR.TOKEN_EXPIRED;
      } else if (err.name === 'JsonWebTokenError') {
        errorMessage = MESSAGES.ERROR.TOKEN_INVALID;
      } else if (err.name === 'NotBeforeError') {
        errorMessage = 'Token is not active yet';
      }

      debug('JWT token verification failed', {
        error: err.message,
        name: err.name,
        expiredAt: err.expiredAt?.toISOString()
      });

      return {
        valid: false,
        error: errorMessage,
        errorType: err.name
      };
    }
  }

  /**
   * Decode JWT token without verification (for inspection)
   */
  decodeToken(token) {
    try {
      const decoded = jwt.decode(token, { complete: true });
      
      if (!decoded) {
        return { valid: false, error: 'Invalid token format' };
      }

      return {
        valid: true,
        header: decoded.header,
        payload: decoded.payload,
        userId: decoded.payload[JWT_CONFIG.CLAIMS.USER_ID],
        email: decoded.payload[JWT_CONFIG.CLAIMS.EMAIL],
        jti: decoded.payload[JWT_CONFIG.CLAIMS.JTI]
      };

    } catch (err) {
      return {
        valid: false,
        error: err.message
      };
    }
  }

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader) {
    if (!authHeader) {
      return { success: false, error: MESSAGES.ERROR.TOKEN_MISSING };
    }

    // Check for Bearer token format
    const parts = authHeader.split(' ');
    
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return { 
        success: false, 
        error: 'Invalid authorization header format. Expected: Bearer <token>' 
      };
    }

    const token = parts[1];
    
    if (!token || token.length === 0) {
      return { success: false, error: MESSAGES.ERROR.TOKEN_MISSING };
    }

    return { success: true, token };
  }

  // ============================================================================
  // TOKEN REFRESH FUNCTIONALITY
  // ============================================================================

  /**
   * Check if token is close to expiration and needs refresh
   */
  shouldRefreshToken(decodedToken, refreshThresholdMinutes = 15) {
    try {
      const now = Math.floor(Date.now() / 1000);
      const exp = decodedToken.exp;
      const timeUntilExpiry = exp - now;
      const thresholdSeconds = refreshThresholdMinutes * 60;

      return timeUntilExpiry <= thresholdSeconds;

    } catch (err) {
      error('Error checking token refresh requirement', { error: err.message });
      return false;
    }
  }

  /**
   * Generate refresh token (longer-lived, for future use)
   */
  generateRefreshToken(user) {
    try {
      const payload = {
        [JWT_CONFIG.CLAIMS.USER_ID]: user.id,
        type: 'refresh',
        jti: crypto.randomUUID()
      };

      const options = {
        algorithm: JWT_CONFIG.ALGORITHM,
        expiresIn: '7d', // 7 days for refresh token
        issuer: JWT_CONFIG.ISSUER,
        audience: JWT_CONFIG.AUDIENCE
      };

      const refreshToken = jwt.sign(payload, this.jwtSecret, options);
      
      debug('Refresh token generated', {
        userId: user.id,
        jti: payload.jti
      });

      return refreshToken;

    } catch (err) {
      error('Refresh token generation failed', { 
        error: err.message,
        userId: user?.id 
      });
      throw err;
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Generate secure random string for various purposes
   */
  generateSecureRandom(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Hash any string using SHA-256 (for non-password data)
   */
  hashString(input) {
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Get token expiration time in different formats
   */
  getTokenExpiration(expiresIn = null) {
    const expiry = expiresIn || this.jwtExpiresIn;
    
    // Parse expiry string (e.g., "1h", "30m", "7d")
    const now = Date.now();
    let expirationTime;

    if (typeof expiry === 'string') {
      const match = expiry.match(/^(\d+)([smhd])$/);
      if (match) {
        const value = parseInt(match[1]);
        const unit = match[2];
        
        const multipliers = {
          s: 1000,         // seconds
          m: 60 * 1000,    // minutes  
          h: 60 * 60 * 1000, // hours
          d: 24 * 60 * 60 * 1000 // days
        };
        
        expirationTime = now + (value * multipliers[unit]);
      } else {
        // Fallback to 1 hour
        expirationTime = now + (60 * 60 * 1000);
      }
    } else {
      // Assume seconds
      expirationTime = now + (expiry * 1000);
    }

    return {
      timestamp: Math.floor(expirationTime / 1000),
      iso: new Date(expirationTime).toISOString(),
      relative: expiry
    };
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

const authService = new AuthService();

// ============================================================================
// EXPORTS
// ============================================================================

export default authService;
export { AuthService };