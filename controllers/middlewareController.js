/**
 * Middleware Controller - M8.AE4 JWT Authentication
 * 
 * Cross-cutting middleware for security headers, request logging,
 * error handling, and other middleware concerns.
 */

import { SECURITY, HTTP_STATUS, MESSAGES } from '../config/constants/index.js';
import { request, error, warn, debug } from '../utils/logger.js';

// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

/**
 * Security headers middleware
 * Sets various security-related headers for protection
 */
export const securityHeaders = (req, res, next) => {
  // Set security headers from constants
  Object.entries(SECURITY.HEADERS).forEach(([header, value]) => {
    res.set(header, value);
  });

  // Additional security headers
  res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.set('Content-Security-Policy', "default-src 'self'");
  
  // Remove server identification
  res.removeHeader('X-Powered-By');

  next();
};

/**
 * CORS middleware for authentication API
 * Handles cross-origin requests for JWT authentication
 */
export const corsMiddleware = (req, res, next) => {
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : ['http://localhost:3000', 'http://localhost:3001'];

  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin) || process.env.NODE_ENV === 'development') {
    res.set('Access-Control-Allow-Origin', origin || '*');
  }

  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.set('Access-Control-Allow-Credentials', 'true');
  res.set('Access-Control-Max-Age', '86400'); // 24 hours

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(HTTP_STATUS.NO_CONTENT).end();
  }

  next();
};

// ============================================================================
// REQUEST LOGGING MIDDLEWARE
// ============================================================================

/**
 * HTTP request logging middleware
 * Logs all incoming requests with timing and status information
 */
export const requestLogger = (req, res, next) => {
  const startTime = Date.now();

  // Extract request information
  const requestInfo = {
    method: req.method,
    url: req.url,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'],
    contentLength: req.headers['content-length'],
    timestamp: new Date().toISOString()
  };

  // Use 'finish' event instead of overriding res.end to avoid conflicts
  res.on('finish', () => {
    // Calculate response time
    const responseTime = Date.now() - startTime;
    
    // Log the request
    request(
      req.method,
      req.url,
      res.statusCode,
      responseTime
    );

    // Log additional details for authentication endpoints
    if (req.url.includes('/auth/') || req.url.includes('/user/')) {
      debug('Auth endpoint accessed', {
        ...requestInfo,
        statusCode: res.statusCode,
        responseTime: `${responseTime}ms`,
        contentLength: res.get('content-length') || 0
      });
    }
  });

  next();
};

/**
 * Request validation middleware
 * Validates request size and content type for security
 */
export const requestValidation = (req, res, next) => {
  // Check content length
  const contentLength = parseInt(req.headers['content-length'] || '0');
  const maxSize = 1024 * 1024; // 1MB limit

  if (contentLength > maxSize) {
    warn('Request too large', {
      contentLength,
      maxSize,
      ip: getClientIp(req),
      path: req.path
    });

    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      error: 'Request entity too large',
      maxSize: `${maxSize / 1024 / 1024}MB`,
      timestamp: new Date().toISOString()
    });
  }

  // Validate content type for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.headers['content-type'];
    
    if (contentType && !contentType.includes('application/json')) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: 'Content-Type must be application/json',
        received: contentType,
        timestamp: new Date().toISOString()
      });
    }
  }

  next();
};

// ============================================================================
// ERROR HANDLING MIDDLEWARE
// ============================================================================

/**
 * 404 Not Found handler
 * Handles requests to non-existent endpoints
 */
export const notFoundHandler = (req, res) => {
  const errorInfo = {
    method: req.method,
    path: req.path,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'],
    timestamp: new Date().toISOString()
  };

  warn('404 Not Found', errorInfo);

  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    error: 'Endpoint not found',
    message: `${req.method} ${req.path} not found`,
    availableEndpoints: {
      auth: [
        'POST /auth/register',
        'POST /auth/login',
        'POST /auth/logout',
        'POST /auth/logout-all',
        'POST /auth/refresh',
        'GET /auth/validate'
      ],
      user: [
        'GET /user/profile',
        'GET /user/sessions',
        'GET /user/active-sessions',
        'GET /user/stats',
        'PUT /user/profile',
        'DELETE /user/account'
      ],
      system: [
        'GET /',
        'GET /health',
        'GET /api'
      ]
    },
    timestamp: new Date().toISOString()
  });
};

/**
 * Global error handler
 * Handles all unhandled errors in the application
 */
export const errorHandler = (err, req, res, next) => {
  const errorInfo = {
    error: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'],
    body: req.body,
    query: req.query,
    params: req.params,
    timestamp: new Date().toISOString()
  };

  // Log the error
  error('Unhandled application error', errorInfo);

  // Determine error type and response
  let statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let message = MESSAGES.ERROR.INTERNAL_ERROR;
  let details = null;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = 'Validation error';
    details = err.details || err.message;
  } else if (err.name === 'CastError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = 'Invalid data format';
    details = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === '23505') { // PostgreSQL unique constraint violation
    statusCode = HTTP_STATUS.CONFLICT;
    message = 'Duplicate entry';
    details = 'Resource already exists';
  } else if (err.code === 'ECONNREFUSED') {
    statusCode = HTTP_STATUS.SERVICE_UNAVAILABLE;
    message = 'Service temporarily unavailable';
    details = 'Database connection failed';
  }

  // Response object
  const response = {
    success: false,
    error: message,
    ...(details && { details }),
    timestamp: new Date().toISOString()
  };

  // Add error ID for tracking in development
  if (process.env.NODE_ENV === 'development') {
    response.errorId = generateErrorId();
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extract client IP address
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
 * Generate unique error ID for tracking
 */
const generateErrorId = () => {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
};

// ============================================================================
// RATE LIMITING MIDDLEWARE
// ============================================================================

/**
 * General rate limiting middleware
 */
export const generalRateLimit = () => {
  const requests = new Map();
  const WINDOW_MS = SECURITY.RATE_LIMIT.WINDOW_MS;
  const MAX_REQUESTS = SECURITY.RATE_LIMIT.MAX_REQUESTS;

  return (req, res, next) => {
    const ip = getClientIp(req);
    const now = Date.now();

    // Clean old entries
    for (const [key, data] of requests.entries()) {
      if (now - data.firstRequest > WINDOW_MS) {
        requests.delete(key);
      }
    }

    // Check current IP
    const ipRequests = requests.get(ip) || { count: 0, firstRequest: now };
    
    if (ipRequests.count >= MAX_REQUESTS) {
      warn('Rate limit exceeded', {
        ip,
        requests: ipRequests.count,
        windowMs: WINDOW_MS,
        path: req.path
      });

      return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        error: 'Rate limit exceeded',
        message: `Too many requests from ${ip}`,
        retryAfter: Math.ceil((WINDOW_MS - (now - ipRequests.firstRequest)) / 1000),
        limit: MAX_REQUESTS,
        windowMs: WINDOW_MS,
        timestamp: new Date().toISOString()
      });
    }

    // Update requests count
    ipRequests.count++;
    requests.set(ip, ipRequests);

    // Add rate limit headers
    res.set('X-RateLimit-Limit', MAX_REQUESTS.toString());
    res.set('X-RateLimit-Remaining', (MAX_REQUESTS - ipRequests.count).toString());
    res.set('X-RateLimit-Reset', new Date(ipRequests.firstRequest + WINDOW_MS).toISOString());

    next();
  };
};

// ============================================================================
// RESPONSE TIME MIDDLEWARE
// ============================================================================

/**
 * Response time tracking middleware
 */
export const responseTime = (req, res, next) => {
  const startTime = process.hrtime.bigint();
  
  // Store start time in res.locals for other middleware to use
  res.locals.startTime = startTime;

  // Set header before any response processing
  const originalJson = res.json;
  const originalSend = res.send;
  const originalEnd = res.end;
  
  const setTimingHeader = () => {
    const endTime = process.hrtime.bigint();
    const responseTimeMs = Number(endTime - startTime) / 1000000;
    
    // Only set header if not already set and headers not sent
    if (!res.headersSent && !res.get('X-Response-Time')) {
      try {
        res.set('X-Response-Time', `${responseTimeMs.toFixed(2)}ms`);
      } catch (err) {
        // Headers already sent, ignore
      }
    }
    
    // Log slow requests
    if (responseTimeMs > 1000) {
      warn('Slow response detected', {
        method: req.method,
        path: req.path,
        responseTime: `${responseTimeMs.toFixed(2)}ms`,
        ip: getClientIp(req)
      });
    }
    
    return responseTimeMs;
  };

  // Override response methods to set timing header
  res.json = function(...args) {
    setTimingHeader();
    return originalJson.apply(this, args);
  };
  
  res.send = function(...args) {
    setTimingHeader();
    return originalSend.apply(this, args);
  };
  
  res.end = function(...args) {
    setTimingHeader();
    return originalEnd.apply(this, args);
  };

  next();
};

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  securityHeaders,
  corsMiddleware,
  requestLogger,
  requestValidation,
  notFoundHandler,
  errorHandler,
  generalRateLimit,
  responseTime
};