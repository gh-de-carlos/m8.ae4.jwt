/**
 * Server Configuration - M8.AE4 JWT Authentication
 * 
 * Server lifecycle management following the minimal orchestrator pattern.
 * Handles startup, shutdown, and graceful termination with database cleanup.
 */

import { initializeDatabase, closeDatabase, testConnection } from './database.js';
import { server, success, error, info, banner, separator, warn } from '../utils/logger.js';
import { HTTP_STATUS } from './constants/index.js';

// ============================================================================
// SERVER STATE MANAGEMENT
// ============================================================================

let serverInstance = null;
let isShuttingDown = false;

// ============================================================================
// SERVER STARTUP
// ============================================================================

/**
 * Start the Express server with proper initialization sequence
 */
export const startServer = async (app, port = 3000) => {
  try {
    // Display startup banner
    banner('M8.AE4 JWT Authentication API', '1.0.0', port);
    
    info('Initializing server components...');

    // Initialize database connection
    await initializeDatabase();
    
    // Test database connectivity
    const dbStatus = await testConnection();
    if (!dbStatus.connected) {
      throw new Error(`Database connection failed: ${dbStatus.error}`);
    }

    // Start HTTP server
    serverInstance = await new Promise((resolve, reject) => {
      const server = app.listen(port, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve(server);
        }
      });

      // Handle server errors
      server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          error(`Port ${port} is already in use`, { 
            port, 
            code: err.code,
            suggestion: 'Try a different port or kill the existing process'
          });
        } else {
          error('Server error occurred', { 
            error: err.message, 
            code: err.code 
          });
        }
        reject(err);
      });

      // Handle successful startup
      server.on('listening', () => {
        const addr = server.address();
        success('started', addr.port, {
          address: addr.address === '::' ? 'localhost' : addr.address,
          family: addr.family,
          pid: process.pid
        });
      });
    });

    // Server startup completed
    separator();
    success(`🚀 Server is running on http://localhost:${port}`, {
      port,
      pid: process.pid,
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development'
    });
    separator();

    return serverInstance;

  } catch (err) {
    error('Failed to start server', { 
      error: err.message,
      stack: err.stack 
    });
    
    // Cleanup on startup failure
    await performCleanup();
    process.exit(1);
  }
};

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

/**
 * Setup graceful shutdown handlers for the server
 */
export const setupServerShutdown = (server = null) => {
  const targetServer = server || serverInstance;
  
  if (!targetServer) {
    error('Cannot setup shutdown handlers - no server instance provided');
    return;
  }

  // Handle termination signals
  const shutdownSignals = ['SIGTERM', 'SIGINT', 'SIGUSR2'];
  
  shutdownSignals.forEach(signal => {
    process.on(signal, async () => {
      info(`Received ${signal}, initiating graceful shutdown...`);
      await gracefulShutdown(targetServer, signal);
    });
  });

  // Handle uncaught exceptions (log but don't shutdown in development)
  process.on('uncaughtException', async (err) => {
    try {
      error('Uncaught exception occurred', {
        error: err.message,
        stack: err.stack
      });
      
      // Only shutdown in production for critical errors
      if (process.env.NODE_ENV === 'production') {
        await gracefulShutdown(targetServer, 'uncaughtException');
      } else {
        warn('Uncaught exception in development mode - continuing execution');
      }
    } catch (handlerError) {
      // Prevent infinite loops in error handlers
      console.error('Error in uncaughtException handler:', handlerError.message);
    }
  });

  // Handle unhandled promise rejections (log but don't shutdown in development)
  process.on('unhandledRejection', async (reason, promise) => {
    try {
      error('Unhandled promise rejection', {
        reason: reason instanceof Error ? reason.message : reason,
        promise: promise.toString()
      });
      
      // Only shutdown in production for critical errors
      if (process.env.NODE_ENV === 'production') {
        await gracefulShutdown(targetServer, 'unhandledRejection');
      } else {
        warn('Unhandled rejection in development mode - continuing execution');
      }
    } catch (handlerError) {
      // Prevent infinite loops in error handlers
      console.error('Error in unhandledRejection handler:', handlerError.message);
    }
  });

  info('Graceful shutdown handlers configured', {
    signals: shutdownSignals,
    pid: process.pid
  });
};

/**
 * Perform graceful server shutdown
 */
const gracefulShutdown = async (server, reason) => {
  if (isShuttingDown) {
    info('Shutdown already in progress, ignoring additional signals');
    return;
  }

  isShuttingDown = true;
  
  try {
    separator();
    info('shutting down', null, { reason, pid: process.pid });

    // Stop accepting new connections
    server.close((err) => {
      if (err) {
        error('Error during server close', { error: err.message });
      } else {
        info('HTTP server closed - no longer accepting connections');
      }
    });

    // Set shutdown timeout
    const shutdownTimeout = setTimeout(() => {
      error('Graceful shutdown timeout exceeded, forcing exit', {
        timeout: '30 seconds'
      });
      process.exit(1);
    }, 30000);

    // Wait for existing connections to close
    await new Promise((resolve) => {
      server.on('close', resolve);
    });

    clearTimeout(shutdownTimeout);

    // Perform cleanup operations
    await performCleanup();

    success('Graceful shutdown completed', { reason });
    separator();

    // Exit process
    process.exit(0);

  } catch (err) {
    error('Error during graceful shutdown', {
      error: err.message,
      stack: err.stack
    });
    process.exit(1);
  }
};

// ============================================================================
// CLEANUP OPERATIONS
// ============================================================================

/**
 * Perform cleanup operations during shutdown
 */
const performCleanup = async () => {
  info('Performing cleanup operations...');

  const cleanupTasks = [
    {
      name: 'Close database connections',
      task: closeDatabase
    },
    {
      name: 'Clear application cache',
      task: clearApplicationCache
    }
  ];

  for (const { name, task } of cleanupTasks) {
    try {
      await task();
      success(`✅ ${name}`);
    } catch (err) {
      error(`❌ Failed to ${name.toLowerCase()}`, {
        error: err.message
      });
    }
  }

  info('Cleanup operations completed');
};

/**
 * Clear application-specific cache and temporary data
 */
const clearApplicationCache = async () => {
  // Clear any in-memory caches, temporary files, or other resources
  // For this JWT application, we don't have much to clear,
  // but this is where you would add cleanup for:
  // - Redis connections
  // - File system cleanup
  // - Third-party service disconnections
  // - Memory cache clearing
  
  return Promise.resolve();
};

// ============================================================================
// SERVER HEALTH MONITORING
// ============================================================================

/**
 * Get server health information
 */
export const getServerHealth = async () => {
  try {
    const startTime = Date.now();
    
    // Test database connectivity
    const dbStatus = await testConnection();
    const dbResponseTime = Date.now() - startTime;

    // Get process information
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();

    // Calculate health status
    const isHealthy = dbStatus.connected && !isShuttingDown;

    return {
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: {
        seconds: Math.floor(uptime),
        human: formatUptime(uptime)
      },
      database: {
        connected: dbStatus.connected,
        responseTime: `${dbResponseTime}ms`,
        ...(dbStatus.error && { error: dbStatus.error })
      },
      memory: {
        rss: `${Math.round(memoryUsage.rss / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
        heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
        external: `${Math.round(memoryUsage.external / 1024 / 1024)}MB`
      },
      process: {
        pid: process.pid,
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };

  } catch (err) {
    error('Failed to get server health', { error: err.message });
    
    return {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: err.message
    };
  }
};

/**
 * Format uptime in human-readable format
 */
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);

  return parts.join(' ');
};

// ============================================================================
// EXPRESS MIDDLEWARE FOR HEALTH CHECKS
// ============================================================================

/**
 * Express middleware for health check endpoint
 */
export const healthCheckMiddleware = async (req, res, next) => {
  try {
    const health = await getServerHealth();
    
    const statusCode = health.status === 'healthy' 
      ? HTTP_STATUS.OK 
      : HTTP_STATUS.SERVICE_UNAVAILABLE;

    res.status(statusCode).json(health);

  } catch (err) {
    error('Health check middleware error', { error: err.message });
    
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Health check failed'
    });
  }
};

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  startServer,
  setupServerShutdown,
  getServerHealth,
  healthCheckMiddleware
};