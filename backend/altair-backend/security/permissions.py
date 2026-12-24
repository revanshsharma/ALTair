"""
A.L.T.A.I.R — Security Permissions (re-export).

Re-exports the core permissions module for use from the security package.
"""

from core.permissions import (
    PermissionLevel,
    get_capabilities,
    has_permission,
)

__all__ = ["PermissionLevel", "get_capabilities", "has_permission"]
