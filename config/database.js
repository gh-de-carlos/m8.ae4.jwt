/**
 * Database Configuration - M8.AE4 JWT Authentication
 * 
 * PostgreSQL connection pool management and table initialization.
 * Implements Option 1 schema with usuarios and user_sessions tables.
 */

import pkg from 'pg';
import { DATABASE, ENV_VARS } from './constants/index.js';
import { error, success, info, database, warn } from '../utils/logger.js';

const { Pool } = pkg;

// ============================================================================
// DATABASE CONNECTION POOL
// ============================================================================

let pool = null;

/**
 * Initialize PostgreSQL connection pool
 */
export const initializeDatabase = async () => {
  try {
    // Validate required environment variables
    const missingVars = ENV_VARS.REQUIRED.filter(varName => !process.env[varName]);
    if (missingVars.length > 0) {
      throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
    }

    // Create connection pool
    pool = new Pool({
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || ENV_VARS.OPTIONAL.DB_PORT,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      
      // Pool configuration
      min: DATABASE.POOL.MIN,
      max: DATABASE.POOL.MAX,
      idleTimeoutMillis: DATABASE.POOL.IDLE_TIMEOUT,
      connectionTimeoutMillis: DATABASE.POOL.CONNECTION_TIMEOUT,
      
      // Additional settings
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });

    // Test connection
    const client = await pool.connect();
    const result = await client.query('SELECT NOW() as server_time, version()');
    client.release();

    success('Database connection established', {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT || ENV_VARS.OPTIONAL.DB_PORT,
      database: process.env.DB_NAME,
      serverTime: result.rows[0].server_time,
      version: result.rows[0].version.split(' ')[0]
    });

    // Initialize tables
    await initializeTables();

    return pool;
  } catch (err) {
    error('Failed to initialize database connection', { 
      error: err.message,
      code: err.code 
    });
    throw err;
  }
};

/**
 * Get database connection pool
 */
export const getPool = () => {
  if (!pool) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return pool;
};

/**
 * Execute query with error handling and logging
 */
export const executeQuery = async (query, params = [], context = 'unknown') => {
  const startTime = Date.now();
  
  try {
    const client = await pool.connect();
    
    try {
      const result = await client.query(query, params);
      const executionTime = Date.now() - startTime;
      
      database(context, 'query', result, executionTime);
      
      return result;
    } finally {
      client.release();
    }
  } catch (err) {
    const executionTime = Date.now() - startTime;
    
    error('Database query failed', {
      context,
      query: query.replace(/\$\d+/g, '?'), // Hide parameters for security
      executionTime,
      error: err.message,
      code: err.code
    });
    
    throw err;
  }
};

/**
 * Execute transaction with rollback support
 */
export const executeTransaction = async (queries) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const results = [];
    for (const { query, params, context } of queries) {
      const startTime = Date.now();
      
      try {
        const result = await client.query(query, params);
        const executionTime = Date.now() - startTime;
        
        database(context || 'transaction', 'query', result, executionTime);
        results.push(result);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
    
    await client.query('COMMIT');
    success('Transaction completed successfully', { queries: queries.length });
    
    return results;
  } catch (err) {
    error('Transaction failed and rolled back', {
      error: err.message,
      code: err.code
    });
    throw err;
  } finally {
    client.release();
  }
};

// ============================================================================
// TABLE INITIALIZATION
// ============================================================================

/**
 * Initialize database tables following Option 1 schema
 */
const initializeTables = async () => {
  try {
    info('Initializing database tables...');

    // Create usuarios table
    await createUsuariosTable();
    
    // Create user_sessions table  
    await createUserSessionsTable();
    
    // Create indexes for performance
    await createIndexes();
    
    success('Database tables initialized successfully');
  } catch (err) {
    error('Failed to initialize database tables', { error: err.message });
    throw err;
  }
};

/**
 * Create usuarios table
 */
const createUsuariosTable = async () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS ${DATABASE.TABLES.USUARIOS} (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL 
        CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
      password_hash VARCHAR(255) NOT NULL 
        CHECK (length(password_hash) >= 60),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      last_login TIMESTAMP,
      failed_login_attempts INTEGER DEFAULT 0 
        CHECK (failed_login_attempts >= 0 AND failed_login_attempts <= 10),
      locked_until TIMESTAMP NULL,
      is_active BOOLEAN DEFAULT true
    );
  `;

  await executeQuery(createTableQuery, [], 'create_usuarios_table');
  
  // Create trigger for updated_at
  const createTriggerQuery = `
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = CURRENT_TIMESTAMP;
      RETURN NEW;
    END;
    $$ language 'plpgsql';

    DROP TRIGGER IF EXISTS update_usuarios_updated_at ON ${DATABASE.TABLES.USUARIOS};
    
    CREATE TRIGGER update_usuarios_updated_at 
      BEFORE UPDATE ON ${DATABASE.TABLES.USUARIOS}
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  `;

  await executeQuery(createTriggerQuery, [], 'create_usuarios_trigger');
  
  database('CREATE', DATABASE.TABLES.USUARIOS, 'Table and trigger created');
};

/**
 * Create user_sessions table
 */
const createUserSessionsTable = async () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS ${DATABASE.TABLES.USER_SESSIONS} (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES ${DATABASE.TABLES.USUARIOS}(id) ON DELETE CASCADE,
      action VARCHAR(20) NOT NULL 
        CHECK (action IN ('login', 'logout', 'token_refresh')),
      ip_address INET,
      user_agent TEXT,
      session_token_jti VARCHAR(255) UNIQUE, -- JWT ID for token tracking
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expires_at TIMESTAMP, -- For JWT expiration tracking
      additional_info JSONB DEFAULT '{}'::jsonb
    );
  `;

  await executeQuery(createTableQuery, [], 'create_user_sessions_table');
  database('CREATE', DATABASE.TABLES.USER_SESSIONS, 'Table created');
};

/**
 * Create performance indexes
 */
const createIndexes = async () => {
  const indexes = [
    // usuarios table indexes
    `CREATE INDEX IF NOT EXISTS idx_usuarios_email ON ${DATABASE.TABLES.USUARIOS}(email);`,
    `CREATE INDEX IF NOT EXISTS idx_usuarios_active ON ${DATABASE.TABLES.USUARIOS}(is_active) WHERE is_active = true;`,
    `CREATE INDEX IF NOT EXISTS idx_usuarios_last_login ON ${DATABASE.TABLES.USUARIOS}(last_login);`,
    `CREATE INDEX IF NOT EXISTS idx_usuarios_locked_until ON ${DATABASE.TABLES.USUARIOS}(locked_until) WHERE locked_until IS NOT NULL;`,
    
    // user_sessions table indexes
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON ${DATABASE.TABLES.USER_SESSIONS}(user_id);`,
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_jti ON ${DATABASE.TABLES.USER_SESSIONS}(session_token_jti);`,
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_created_at ON ${DATABASE.TABLES.USER_SESSIONS}(created_at);`,
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_action ON ${DATABASE.TABLES.USER_SESSIONS}(action);`,
    `CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON ${DATABASE.TABLES.USER_SESSIONS}(expires_at);`
  ];

  for (const indexQuery of indexes) {
    await executeQuery(indexQuery, [], 'create_index');
  }

  info(`Created ${indexes.length} database indexes for performance optimization`);
};

// ============================================================================
// DATABASE CLEANUP UTILITIES
// ============================================================================

/**
 * Clean up expired sessions
 */
export const cleanupExpiredSessions = async () => {
  try {
    const query = `
      DELETE FROM ${DATABASE.TABLES.USER_SESSIONS} 
      WHERE expires_at IS NOT NULL 
        AND expires_at < CURRENT_TIMESTAMP - INTERVAL '7 days'
    `;
    
    const result = await executeQuery(query, [], 'cleanup_expired_sessions');
    
    if (result.rowCount > 0) {
      info(`Cleaned up ${result.rowCount} expired sessions`);
    }
    
    return result.rowCount;
  } catch (err) {
    error('Failed to cleanup expired sessions', { error: err.message });
    throw err;
  }
};

/**
 * Clean up old session logs
 */
export const cleanupOldSessionLogs = async (daysToKeep = 90) => {
  try {
    const query = `
      DELETE FROM ${DATABASE.TABLES.USER_SESSIONS} 
      WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '${daysToKeep} days'
        AND expires_at IS NULL
    `;
    
    const result = await executeQuery(query, [], 'cleanup_old_session_logs');
    
    if (result.rowCount > 0) {
      info(`Cleaned up ${result.rowCount} old session log entries`);
    }
    
    return result.rowCount;
  } catch (err) {
    error('Failed to cleanup old session logs', { error: err.message });
    throw err;
  }
};

/**
 * Reset locked accounts that have expired
 */
export const resetExpiredAccountLocks = async () => {
  try {
    const query = `
      UPDATE ${DATABASE.TABLES.USUARIOS} 
      SET locked_until = NULL, 
          failed_login_attempts = 0,
          updated_at = CURRENT_TIMESTAMP
      WHERE locked_until IS NOT NULL 
        AND locked_until < CURRENT_TIMESTAMP
    `;
    
    const result = await executeQuery(query, [], 'reset_expired_locks');
    
    if (result.rowCount > 0) {
      info(`Reset ${result.rowCount} expired account locks`);
    }
    
    return result.rowCount;
  } catch (err) {
    error('Failed to reset expired account locks', { error: err.message });
    throw err;
  }
};

// ============================================================================
// CONNECTION MANAGEMENT
// ============================================================================

/**
 * Close database connection pool
 */
export const closeDatabase = async () => {
  if (pool) {
    try {
      await pool.end();
      pool = null;
      info('Database connection pool closed');
    } catch (err) {
      error('Error closing database connection pool', { error: err.message });
      throw err;
    }
  }
};

/**
 * Test database connectivity
 */
export const testConnection = async () => {
  try {
    const result = await executeQuery(
      'SELECT NOW() as current_time, version() as pg_version', 
      [], 
      'connection_test'
    );
    
    return {
      connected: true,
      serverTime: result.rows[0].current_time,
      version: result.rows[0].pg_version
    };
  } catch (err) {
    return {
      connected: false,
      error: err.message
    };
  }
};

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  initializeDatabase,
  getPool,
  executeQuery,
  executeTransaction,
  cleanupExpiredSessions,
  cleanupOldSessionLogs,
  resetExpiredAccountLocks,
  closeDatabase,
  testConnection
};