/**
 * User Repository - M8.AE4 JWT Authentication
 * 
 * Data access layer for the usuarios table.
 * Handles all database CRUD operations related to user management.
 */

import { executeQuery, executeTransaction } from '../config/database.js';
import { DATABASE, VALIDATION, MESSAGES } from '../config/constants/index.js';
import { error, success, debug, database, warn } from '../utils/logger.js';

// ============================================================================
// USER REPOSITORY CLASS
// ============================================================================

class UserRepository {
  constructor() {
    this.tableName = DATABASE.TABLES.USUARIOS;
  }

  // ============================================================================
  // CREATE OPERATIONS
  // ============================================================================

  /**
   * Create a new user in the database
   */
  async createUser(userData) {
    try {
      const { email, password_hash } = userData;
      
      // Validate required fields
      if (!email || !password_hash) {
        throw new Error('Email and password hash are required');
      }

      // Validate email format
      if (!VALIDATION.EMAIL.REGEX.test(email)) {
        throw new Error(MESSAGES.ERROR.INVALID_EMAIL);
      }

      const query = `
        INSERT INTO ${this.tableName} (email, password_hash)
        VALUES ($1, $2)
        RETURNING 
          id, 
          email, 
          created_at, 
          updated_at, 
          last_login, 
          failed_login_attempts, 
          locked_until, 
          is_active
      `;

      const params = [email.toLowerCase().trim(), password_hash];
      const result = await executeQuery(query, params, 'create_user');

      if (result.rows.length === 0) {
        throw new Error('Failed to create user - no data returned');
      }

      const user = result.rows[0];
      
      success('User created successfully', {
        userId: user.id,
        email: user.email
      });

      return user;

    } catch (err) {
      // Handle unique constraint violation (duplicate email)
      if (err.code === '23505' && err.constraint === 'usuarios_email_key') {
        const duplicateError = new Error(MESSAGES.ERROR.EMAIL_ALREADY_EXISTS);
        duplicateError.code = 'DUPLICATE_EMAIL';
        throw duplicateError;
      }

      error('Failed to create user', {
        error: err.message,
        code: err.code,
        email: userData?.email
      });
      
      throw err;
    }
  }

  // ============================================================================
  // READ OPERATIONS
  // ============================================================================

  /**
   * Find user by ID
   */
  async findById(userId) {
    try {
      const query = `
        SELECT 
          id, 
          email, 
          password_hash,
          created_at, 
          updated_at, 
          last_login, 
          failed_login_attempts, 
          locked_until, 
          is_active
        FROM ${this.tableName}
        WHERE id = $1
      `;

      const result = await executeQuery(query, [userId], 'find_user_by_id');
      
      if (result.rows.length === 0) {
        debug('User not found by ID', { userId });
        return null;
      }

      const user = result.rows[0];
      
      debug('User found by ID', {
        userId: user.id,
        email: user.email,
        isActive: user.is_active
      });

      return user;

    } catch (err) {
      error('Failed to find user by ID', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Find user by email
   */
  async findByEmail(email) {
    try {
      if (!email || typeof email !== 'string') {
        throw new Error('Valid email is required');
      }

      const normalizedEmail = email.toLowerCase().trim();

      const query = `
        SELECT 
          id, 
          email, 
          password_hash,
          created_at, 
          updated_at, 
          last_login, 
          failed_login_attempts, 
          locked_until, 
          is_active
        FROM ${this.tableName}
        WHERE email = $1
      `;

      const result = await executeQuery(query, [normalizedEmail], 'find_user_by_email');
      
      if (result.rows.length === 0) {
        debug('User not found by email', { email: normalizedEmail });
        return null;
      }

      const user = result.rows[0];
      
      debug('User found by email', {
        userId: user.id,
        email: user.email,
        isActive: user.is_active,
        failedAttempts: user.failed_login_attempts,
        isLocked: user.locked_until ? new Date(user.locked_until) > new Date() : false
      });

      return user;

    } catch (err) {
      error('Failed to find user by email', {
        error: err.message,
        email
      });
      throw err;
    }
  }

  /**
   * Find user by email for authentication (includes security checks)
   */
  async findByEmailForAuth(email) {
    try {
      const user = await this.findByEmail(email);
      
      if (!user) {
        return { user: null, canAttemptLogin: false, reason: 'user_not_found' };
      }

      // Check if account is active
      if (!user.is_active) {
        return { 
          user, 
          canAttemptLogin: false, 
          reason: 'account_disabled' 
        };
      }

      // Check if account is locked
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        const lockExpiry = new Date(user.locked_until);
        return { 
          user, 
          canAttemptLogin: false, 
          reason: 'account_locked',
          lockedUntil: lockExpiry
        };
      }

      return { 
        user, 
        canAttemptLogin: true, 
        reason: 'ok' 
      };

    } catch (err) {
      error('Failed to find user for authentication', {
        error: err.message,
        email
      });
      throw err;
    }
  }

  /**
   * Get user profile (without sensitive information)
   */
  async getUserProfile(userId) {
    try {
      const query = `
        SELECT 
          id, 
          email, 
          created_at, 
          updated_at, 
          last_login, 
          is_active
        FROM ${this.tableName}
        WHERE id = $1 AND is_active = true
      `;

      const result = await executeQuery(query, [userId], 'get_user_profile');
      
      if (result.rows.length === 0) {
        return null;
      }

      const profile = result.rows[0];
      
      debug('User profile retrieved', {
        userId: profile.id,
        email: profile.email
      });

      return profile;

    } catch (err) {
      error('Failed to get user profile', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  // ============================================================================
  // UPDATE OPERATIONS
  // ============================================================================

  /**
   * Update user's last login timestamp
   */
  async updateLastLogin(userId, loginTimestamp = null) {
    try {
      const timestamp = loginTimestamp || new Date().toISOString();

      const query = `
        UPDATE ${this.tableName}
        SET 
          last_login = $1,
          updated_at = CURRENT_TIMESTAMP,
          failed_login_attempts = 0,
          locked_until = NULL
        WHERE id = $2
        RETURNING last_login, updated_at
      `;

      const result = await executeQuery(query, [timestamp, userId], 'update_last_login');

      if (result.rows.length === 0) {
        throw new Error('User not found or update failed');
      }

      success('User last login updated', {
        userId,
        lastLogin: result.rows[0].last_login
      });

      return result.rows[0];

    } catch (err) {
      error('Failed to update last login', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Increment failed login attempts and potentially lock account
   */
  async incrementFailedLoginAttempts(userId) {
    try {
      const maxAttempts = 5;
      const lockDurationMinutes = 15;

      const query = `
        UPDATE ${this.tableName}
        SET 
          failed_login_attempts = failed_login_attempts + 1,
          locked_until = CASE 
            WHEN failed_login_attempts + 1 >= $2 THEN 
              CURRENT_TIMESTAMP + INTERVAL '${lockDurationMinutes} minutes'
            ELSE locked_until
          END,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING failed_login_attempts, locked_until
      `;

      const result = await executeQuery(
        query, 
        [userId, maxAttempts], 
        'increment_failed_login_attempts'
      );

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      const { failed_login_attempts, locked_until } = result.rows[0];
      const isLocked = locked_until && new Date(locked_until) > new Date();

      if (isLocked) {
        warn('Account locked due to failed login attempts', {
          userId,
          failedAttempts: failed_login_attempts,
          lockedUntil: locked_until
        });
      } else {
        warn('Failed login attempt recorded', {
          userId,
          failedAttempts: failed_login_attempts,
          attemptsRemaining: maxAttempts - failed_login_attempts
        });
      }

      return {
        failedAttempts: failed_login_attempts,
        isLocked,
        lockedUntil: locked_until
      };

    } catch (err) {
      error('Failed to increment failed login attempts', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Reset failed login attempts (after successful login)
   */
  async resetFailedLoginAttempts(userId) {
    try {
      const query = `
        UPDATE ${this.tableName}
        SET 
          failed_login_attempts = 0,
          locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING failed_login_attempts, locked_until
      `;

      const result = await executeQuery(query, [userId], 'reset_failed_login_attempts');

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      debug('Failed login attempts reset', { userId });

      return result.rows[0];

    } catch (err) {
      error('Failed to reset failed login attempts', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Update user password hash
   */
  async updatePassword(userId, newPasswordHash) {
    try {
      if (!newPasswordHash || newPasswordHash.length < 60) {
        throw new Error('Invalid password hash provided');
      }

      const query = `
        UPDATE ${this.tableName}
        SET 
          password_hash = $1,
          updated_at = CURRENT_TIMESTAMP,
          failed_login_attempts = 0,
          locked_until = NULL
        WHERE id = $2 AND is_active = true
        RETURNING id, email, updated_at
      `;

      const result = await executeQuery(query, [newPasswordHash, userId], 'update_password');

      if (result.rows.length === 0) {
        throw new Error('User not found or inactive');
      }

      success('User password updated', {
        userId,
        email: result.rows[0].email
      });

      return result.rows[0];

    } catch (err) {
      error('Failed to update user password', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Activate or deactivate user account
   */
  async updateAccountStatus(userId, isActive) {
    try {
      const query = `
        UPDATE ${this.tableName}
        SET 
          is_active = $1,
          updated_at = CURRENT_TIMESTAMP,
          failed_login_attempts = CASE WHEN $1 = false THEN 0 ELSE failed_login_attempts END,
          locked_until = CASE WHEN $1 = false THEN NULL ELSE locked_until END
        WHERE id = $2
        RETURNING id, email, is_active, updated_at
      `;

      const result = await executeQuery(query, [isActive, userId], 'update_account_status');

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      success('User account status updated', {
        userId,
        email: result.rows[0].email,
        isActive
      });

      return result.rows[0];

    } catch (err) {
      error('Failed to update account status', {
        error: err.message,
        userId,
        isActive
      });
      throw err;
    }
  }

  // ============================================================================
  // DELETE OPERATIONS
  // ============================================================================

  /**
   * Soft delete user (deactivate account)
   */
  async softDeleteUser(userId) {
    try {
      return await this.updateAccountStatus(userId, false);
    } catch (err) {
      error('Failed to soft delete user', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  /**
   * Hard delete user (permanent removal) - USE WITH CAUTION
   */
  async hardDeleteUser(userId) {
    try {
      // This will cascade delete related sessions due to foreign key constraints
      const query = `
        DELETE FROM ${this.tableName}
        WHERE id = $1
        RETURNING id, email
      `;

      const result = await executeQuery(query, [userId], 'hard_delete_user');

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      warn('User permanently deleted from database', {
        userId,
        email: result.rows[0].email,
        warning: 'This action cannot be undone'
      });

      return result.rows[0];

    } catch (err) {
      error('Failed to hard delete user', {
        error: err.message,
        userId
      });
      throw err;
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Check if email exists in the database
   */
  async emailExists(email) {
    try {
      const normalizedEmail = email.toLowerCase().trim();

      const query = `
        SELECT EXISTS(
          SELECT 1 FROM ${this.tableName} 
          WHERE email = $1
        ) as exists
      `;

      const result = await executeQuery(query, [normalizedEmail], 'check_email_exists');
      
      return result.rows[0].exists;

    } catch (err) {
      error('Failed to check email existence', {
        error: err.message,
        email
      });
      throw err;
    }
  }

  /**
   * Get user statistics
   */
  async getUserStats() {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_users,
          COUNT(*) FILTER (WHERE is_active = true) as active_users,
          COUNT(*) FILTER (WHERE is_active = false) as inactive_users,
          COUNT(*) FILTER (WHERE locked_until > CURRENT_TIMESTAMP) as locked_users,
          COUNT(*) FILTER (WHERE last_login IS NOT NULL) as users_with_login,
          COUNT(*) FILTER (WHERE failed_login_attempts > 0) as users_with_failed_attempts
        FROM ${this.tableName}
      `;

      const result = await executeQuery(query, [], 'get_user_stats');
      
      return result.rows[0];

    } catch (err) {
      error('Failed to get user statistics', {
        error: err.message
      });
      throw err;
    }
  }

  /**
   * Cleanup expired account locks
   */
  async cleanupExpiredLocks() {
    try {
      const query = `
        UPDATE ${this.tableName}
        SET 
          locked_until = NULL,
          failed_login_attempts = 0,
          updated_at = CURRENT_TIMESTAMP
        WHERE locked_until IS NOT NULL 
          AND locked_until < CURRENT_TIMESTAMP
      `;

      const result = await executeQuery(query, [], 'cleanup_expired_locks');

      if (result.rowCount > 0) {
        success(`Cleaned up ${result.rowCount} expired account locks`);
      }

      return result.rowCount;

    } catch (err) {
      error('Failed to cleanup expired locks', {
        error: err.message
      });
      throw err;
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

const userRepository = new UserRepository();

// ============================================================================
// EXPORTS
// ============================================================================

export default userRepository;
export { UserRepository };