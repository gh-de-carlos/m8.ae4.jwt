/**
 * User Controller - M8.AE4 JWT Authentication
 * 
 * Handles protected user profile endpoints and user management.
 * All endpoints require valid JWT authentication.
 */

import userRepository from '../repositories/UserRepository.js';
import sessionRepository from '../repositories/SessionRepository.js';
import { HTTP_STATUS, MESSAGES } from '../config/constants/index.js';
import { error, success, debug, info } from '../utils/logger.js';
import { getRequestInfo } from '../middleware/authenticateJWT.js';

// ============================================================================
// USER PROFILE
// ============================================================================

/**
 * Get user profile information
 * GET /user/profile
 */
export const getProfile = async (req, res) => {
  try {
    const startTime = Date.now();
    const requestInfo = getRequestInfo(req);

    // User information is already attached by JWT middleware
    if (!req.user) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        error: MESSAGES.ERROR.TOKEN_MISSING,
        timestamp: new Date().toISOString()
      });
    }

    const userId = req.user.id;

    // Get complete user profile from database
    const userProfile = await userRepository.getUserProfile(userId);

    if (!userProfile) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        error: MESSAGES.ERROR.USER_NOT_FOUND,
        timestamp: new Date().toISOString()
      });
    }

    // Get user session statistics
    const activeSessions = await sessionRepository.getActiveSessions(userId);
    const recentSessions = await sessionRepository.getUserSessions(userId, {
      limit: 5,
      action: 'login'
    });

    // Log profile access
    const executionTime = Date.now() - startTime;
    
    debug('User profile accessed', {
      userId: userProfile.id,
      email: userProfile.email,
      executionTime: `${executionTime}ms`,
      ...requestInfo
    });

    // Return profile information
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: MESSAGES.SUCCESS.PROFILE_RETRIEVED,
      data: {
        user: {
          id: userProfile.id,
          email: userProfile.email,
          createdAt: userProfile.created_at,
          updatedAt: userProfile.updated_at,
          lastLogin: userProfile.last_login,
          isActive: userProfile.is_active
        },
        currentSession: {
          jti: req.token?.jti,
          issuedAt: req.token ? new Date(req.token.issuedAt * 1000).toISOString() : null,
          expiresAt: req.token ? new Date(req.token.expiresAt * 1000).toISOString() : null,
          lastAction: req.session?.lastAction
        },
        sessionInfo: {
          activeSessions: activeSessions.length,
          recentLogins: recentSessions.length
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Failed to get user profile', {
      error: err.message,
      stack: err.stack,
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
// USER SESSIONS
// ============================================================================

/**
 * Get user's session history
 * GET /user/sessions
 */
export const getSessions = async (req, res) => {
  try {
    const userId = req.user.id;
    const requestInfo = getRequestInfo(req);

    // Parse query parameters
    const {
      limit = 20,
      offset = 0,
      action = null,
      days = 30
    } = req.query;

    // Validate parameters
    const parsedLimit = Math.min(parseInt(limit) || 20, 100); // Max 100 records
    const parsedOffset = parseInt(offset) || 0;
    const parsedDays = Math.min(parseInt(days) || 30, 365); // Max 1 year

    // Calculate date range
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - parsedDays);

    // Get session history
    const sessions = await sessionRepository.getUserSessions(userId, {
      limit: parsedLimit,
      offset: parsedOffset,
      action: action || null,
      fromDate: fromDate.toISOString(),
      includeExpired: true
    });

    // Get active sessions
    const activeSessions = await sessionRepository.getActiveSessions(userId);

    // Get session statistics
    const sessionStats = await sessionRepository.getSessionStats(
      fromDate.toISOString(),
      new Date().toISOString()
    );

    debug('User sessions retrieved', {
      userId,
      sessionsReturned: sessions.length,
      activeSessions: activeSessions.length,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Session history retrieved successfully',
      data: {
        sessions: sessions.map(session => ({
          id: session.id,
          action: session.action,
          createdAt: session.created_at,
          expiresAt: session.expires_at,
          ipAddress: session.ip_address,
          userAgent: session.user_agent,
          additionalInfo: session.additional_info
        })),
        activeSessions: activeSessions.map(session => ({
          jti: session.session_token_jti,
          createdAt: session.created_at,
          expiresAt: session.expires_at,
          ipAddress: session.ip_address,
          isCurrent: session.session_token_jti === req.token?.jti
        })),
        pagination: {
          limit: parsedLimit,
          offset: parsedOffset,
          total: sessions.length,
          hasMore: sessions.length === parsedLimit
        },
        statistics: {
          totalSessions: sessionStats.total_sessions,
          loginCount: sessionStats.login_count,
          logoutCount: sessionStats.logout_count,
          refreshCount: sessionStats.refresh_count,
          activeSessions: activeSessions.length,
          periodDays: parsedDays
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Failed to get user sessions', {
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
// ACTIVE SESSIONS MANAGEMENT
// ============================================================================

/**
 * Get user's active sessions
 * GET /user/active-sessions
 */
export const getActiveSessions = async (req, res) => {
  try {
    const userId = req.user.id;
    const requestInfo = getRequestInfo(req);

    // Get active sessions
    const activeSessions = await sessionRepository.getActiveSessions(userId);

    debug('Active sessions retrieved', {
      userId,
      activeSessions: activeSessions.length,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Active sessions retrieved successfully',
      data: {
        activeSessions: activeSessions.map(session => ({
          jti: session.session_token_jti,
          createdAt: session.created_at,
          expiresAt: session.expires_at,
          ipAddress: session.ip_address,
          userAgent: session.user_agent,
          isCurrent: session.session_token_jti === req.token?.jti,
          additionalInfo: {
            loginTimestamp: session.additional_info?.loginTimestamp,
            tokenExpiresIn: session.additional_info?.tokenExpiresIn
          }
        })),
        currentSession: {
          jti: req.token?.jti,
          issuedAt: req.token ? new Date(req.token.issuedAt * 1000).toISOString() : null,
          expiresAt: req.token ? new Date(req.token.expiresAt * 1000).toISOString() : null
        },
        summary: {
          totalActiveSessions: activeSessions.length,
          otherSessions: activeSessions.filter(s => s.session_token_jti !== req.token?.jti).length
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Failed to get active sessions', {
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
// USER STATISTICS
// ============================================================================

/**
 * Get user account statistics
 * GET /user/stats
 */
export const getUserStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const requestInfo = getRequestInfo(req);

    // Get user profile
    const userProfile = await userRepository.getUserProfile(userId);
    
    if (!userProfile) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        success: false,
        error: MESSAGES.ERROR.USER_NOT_FOUND,
        timestamp: new Date().toISOString()
      });
    }

    // Get login frequency for last 30 days
    const loginFrequency = await sessionRepository.getUserLoginFrequency(userId, 30);

    // Get session statistics for last 90 days
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 90);
    
    const sessionStats = await sessionRepository.getSessionStats(
      fromDate.toISOString(),
      new Date().toISOString()
    );

    // Get active sessions
    const activeSessions = await sessionRepository.getActiveSessions(userId);

    // Calculate account age
    const accountAge = Math.floor(
      (new Date() - new Date(userProfile.created_at)) / (1000 * 60 * 60 * 24)
    );

    debug('User statistics retrieved', {
      userId,
      accountAge,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'User statistics retrieved successfully',
      data: {
        account: {
          id: userProfile.id,
          email: userProfile.email,
          createdAt: userProfile.created_at,
          accountAgeDays: accountAge,
          lastLogin: userProfile.last_login,
          isActive: userProfile.is_active
        },
        sessionActivity: {
          totalSessions: sessionStats.total_sessions,
          loginCount: sessionStats.login_count,
          logoutCount: sessionStats.logout_count,
          refreshCount: sessionStats.refresh_count,
          activeSessions: activeSessions.length,
          last30DaysActivity: loginFrequency.length
        },
        loginFrequency: loginFrequency.map(day => ({
          date: day.login_date,
          loginCount: parseInt(day.login_count)
        })),
        currentSession: {
          jti: req.token?.jti,
          issuedAt: req.token ? new Date(req.token.issuedAt * 1000).toISOString() : null,
          expiresAt: req.token ? new Date(req.token.expiresAt * 1000).toISOString() : null,
          timeUntilExpiry: req.token ? 
            Math.floor((req.token.expiresAt - Date.now() / 1000) / 60) + ' minutes' : null
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Failed to get user statistics', {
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
// ACCOUNT MANAGEMENT
// ============================================================================

/**
 * Update user profile (basic information)
 * PUT /user/profile
 */
export const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const requestInfo = getRequestInfo(req);

    // For this basic implementation, we don't have additional profile fields
    // This endpoint is prepared for future extensions like first_name, last_name, etc.
    
    info('Profile update attempted (no updateable fields in current implementation)', {
      userId,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Profile update not implemented yet',
      data: {
        note: 'This endpoint is reserved for future profile field updates',
        currentProfile: {
          id: req.user.id,
          email: req.user.email,
          lastLogin: req.user.lastLogin
        }
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Profile update error', {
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

/**
 * Deactivate user account (soft delete)
 * DELETE /user/account
 */
export const deactivateAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const email = req.user.email;
    const requestInfo = getRequestInfo(req);

    // Soft delete user account
    await userRepository.softDeleteUser(userId);

    // Log out all user sessions
    await sessionRepository.logoutAllUserSessions(userId, {
      ...requestInfo,
      logoutType: 'account_deactivated'
    });

    success('User account deactivated', {
      userId,
      email,
      ...requestInfo
    });

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Account deactivated successfully',
      data: {
        deactivatedAt: new Date().toISOString(),
        note: 'All active sessions have been terminated'
      },
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    error('Account deactivation failed', {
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
  getProfile,
  getSessions,
  getActiveSessions,
  getUserStats,
  updateProfile,
  deactivateAccount
};