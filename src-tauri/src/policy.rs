//! Fixed-origin and link policy for the desktop shell.
//!
//! This module deliberately contains no user-controlled origin. Both the hub's
//! external-link command and the workspace's navigation handler use the same
//! allowlists so a link cannot be promoted to native navigation by changing
//! only the frontend.

use url::Url;

pub const PRODUCTION_ORIGIN: &str = "https://emunshi.great-site.net";
pub const PRODUCTION_HOST: &str = "emunshi.great-site.net";
pub const SUPPORT_EMAIL: &str = "admin.smkmil@gmail.com";
const AUTH_HOSTS: &[&str] = &["accounts.google.com"];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NavigationDecision {
    Internal,
    Auth,
    External,
    Blocked,
}

pub fn production_url() -> Url {
    Url::parse(PRODUCTION_ORIGIN).expect("the compiled production origin is valid")
}

fn is_public_suffix_or_empty_host(url: &Url) -> bool {
    url.host_str().map(|host| host.is_empty()).unwrap_or(true)
}

/// External destinations the desktop shell is willing to hand to the default
/// browser. Keep this aligned with docs/SECURITY.md and src/lib/links.ts.
pub fn is_allowed_external_url(url: &Url) -> bool {
    if url.scheme() == "mailto" {
        return url
            .as_str()
            .eq_ignore_ascii_case(&format!("mailto:{SUPPORT_EMAIL}"));
    }
    if url.scheme() != "https"
        || url.port().is_some()
        || !url.username().is_empty()
        || url.password().is_some()
        || is_public_suffix_or_empty_host(url)
    {
        return false;
    }

    let host = url.host_str().unwrap_or_default();
    let path = url.path();
    match host {
        "github.com" => path.starts_with("/admin-smkmil/emunshi"),
        "ps-smkmil.great-site.net" => path.starts_with('/'),
        "www.facebook.com" => path.starts_with("/share/1FaL7A86jx"),
        "t.me" => path.starts_with("/infomunshi"),
        "www.google.com" => path.starts_with("/maps/search"),
        _ => false,
    }
}

/// Classify a top-level navigation or link request inside the workspace
/// WebView. `Internal` pages stay in the restricted window; `Auth` pages are
/// allowed for the existing optional DELIMa/Google OIDC flow; `External` links
/// are handed to the system browser by the caller; everything else is denied.
pub fn classify_navigation(url: &Url) -> NavigationDecision {
    if !url.username().is_empty() || url.password().is_some() {
        return NavigationDecision::Blocked;
    }
    if url.scheme() == "https" && url.port().is_none() {
        if is_public_suffix_or_empty_host(url) {
            return NavigationDecision::Blocked;
        }
        let host = url.host_str().unwrap_or_default();
        if host == PRODUCTION_HOST {
            return NavigationDecision::Internal;
        }
        if AUTH_HOSTS.contains(&host) {
            return NavigationDecision::Auth;
        }
        if is_allowed_external_url(url) {
            return NavigationDecision::External;
        }
        return NavigationDecision::Blocked;
    }
    if url.scheme() == "mailto" && is_allowed_external_url(url) {
        return NavigationDecision::External;
    }
    NavigationDecision::Blocked
}

/// Normalise a user-supplied external URL into the narrow allowlisted shape.
/// `Url::parse` rejects relative, malformed, and unsupported-scheme values.
pub fn validate_external_url(raw: &str) -> Result<Url, String> {
    if raw.is_empty() || raw.len() > 512 || raw.chars().any(char::is_control) {
        return Err("The link is not a valid external address.".to_string());
    }
    let url =
        Url::parse(raw).map_err(|_| "The link is not a valid external address.".to_string())?;
    if !is_allowed_external_url(&url) {
        return Err("This destination is not on the e-Munshi Desktop allowlist.".to_string());
    }
    Ok(url)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(raw: &str) -> Url {
        Url::parse(raw).expect("test URL must parse")
    }

    #[test]
    fn production_origin_is_fixed_and_https() {
        let root = production_url();
        assert_eq!(root.scheme(), "https");
        assert_eq!(root.host_str(), Some(PRODUCTION_HOST));
        assert_eq!(root.port(), None);
        assert_eq!(classify_navigation(&root), NavigationDecision::Internal);
    }

    #[test]
    fn production_paths_and_queries_stay_internal() {
        assert_eq!(
            classify_navigation(&url("https://emunshi.great-site.net/login")),
            NavigationDecision::Internal
        );
        assert_eq!(
            classify_navigation(&url(
                "https://emunshi.great-site.net/apps/sis?student=opaque-id"
            )),
            NavigationDecision::Internal
        );
    }

    #[test]
    fn lookalike_and_downgrade_urls_are_blocked() {
        for raw in [
            "http://emunshi.great-site.net/",
            "https://emunshi.great-site.net.evil.example/",
            "https://emunshi.great-site.net@evil.example/",
            "https://evil.example/?next=https://emunshi.great-site.net",
            "https://emunshi.great-site.net:8443/",
            "javascript:alert(1)",
            "file:///C:/Windows/win.ini",
            "data:text/html,<script>alert(1)</script>",
            "emunshi://open",
        ] {
            assert_eq!(
                classify_navigation(&url(raw)),
                NavigationDecision::Blocked,
                "expected blocked: {raw}"
            );
        }
    }

    #[test]
    fn auth_host_is_allowed_only_for_https() {
        assert_eq!(
            classify_navigation(&url("https://accounts.google.com/o/oauth2/v2/auth")),
            NavigationDecision::Auth
        );
        assert_eq!(
            classify_navigation(&url("http://accounts.google.com/o/oauth2/v2/auth")),
            NavigationDecision::Blocked
        );
    }

    #[test]
    fn known_ecosystem_links_are_external() {
        for raw in [
            "https://ps-smkmil.great-site.net/",
            "https://github.com/admin-smkmil/emunshi/releases",
            "https://github.com/admin-smkmil/emunshi/issues/1",
            "https://www.facebook.com/share/1FaL7A86jx/",
            "https://t.me/infomunshi",
            "https://www.google.com/maps/search/?api=1&query=SMK+Munshi+Ibrahim",
            "mailto:admin.smkmil@gmail.com",
        ] {
            assert_eq!(
                classify_navigation(&url(raw)),
                NavigationDecision::External,
                "expected external: {raw}"
            );
        }
    }

    #[test]
    fn unrelated_https_destinations_are_blocked() {
        for raw in [
            "https://example.com/",
            "https://github.com/someone-else/project",
            "https://www.google.com/account",
            "https://emunshi.great-site.net.evil.example/",
            "mailto:someone@example.com",
        ] {
            assert_eq!(
                classify_navigation(&url(raw)),
                NavigationDecision::Blocked,
                "expected blocked: {raw}"
            );
        }
    }

    #[test]
    fn external_command_rejects_non_allowlisted_input() {
        assert!(validate_external_url("https://example.com/").is_err());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("http://github.com/admin-smkmil/emunshi").is_err());
        assert!(validate_external_url(&format!(
            "https://github.com/admin-smkmil/emunshi/{}",
            "a".repeat(600)
        ))
        .is_err());
        assert!(validate_external_url("https://github.com/admin-smkmil/emunshi/releases").is_ok());
    }
}
