use std::collections::HashSet;
use std::sync::atomic::{AtomicU64, Ordering};

/// Упрощённый движок блокировки. На первом этапе — доменный список,
/// позже заменяется на полноценный EasyList-парсер (крейт `adblock`).
pub struct PrivacyEngine {
    blocked_domains: HashSet<&'static str>,
    blocked: AtomicU64,
    checks: AtomicU64,
}

impl PrivacyEngine {
    pub fn new() -> Self {
        let blocked_domains: HashSet<&'static str> = [
            "doubleclick.net",
            "googlesyndication.com",
            "google-analytics.com",
            "googletagmanager.com",
            "facebook.com/tr",
            "connect.facebook.net",
            "adservice.google.com",
            "moatads.com",
            "scorecardresearch.com",
            "quantserve.com",
            "adnxs.com",
            "criteo.com",
            "taboola.com",
            "outbrain.com",
            "hotjar.com",
            "mixpanel.com",
            "segment.io",
            "amplitude.com",
        ]
        .into_iter()
        .collect();

        Self {
            blocked_domains,
            blocked: AtomicU64::new(0),
            checks: AtomicU64::new(0),
        }
    }

    pub fn is_blocked(&self, url: &str) -> bool {
        self.checks.fetch_add(1, Ordering::Relaxed);
        let lower = url.to_ascii_lowercase();
        let hit = self.blocked_domains.iter().any(|d| lower.contains(d));
        if hit {
            self.blocked.fetch_add(1, Ordering::Relaxed);
        }
        hit
    }

    pub fn blocked_count(&self) -> u64 {
        self.blocked.load(Ordering::Relaxed)
    }

    pub fn checks_count(&self) -> u64 {
        self.checks.load(Ordering::Relaxed)
    }

    pub fn reset(&mut self) {
        self.blocked.store(0, Ordering::Relaxed);
        self.checks.store(0, Ordering::Relaxed);
    }
}

impl Default for PrivacyEngine {
    fn default() -> Self {
        Self::new()
    }
}