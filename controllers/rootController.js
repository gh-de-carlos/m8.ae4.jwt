/**
 * Root Controller - M8.AE4 JWT Authentication
 * 
 * Handles welcome, health check, and API documentation endpoints.
 * Provides system information and API usage instructions.
 */

import { getServerHealth } from '../config/serverConfig.js';
import { HTTP_STATUS, MESSAGES } from '../config/constants/index.js';
import { info, debug } from '../utils/logger.js';

// ============================================================================
// WELCOME ENDPOINT
// ============================================================================

/**
 * Welcome endpoint with API overview
 * GET /
 */
export const welcome = async (req, res) => {
  try {
    const requestInfo = {
      ip: getClientIp(req),
      userAgent: req.headers['user-agent'],
      timestamp: new Date().toISOString()
    };

    debug('Welcome endpoint accessed', requestInfo);

    const welcomeMessage = {
      ...MESSAGES.API.WELCOME,
      endpoints: {
        ...MESSAGES.API.WELCOME.endpoints,
        documentation: '/api'
      }
    };

    res.status(HTTP_STATUS.OK).json({
      success: true,
      ...welcomeMessage,
      server: {
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version
      }
    });

  } catch (err) {
    console.error('Welcome endpoint error:', err);
    
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'Welcome endpoint error',
      timestamp: new Date().toISOString()
    });
  }
};

// ============================================================================
// HEALTH CHECK ENDPOINT
// ============================================================================

/**
 * Health check endpoint
 * GET /health
 */
export const healthCheck = async (req, res) => {
  try {
    const health = await getServerHealth();
    
    const statusCode = health.status === 'healthy' 
      ? HTTP_STATUS.OK 
      : HTTP_STATUS.SERVICE_UNAVAILABLE;

    // Add API-specific health information
    const apiHealth = {
      ...health,
      api: {
        status: 'operational',
        version: '1.0.0',
        endpoints: {
          auth: '/auth/*',
          user: '/user/*',
          system: '/, /health, /api'
        }
      }
    };

    debug('Health check performed', {
      status: health.status,
      ip: getClientIp(req)
    });

    res.status(statusCode).json(apiHealth);

  } catch (err) {
    console.error('Health check error:', err);
    
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
      api: {
        status: 'error',
        version: '1.0.0'
      }
    });
  }
};

// ============================================================================
// API DOCUMENTATION ENDPOINT
// ============================================================================

/**
 * API documentation endpoint
 * GET /api
 */
export const getApiDocumentation = async (req, res) => {
  try {
    debug('API documentation accessed', {
      ip: getClientIp(req),
      userAgent: req.headers['user-agent']
    });

    const apiDoc = {
      success: true,
      api: {
        name: 'M8.AE4 JWT Authentication API',
        description: 'Sistema de autenticación con JSON Web Tokens para el bootcamp M8',
        version: '1.0.0',
        baseUrl: `${req.protocol}://${req.get('host')}`,
        timestamp: new Date().toISOString()
      },
      
      // Authentication endpoints
      authentication: {
        register: {
          method: 'POST',
          path: '/auth/register',
          description: 'Registrar un nuevo usuario',
          body: {
            email: 'string (required) - Email del usuario',
            password: 'string (required) - Contraseña (mínimo 8 caracteres)'
          },
          responses: {
            201: 'Usuario registrado exitosamente',
            400: 'Datos inválidos o contraseña débil',
            409: 'Email ya registrado'
          }
        },
        
        login: {
          method: 'POST',
          path: '/auth/login',
          description: 'Iniciar sesión y obtener JWT',
          body: {
            email: 'string (required) - Email del usuario',
            password: 'string (required) - Contraseña'
          },
          responses: {
            200: 'Login exitoso con JWT token',
            401: 'Credenciales inválidas',
            403: 'Cuenta bloqueada o deshabilitada'
          }
        },
        
        logout: {
          method: 'POST',
          path: '/auth/logout',
          description: 'Cerrar sesión actual',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Logout exitoso',
            401: 'Token inválido o expirado'
          }
        },
        
        logoutAll: {
          method: 'POST',
          path: '/auth/logout-all',
          description: 'Cerrar todas las sesiones del usuario',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Todas las sesiones cerradas',
            401: 'Token inválido o expirado'
          }
        },
        
        refresh: {
          method: 'POST',
          path: '/auth/refresh',
          description: 'Renovar JWT token',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Token renovado exitosamente',
            400: 'Token no necesita renovación',
            401: 'Token inválido o expirado'
          }
        },
        
        validate: {
          method: 'GET',
          path: '/auth/validate',
          description: 'Validar estado del JWT token',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Token válido con información de estado',
            401: 'Token inválido o expirado'
          }
        }
      },
      
      // User endpoints
      user: {
        profile: {
          method: 'GET',
          path: '/user/profile',
          description: 'Obtener perfil del usuario autenticado',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Perfil del usuario con información de sesión',
            401: 'Token inválido o expirado',
            404: 'Usuario no encontrado'
          }
        },
        
        sessions: {
          method: 'GET',
          path: '/user/sessions',
          description: 'Obtener historial de sesiones',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          query: {
            limit: 'number (optional, max 100) - Número de registros',
            offset: 'number (optional) - Desplazamiento para paginación',
            action: 'string (optional) - Filtrar por acción (login, logout, token_refresh)',
            days: 'number (optional, max 365) - Días de historial'
          },
          responses: {
            200: 'Historial de sesiones y estadísticas',
            401: 'Token inválido o expirado'
          }
        },
        
        activeSessions: {
          method: 'GET',
          path: '/user/active-sessions',
          description: 'Obtener sesiones activas del usuario',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Lista de sesiones activas',
            401: 'Token inválido o expirado'
          }
        },
        
        stats: {
          method: 'GET',
          path: '/user/stats',
          description: 'Obtener estadísticas de la cuenta',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Estadísticas detalladas de la cuenta y actividad',
            401: 'Token inválido o expirado',
            404: 'Usuario no encontrado'
          }
        },
        
        updateProfile: {
          method: 'PUT',
          path: '/user/profile',
          description: 'Actualizar perfil de usuario (reservado para futuras extensiones)',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Información sobre funcionalidad futura',
            401: 'Token inválido o expirado'
          }
        },
        
        deactivateAccount: {
          method: 'DELETE',
          path: '/user/account',
          description: 'Desactivar cuenta de usuario (soft delete)',
          headers: {
            Authorization: 'Bearer <jwt_token> (required)'
          },
          responses: {
            200: 'Cuenta desactivada exitosamente',
            401: 'Token inválido o expirado'
          }
        }
      },
      
      // System endpoints
      system: {
        welcome: {
          method: 'GET',
          path: '/',
          description: 'Mensaje de bienvenida y información general del API'
        },
        
        health: {
          method: 'GET',
          path: '/health',
          description: 'Estado de salud del servidor y base de datos'
        },
        
        documentation: {
          method: 'GET',
          path: '/api',
          description: 'Documentación completa del API (este endpoint)'
        }
      },
      
      // Authentication flow
      authenticationFlow: {
        steps: [
          {
            step: 1,
            action: 'Registrar usuario',
            endpoint: 'POST /auth/register',
            description: 'Crear nueva cuenta con email y contraseña'
          },
          {
            step: 2,
            action: 'Iniciar sesión',
            endpoint: 'POST /auth/login',
            description: 'Autenticarse y recibir JWT token'
          },
          {
            step: 3,
            action: 'Usar token',
            description: 'Incluir token en header Authorization: Bearer <token>'
          },
          {
            step: 4,
            action: 'Acceder a recursos',
            endpoints: ['GET /user/profile', 'GET /user/sessions', 'etc.'],
            description: 'Usar endpoints protegidos con el token'
          },
          {
            step: 5,
            action: 'Cerrar sesión',
            endpoint: 'POST /auth/logout',
            description: 'Invalidar token actual (opcional)'
          }
        ]
      },
      
      // Security information
      security: {
        tokenExpiration: process.env.JWT_EXPIRES_IN || '1h',
        passwordRequirements: {
          minLength: 8,
          maxLength: 128,
          requireUppercase: true,
          requireLowercase: true,
          requireNumbers: true
        },
        rateLimiting: {
          general: '100 requests per 15 minutes per IP',
          authentication: '5 attempts per 15 minutes per IP'
        },
        sessionManagement: {
          trackingSessions: true,
          multipleDevices: true,
          sessionHistory: true
        }
      },
      
      // Error handling
      errorHandling: {
        format: {
          success: 'boolean - Indica si la operación fue exitosa',
          error: 'string - Mensaje de error descriptivo',
          details: 'string|object (optional) - Información adicional del error',
          timestamp: 'string - Timestamp ISO 8601 del error'
        },
        commonErrors: {
          400: 'Bad Request - Datos inválidos o faltantes',
          401: 'Unauthorized - Token inválido, expirado o faltante',
          403: 'Forbidden - Cuenta bloqueada o permisos insuficientes',
          404: 'Not Found - Recurso no encontrado',
          409: 'Conflict - Recurso ya existe (ej: email duplicado)',
          429: 'Too Many Requests - Límite de tasa excedido',
          500: 'Internal Server Error - Error interno del servidor'
        }
      },
      
      // Examples
      examples: {
        registerUser: {
          request: {
            method: 'POST',
            url: '/auth/register',
            headers: {
              'Content-Type': 'application/json'
            },
            body: {
              email: 'usuario@ejemplo.com',
              password: 'MiContraseña123'
            }
          },
          response: {
            success: true,
            message: 'Usuario registrado exitosamente',
            data: {
              user: {
                id: 1,
                email: 'usuario@ejemplo.com',
                createdAt: '2025-01-01T00:00:00Z',
                isActive: true
              }
            },
            timestamp: '2025-01-01T00:00:00Z'
          }
        },
        
        loginUser: {
          request: {
            method: 'POST',
            url: '/auth/login',
            headers: {
              'Content-Type': 'application/json'
            },
            body: {
              email: 'usuario@ejemplo.com',
              password: 'MiContraseña123'
            }
          },
          response: {
            success: true,
            message: 'Inicio de sesión exitoso',
            data: {
              token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
              expiresIn: '1h',
              expiresAt: '2025-01-01T01:00:00Z',
              user: {
                id: 1,
                email: 'usuario@ejemplo.com',
                lastLogin: '2025-01-01T00:00:00Z',
                createdAt: '2025-01-01T00:00:00Z'
              }
            },
            timestamp: '2025-01-01T00:00:00Z'
          }
        },
        
        getProfile: {
          request: {
            method: 'GET',
            url: '/user/profile',
            headers: {
              'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
            }
          },
          response: {
            success: true,
            message: 'Perfil obtenido exitosamente',
            data: {
              user: {
                id: 1,
                email: 'usuario@ejemplo.com',
                createdAt: '2025-01-01T00:00:00Z',
                lastLogin: '2025-01-01T00:00:00Z',
                isActive: true
              },
              currentSession: {
                jti: 'uuid-jwt-id',
                issuedAt: '2025-01-01T00:00:00Z',
                expiresAt: '2025-01-01T01:00:00Z',
                lastAction: 'login'
              },
              sessionInfo: {
                activeSessions: 1,
                recentLogins: 1
              }
            },
            timestamp: '2025-01-01T00:00:00Z'
          }
        }
      }
    };

    res.status(HTTP_STATUS.OK).json(apiDoc);

  } catch (err) {
    console.error('API documentation error:', err);
    
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: 'API documentation error',
      timestamp: new Date().toISOString()
    });
  }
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

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  welcome,
  healthCheck,
  getApiDocumentation
};