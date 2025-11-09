/**
 * M8.AE4 JWT Authentication Server - server.js
 * 
 * Express server for managing user authentication using JSON Web Tokens (JWT).
 * 
 * Features:
 * - User registration and login
 * - JWT token generation and validation
 * - Protected routes with middleware
 * - Session tracking and management
 * - Password hashing with bcrypt
 * - PostgreSQL database integration
 * - Comprehensive logging and error handling
 * - Rate limiting and security headers
 */

import 'dotenv/config';
import express from 'express';

// Configuration and lifecycle
import { startServer, setupServerShutdown } from './config/serverConfig.js';

// Controllers  
import { getApiDocumentation, healthCheck, welcome } from './controllers/rootController.js';
import { 
  securityHeaders,
  corsMiddleware,
  requestLogger, 
  responseTime,
  generalRateLimit,
  notFoundHandler, 
  errorHandler 
} from './controllers/middlewareController.js';

// Routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';

// Express app initialization
const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================================
// MIDDLEWARE STACK
// ============================================================================

app.use(securityHeaders);                           // Security headers (XSS, CSRF protection)
app.use(corsMiddleware);                            // Cross-Origin Resource Sharing
app.use(responseTime);                              // Response time tracking
app.use(requestLogger);                             // HTTP request logging with colors
app.use(generalRateLimit());                        // General rate limiting (100 req/15min)
app.use(express.json({ limit: '1mb' }));            // JSON body parsing
app.use(express.urlencoded({ extended: true, limit: '1mb' })); // URL encoded parsing

// ============================================================================
// API ROUTES
// ============================================================================

// System endpoints
app.get('/', welcome);                             // Welcome endpoint with JWT API info
app.get('/health', healthCheck);                   // Health check with database status
app.get('/api', getApiDocumentation);              // Comprehensive API documentation

// Authentication routes
app.use('/auth', authRoutes);                      // Authentication endpoints (/register, /login, etc.)

// Protected user routes
app.use('/user', userRoutes);                      // User profile and session management

// Error handling (must be last)
app.use(notFoundHandler);                          // 404 handler with available endpoints
app.use(errorHandler);                             // Global error handler with JWT-specific errors

// ============================================================================
// SERVER INITIALIZATION
// ============================================================================

(async () => {
  const server = await startServer(app, PORT);
  setupServerShutdown(server);
})();