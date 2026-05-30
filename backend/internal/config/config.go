package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

type Config struct {
	App      AppConfig      `yaml:"app"`
	Server   ServerConfig   `yaml:"server"`
	Database DatabaseConfig `yaml:"database"`
	Auth     AuthConfig     `yaml:"auth"`
	CORS     CORSConfig     `yaml:"cors"`
	Logs     LogsConfig     `yaml:"logs"`
	Uploads  UploadsConfig  `yaml:"uploads"`
}

type AppConfig struct {
	Name    string `yaml:"name"`
	Version string `yaml:"version"`
}

type ServerConfig struct {
	Host            string `yaml:"host"`
	Port            int    `yaml:"port"`
	StaticDir       string `yaml:"static_dir"`
	BodyLimitMB     int    `yaml:"body_limit_mb"`
	ReadTimeoutSec  int    `yaml:"read_timeout_sec"`
	WriteTimeoutSec int    `yaml:"write_timeout_sec"`
}

type DatabaseConfig struct {
	URL                 string `yaml:"url"`
	MaxConns            int32  `yaml:"max_conns"`
	MinConns            int32  `yaml:"min_conns"`
	MaxConnLifetimeMin  int    `yaml:"max_conn_lifetime_min"`
	HealthCheckPeriodSec int   `yaml:"health_check_period_sec"`
}

type AuthConfig struct {
	SessionTTLHours       int    `yaml:"session_ttl_hours"`
	DefaultAdminEmail     string `yaml:"default_admin_email"`
	DefaultAdminPassword  string `yaml:"default_admin_password"`
}

type CORSConfig struct {
	AllowedOrigins []string `yaml:"allowed_origins"`
}

// AllowAll reports whether any origin is permitted ("*" or "all").
func (c CORSConfig) AllowAll() bool {
	for _, o := range c.AllowedOrigins {
		if o == "*" || strings.EqualFold(o, "all") {
			return true
		}
	}
	return false
}

// OriginAllowed checks if a request Origin header is permitted.
func (c CORSConfig) OriginAllowed(origin string) bool {
	if origin == "" {
		return false
	}
	if c.AllowAll() {
		return true
	}
	origin = strings.TrimRight(strings.TrimSpace(origin), "/")
	for _, raw := range c.AllowedOrigins {
		allowed := strings.TrimRight(strings.TrimSpace(raw), "/")
		if allowed == "" {
			continue
		}
		if strings.EqualFold(origin, allowed) {
			return true
		}
		if strings.HasPrefix(allowed, "*.") {
			suffix := allowed[1:]
			u, err := url.Parse(origin)
			if err != nil {
				continue
			}
			host := u.Hostname()
			if strings.HasSuffix(host, suffix) || host == allowed[2:] {
				return true
			}
		}
	}
	return false
}

type LogsConfig struct {
	MaxRows    int    `yaml:"max_rows"`
	AppLogPath string `yaml:"app_log_path"`
}

type UploadsConfig struct {
	Dir   string `yaml:"dir"`
	MaxMB int    `yaml:"max_mb"`
}

func Load() (*Config, error) {
	path := os.Getenv("MYFLOW_CONFIG_PATH")
	if path == "" {
		path = "config/config.yaml"
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read config %s: %w", path, err)
	}
	var cfg Config
	if err := yaml.Unmarshal(raw, &cfg); err != nil {
		return nil, err
	}
	applyEnv(&cfg)
	if cfg.Server.ReadTimeoutSec <= 0 {
		cfg.Server.ReadTimeoutSec = 15
	}
	if cfg.Server.WriteTimeoutSec <= 0 {
		cfg.Server.WriteTimeoutSec = 30
	}
	if cfg.Logs.MaxRows <= 0 {
		cfg.Logs.MaxRows = 8000
	}
	if cfg.Logs.AppLogPath == "" {
		cfg.Logs.AppLogPath = "logs/app.log"
	}
	if cfg.Uploads.Dir == "" {
		cfg.Uploads.Dir = "uploads"
	}
	if cfg.Uploads.MaxMB <= 0 {
		cfg.Uploads.MaxMB = 10
	}
	return &cfg, nil
}

func (c *Config) Addr() string {
	return fmt.Sprintf("%s:%d", c.Server.Host, c.Server.Port)
}

func (c *Config) SessionTTL() time.Duration {
	return time.Duration(c.Auth.SessionTTLHours) * time.Hour
}

func applyEnv(c *Config) {
	if v := os.Getenv("MYFLOW_APP_VERSION"); v != "" {
		c.App.Version = v
	}
	if v := os.Getenv("MYFLOW_SERVER_HOST"); v != "" {
		c.Server.Host = v
	}
	if v := os.Getenv("MYFLOW_SERVER_PORT"); v != "" {
		if p, err := strconv.Atoi(v); err == nil {
			c.Server.Port = p
		}
	}
	if v := os.Getenv("MYFLOW_STATIC_DIR"); v != "" {
		c.Server.StaticDir = v
	}
	if v := os.Getenv("MYFLOW_DATABASE_URL"); v != "" {
		c.Database.URL = v
	}
	if v := os.Getenv("MYFLOW_DB_MAX_CONNS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			c.Database.MaxConns = int32(n)
		}
	}
	if v := os.Getenv("MYFLOW_DB_MIN_CONNS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			c.Database.MinConns = int32(n)
		}
	}
	if v := os.Getenv("MYFLOW_AUTH_SESSION_TTL_HOURS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			c.Auth.SessionTTLHours = n
		}
	}
	if v := os.Getenv("MYFLOW_DEFAULT_ADMIN_EMAIL"); v != "" {
		c.Auth.DefaultAdminEmail = v
	}
	if v := os.Getenv("MYFLOW_DEFAULT_ADMIN_PASSWORD"); v != "" {
		c.Auth.DefaultAdminPassword = v
	}
	if v := os.Getenv("MYFLOW_CORS_ORIGINS"); v != "" {
		parts := strings.Split(v, ",")
		c.CORS.AllowedOrigins = nil
		for _, p := range parts {
			if s := strings.TrimSpace(p); s != "" {
				c.CORS.AllowedOrigins = append(c.CORS.AllowedOrigins, s)
			}
		}
	}
	if v := os.Getenv("MYFLOW_APP_LOG_PATH"); v != "" {
		c.Logs.AppLogPath = v
	}
}
