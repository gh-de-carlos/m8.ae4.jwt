/**
 * Session Repository - M8.AE4 JWT Authentication
 * 
 * Data access layer for the user_sessions table.
 * Handles session tracking, login/logout history, and JWT token management.
 */

import { executeQuery, executeTransaction } from '../config/database.js';
import { DATABASE } from '../config/constants/index.js';
import { error, success, debug, database, info } from '../utils/logger.js';

// ============================================================================
// SESSION REPOSITORY CLASS
// ============================================================================

class SessionRepository {
  constructor() {
    this.tableName = DATABASE.TABLES.USER_SESSIONS;
  }

  // ============================================================================
  // CREATE OPERATIONS
  // ============================================================================

  /**
   * Create a new session record (login event)
   */
  async createSession(sessionData) {
    try {
      const {
        user_id,
        action = 'login',
        ip_address = null,
        user_agent = null,
        session_token_jti = null,
        expires_at = null,
        additional_info = {}
      } = sessionData;

      // Validate required fields
      if (!user_id) {
        throw new Error('User ID is required for session creation');
      }

      if (!['login', 'logout', 'token_refresh'].includes(action)) {
        throw new Error('Invalid session action');
      }

      const query = `
        INSERT INTO ${this.tableName} 
        (user_id, action, ip_address, user_agent, session_token_jti, expires_at, additional_info)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING 
          id,
          user_id,
          action,
          ip_address,
          user_agent,
          session_token_jti,
          created_at,
          expires_at,
          additional_info
      `;

      const params = [
        user_id,
        action,
        ip_address,
        user_agent,
        session_token_jti,
        expires_at,
        JSON.stringify(additional_info)
      ];

      const result = await executeQuery(query, params, 'create_session');

      if (result.rows.length === 0) {
        throw new Error('Failed to create session - no data returned');
      }

      const session = result.rows[0];
      
      success('Session created successfully', {
        sessionId: session.id,
        userId: session.user_id,
        action: session.action,
        jti: session.session_token_jti
      });

      return session;

    } catch (err) {
      error('Failed to create session', {
        error: err.message,
        code: err.code,
        userId: sessionData?.user_id,
        action: sessionData?.action
      });
      throw err;
    }
  }

  /**
   * Log user login event with JWT token info
   */
  async logLogin(userId, tokenInfo, requestInfo = {}) {
    try {
      const sessionData = {
        user_id: userId,
        action: 'login',
        ip_address: requestInfo.ip || null,
        user_agent: requestInfo.userAgent || null,
        session_token_jti: tokenInfo.jti,
        expires_at: new Date(tokenInfo.expiresAt * 1000).toISOString(),
        additional_info: {
          tokenExpiresIn: tokenInfo.expiresIn,
          loginTimestamp: new Date().toISOString(),
          ...(requestInfo.additionalInfo || {})
        }
      };

      return await this.createSession(sessionData);

    } catch (err) {
      error('Failed to log login event', {
        error: err.message,
        userId,
        jti: tokenInfo?.jti
      });
      throw err;
    }
  }

  /**
   * Log user logout event
   */
  async logLogout(userId, jti, requestInfo = {}) {
    try {
      const sessionData = {
        user_id: userId,
        action: 'logout',
        ip_address: requestInfo.ip || null,
        user_agent: requestInfo.userAgent || null,
        session_token_jti: jti,
        additional_info: {
          logoutTimestamp: new Date().toISOString(),
          logoutType: requestInfo.logoutType || 'manual',
          ...(requestInfo.additionalInfo || {})
        }
      };

      return await this.createSession(sessionData);

    } catch (err) {
      error('Failed to log logout event', {
        error: err.message,
        userId,
        jti
      });
      throw err;
    }
  }

  /**
   * Log token refresh event
   */
  async logTokenRefresh(userId, oldJti, newTokenInfo, requestInfo = {}) {
    try {
      const sessionData = {
        user_id: userId,
        action: 'token_refresh',
        ip_address: requestInfo.ip || null,
        user_agent: requestInfo.userAgent || null,
        session_token_jti: newTokenInfo.jti,
        expires_at: new Date(newTokenInfo.expiresAt * 1000).toISOString(),
        additional_info: {
          oldJti: oldJti,
          newJti: newTokenInfo.jti,
          refreshTimestamp: new Date().toISOString(),
          newExpiresIn: newTokenInfo.expiresIn,
          ...(requestInfo.additionalInfo || {})
        }
      };

      return await this.createSession(sessionData);

    } catch (err) {
      error('Failed to log token refresh event', {
        error: err.message,
        userId,
        oldJti,
        newJti: newTokenInfo?.jti
      });
      throw err;
    }
  }

  // ============================================================================
  // READ OPERATIONS
  // ============================================================================

  /**
   * Find session by JWT ID
   */
  async findByJwtId(jti) {
    try {
      if (!jti) {
        throw new Error('JWT ID is required');
      }

      const query = `
        SELECT 
          id,
          user_id,
          action,
          ip_address,
          user_agent,
          session_token_jti,
          created_at,
          expires_at,
          additional_info
        FROM ${this.tableName}
        WHERE session_token_jti = $1
        ORDER BY created_at DESC
        LIMIT 1
      `;

      const result = await executeQuery(query, [jti], 'find_session_by_jti');
      
      if (result.rows.length === 0) {
        debug('Session not found by JWT ID', { jti });
        return null;
      }

      const session = result.rows[0];
      
      debug('Session found by JWT ID', {
        sessionId: session.id,
        userId: session.user_id,
        action: session.action,
        jti: session.session_token_jti
      });

      return session;

    } catch (err) {
      error('Failed to find session by JWT ID', {
        error: err.message,
        jti
      });
      throw err;
    }
  }

  /**
   * Get user session history
   */
  async getUserSessions(userId, options = {}) {
    try {
      const {
        limit = 50,
        offset = 0,
        action = null,
        fromDate = null,
        toDate = null,
        includeExpired = true
      } = options;

      let whereClause = 'WHERE user_id = $1';
      const params = [userId];
      let paramCount = 1;

      // Filter by action
      if (action) {
        paramCount++;
        whereClause += ` AND action = $${paramCount}`;
        params.push(action);
      }

      // Filter by date range
      if (fromDate) {
        paramCount++;
        whereClause += ` AND created_at >= $${paramCount}`;
        params.push(fromDate);
      }

      if (toDate) {
        paramCount++;
        whereClause += ` AND created_at <= $${paramCount}`;
        params.push(toDate);
      }

      // Filter expired sessions
      if (!includeExpired) {
        whereClause += ' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)';
      }

      const query = `
        SELECT 
          id,
          user_id,
          action,
          ip_address,
          user_agent,
          session_token_jti,
          created_at,
          expires_at,
          additional_info
        FROM ${this.tableName}
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
      `;

      params.push(limit, offset);

      const result = await executeQuery(query, params, 'get_user_sessions');
      
      debug('User sessions retrieved', {
        userId,
        count: result.rows.length,
        limit,
        offset
      });

      return result.rows;

    } catch (err) {
      error('Failed to get user sessions', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Get active sessions for a user
   */
  async getActiveSessions(userId) {
    try {
      const query = `
        SELECT DISTINCT ON (session_token_jti)
          id,
          user_id,
          action,
          ip_address,
          user_agent,
          session_token_jti,
          created_at,
          expires_at,
          additional_info
        FROM ${this.tableName}
        WHERE user_id = $1 
          AND session_token_jti IS NOT NULL
          AND expires_at > CURRENT_TIMESTAMP
          AND action != 'logout'
        ORDER BY session_token_jti, created_at DESC
      `;

      const result = await executeQuery(query, [userId], 'get_active_sessions');
      
      debug('Active sessions retrieved', {
        userId,
        activeSessions: result.rows.length
      });

      return result.rows;

    } catch (err) {
      error('Failed to get active sessions', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Check if JWT token is valid and not logged out
   */
  async isTokenValid(jti) {
    try {
      const query = `
        SELECT 
          s1.action as last_action,
          s1.expires_at,
          s1.user_id,
          s1.created_at as last_activity
        FROM ${this.tableName} s1
        WHERE s1.session_token_jti = $1
          AND s1.id = (
            SELECT MAX(id) FROM ${this.tableName} s2 
            WHERE s2.session_token_jti = $1
          )
      `;

      const result = await executeQuery(query, [jti], 'check_token_validity');
      
      if (result.rows.length === 0) {
        return { isValid: false, reason: 'token_not_found' };
      }

      const session = result.rows[0];
      
      // Check if token was logged out
      if (session.last_action === 'logout') {
        return { isValid: false, reason: 'logged_out' };
      }

      // Check if token is expired
      if (session.expires_at && new Date(session.expires_at) <= new Date()) {
        return { isValid: false, reason: 'expired' };
      }

      debug('Token validity checked', {
        jti,
        isValid: true,
        userId: session.user_id,
        lastAction: session.last_action
      });

      return { 
        isValid: true, 
        userId: session.user_id,
        lastAction: session.last_action,
        expiresAt: session.expires_at
      };

    } catch (err) {
      error('Failed to check token validity', {
        error: err.message,
        jti
      });
      throw err;
    }
  }

  // ============================================================================
  // UPDATE OPERATIONS
  // ============================================================================

  /**
   * Mark all user sessions as logged out
   */
  async logoutAllUserSessions(userId, requestInfo = {}) {
    try {
      // First, get all active sessions for the user
      const activeSessions = await this.getActiveSessions(userId);
      
      if (activeSessions.length === 0) {
        info('No active sessions found for user logout', { userId });
        return [];
      }

      const logoutPromises = activeSessions.map(session => 
        this.logLogout(userId, session.session_token_jti, {
          ...requestInfo,
          logoutType: 'logout_all',
          additionalInfo: {
            ...requestInfo.additionalInfo,
            originalSessionId: session.id
          }
        })
      );

      const logoutResults = await Promise.all(logoutPromises);
      
      success('All user sessions logged out', {
        userId,
        sessionsLoggedOut: logoutResults.length
      });

      return logoutResults;

    } catch (err) {
      error('Failed to logout all user sessions', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  // ============================================================================
  // DELETE OPERATIONS
  // ============================================================================

  /**
   * Delete expired session records
   */
  async deleteExpiredSessions(daysOld = 30) {
    try {
      const query = `
        DELETE FROM ${this.tableName}
        WHERE expires_at IS NOT NULL 
          AND expires_at < CURRENT_TIMESTAMP - INTERVAL '${daysOld} days'
      `;

      const result = await executeQuery(query, [], 'delete_expired_sessions');
      
      if (result.rowCount > 0) {
        info(`Deleted ${result.rowCount} expired session records`);
      }

      return result.rowCount;

    } catch (err) {
      error('Failed to delete expired sessions', {
        error: err.message,
        daysOld
      });
      throw err;
    }
  }

  /**
   * Delete old session logs (keep recent history)
   */
  async deleteOldSessionLogs(daysToKeep = 90) {
    try {
      const query = `
        DELETE FROM ${this.tableName}
        WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '${daysToKeep} days'
          AND expires_at IS NULL
      `;

      const result = await executeQuery(query, [], 'delete_old_session_logs');
      
      if (result.rowCount > 0) {
        info(`Deleted ${result.rowCount} old session log records`);
      }

      return result.rowCount;

    } catch (err) {
      error('Failed to delete old session logs', {
        error: err.message,
        daysToKeep
      });
      throw err;
    }
  }

  /**
   * Delete all sessions for a user (when user is deleted)
   */
  async deleteUserSessions(userId) {
    try {
      const query = `
        DELETE FROM ${this.tableName}
        WHERE user_id = $1
      `;

      const result = await executeQuery(query, [userId], 'delete_user_sessions');
      
      success(`Deleted ${result.rowCount} session records for user`, { userId });

      return result.rowCount;

    } catch (err) {
      error('Failed to delete user sessions', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  // ============================================================================
  // ANALYTICS AND REPORTING
  // ============================================================================

  /**
   * Get session statistics
   */
  async getSessionStats(fromDate = null, toDate = null) {
    try {
      let whereClause = '';
      const params = [];
      let paramCount = 0;

      if (fromDate || toDate) {
        const conditions = [];
        
        if (fromDate) {
          paramCount++;
          conditions.push(`created_at >= $${paramCount}`);
          params.push(fromDate);
        }
        
        if (toDate) {
          paramCount++;
          conditions.push(`created_at <= $${paramCount}`);
          params.push(toDate);
        }
        
        whereClause = 'WHERE ' + conditions.join(' AND ');
      }

      const query = `
        SELECT 
          COUNT(*) as total_sessions,
          COUNT(*) FILTER (WHERE action = 'login') as login_count,
          COUNT(*) FILTER (WHERE action = 'logout') as logout_count,
          COUNT(*) FILTER (WHERE action = 'token_refresh') as refresh_count,
          COUNT(DISTINCT user_id) as unique_users,
          COUNT(DISTINCT session_token_jti) FILTER (WHERE session_token_jti IS NOT NULL) as unique_tokens,
          COUNT(*) FILTER (WHERE expires_at > CURRENT_TIMESTAMP) as active_sessions,
          COUNT(*) FILTER (WHERE expires_at <= CURRENT_TIMESTAMP) as expired_sessions
        FROM ${this.tableName}
        ${whereClause}
      `;

      const result = await executeQuery(query, params, 'get_session_stats');
      
      return result.rows[0];

    } catch (err) {
      error('Failed to get session statistics', {
        error: err.message,
        fromDate,
        toDate
      });
      throw err;
    }
  }

  /**
   * Get user login frequency
   */
  async getUserLoginFrequency(userId, days = 30) {
    try {
      const query = `
        SELECT 
          DATE(created_at) as login_date,
          COUNT(*) FILTER (WHERE action = 'login') as login_count
        FROM ${this.tableName}
        WHERE user_id = $1
          AND action = 'login'
          AND created_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY DATE(created_at)
        ORDER BY login_date DESC
      `;

      const result = await executeQuery(query, [userId], 'get_user_login_frequency');
      
      return result.rows;

    } catch (err) {
      error('Failed to get user login frequency', {
        error: err.message,
        userId,
        days
      });
      throw err;
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

const sessionRepository = new SessionRepository();

// ============================================================================
// EXPORTS
// ============================================================================

export default sessionRepository;
export { SessionRepository };