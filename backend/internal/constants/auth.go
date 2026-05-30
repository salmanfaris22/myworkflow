package constants

import "time"

const (
	DefaultAdminEmail    = "admin@gmail.com"
	DefaultAdminPassword = "admin@123"
	SessionTTL           = 7 * 24 * time.Hour
	RoleAdmin            = "admin"
	RoleMember           = "member"
	BearerPrefix         = "Bearer "
)
