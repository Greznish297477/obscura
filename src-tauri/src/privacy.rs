use std::collections::HashSet;
use std::sync::atomic::{AtomicU64, Ordering};

/// Категории блокировки — зеркалит src/core/blocklist.ts.
#[derive(Clone, Copy, PartialEq, Eq, Hash, serde::Serialize, Debug)]
#[serde(rename_all = "lowercase")]
pub enum BlockCategory {
    Ads,
    Trackers,
    Fingerprint,
    Cookies,
    Malware,
}

/// Реальный классификатор URL. Полный EasyList-парсер (крейт `adblock`)
/// подключается позже; сейчас — доменный список, идентичный фронтенду.
pub struct PrivacyEngine {
    ads: HashSet<&'static str>,
    trackers: HashSet<&'static str>,
    fingerprint: HashSet<&'static str>,
    malware: HashSet<&'static str>,
    blocked: AtomicU64,
    checks: AtomicU64,
}

impl PrivacyEngine {
    pub fn new() -> Self {
        let ads: HashSet<&'static str> = [
            "doubleclick.net", "googlesyndication.com", "adservice.google.com",
            "adnxs.com", "taboola.com", "outbrain.com", "criteo.com", "moatads.com",
            "zedo.com", "openx.net", "rubiconproject.com", "pubmatic.com",
            "casalemedia.com", "adform.net", "amazon-adsystem.com", "smartadserver.com",
            "yieldmo.com", "bidswitch.net", "sovrn.com", "indexww.com",
        ].into_iter().collect();

        let trackers: HashSet<&'static str> = [
            "google-analytics.com", "googletagmanager.com", "connect.facebook.net",
            "facebook.com/tr", "scorecardresearch.com", "quantserve.com", "hotjar.com",
            "mixpanel.com", "segment.io", "amplitude.com", "newrelic.com",
            "appsflyer.com", "branch.io", "mouseflow.com", "fullstory.com",
            "clarity.ms", "mc.yandex.ru", "counter.yadro.ru",
        ].into_iter().collect();

        let fingerprint: HashSet<&'static str> = [
            "fpjs.io", "fingerprintjs.com",
        ].into_iter().collect();

        let malware: HashSet<&'static str> = [
            "coin-hive.com", "coinhive.com",
        ].into_iter().collect();

        Self {
            ads,
            trackers,
            fingerprint,
            malware,
            blocked: AtomicU64::new(0),
            checks: AtomicU64::new(0),
        }
    }

    /// Разбирает URL в (hostname, hostname/первый-сегмент-пути).
    /// Query и фрагмент отбрасываются, чтобы `facebook.com/tr?id=1`
    /// совпадал с правилом `facebook.com/tr`.
    fn parts(url: &str) -> (String, String) {
        let lower = url.to_ascii_lowercase();
        let no_query = lower
            .split('?')
            .next()
            .unwrap_or(&lower)
            .split('#')
            .next()
            .unwrap_or(&lower);
        let no_scheme = no_query
            .trim_start_matches("https://")
            .trim_start_matches("http://")
            .trim_start_matches("www.");
        let mut it = no_scheme.split('/');
        let host = it.next().unwrap_or("").split(':').next().unwrap_or("").to_string();
        let first_path = it.next().unwrap_or("").to_string();
        let host_path = if first_path.is_empty() {
            host.clone()
        } else {
            format!("{host}/{first_path}")
        };
        (host, host_path)
    }

    /// Возвращает категории, по которым URL блокируется (пусто = разрешён).
    pub fn classify(&self, url: &str) -> Vec<BlockCategory> {
        self.checks.fetch_add(1, Ordering::Relaxed);
        let (host, host_path) = Self::parts(url);

        // правило совпадает, если: host == d, host — поддомен d, либо host+путь == d
        let hit = |set: &HashSet<&'static str>| -> bool {
            set.iter().any(|d| {
                host == *d
                    || host.ends_with(&format!(".{d}"))
                    || host_path == *d
            })
        };

        let mut categories = Vec::new();
        if hit(&self.malware) {
            categories.push(BlockCategory::Malware);
        }
        if hit(&self.ads) {
            categories.push(BlockCategory::Ads);
        }
        if hit(&self.trackers) {
            categories.push(BlockCategory::Trackers);
        }
        if hit(&self.fingerprint) {
            categories.push(BlockCategory::Fingerprint);
        }

        if !categories.is_empty() {
            self.blocked.fetch_add(1, Ordering::Relaxed);
        }
        categories
    }

    pub fn is_blocked(&self, url: &str) -> bool {
        !self.classify(url).is_empty()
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_ad_domain() {
        let e = PrivacyEngine::new();
        assert!(e.is_blocked("https://doubleclick.net/pixel"));
    }

    #[test]
    fn blocks_tracker_subdomain() {
        let e = PrivacyEngine::new();
        assert!(e.is_blocked("https://www.google-analytics.com/collect"));
    }

    #[test]
    fn blocks_malware() {
        let e = PrivacyEngine::new();
        assert_eq!(e.classify("https://coin-hive.com/")[0], BlockCategory::Malware);
    }

    #[test]
    fn allows_clean_site() {
        let e = PrivacyEngine::new();
        assert!(!e.is_blocked("https://example.com/"));
        assert!(!e.is_blocked("https://www.wikipedia.org/"));
    }

    #[test]
    fn matches_path_rule_with_query() {
        let e = PrivacyEngine::new();
        assert!(e.is_blocked("https://facebook.com/tr?id=1&ev=PageView"));
    }

    #[test]
    fn matches_subdomain() {
        let e = PrivacyEngine::new();
        assert!(e.is_blocked("https://sub.doubleclick.net/ad"));
    }
}
