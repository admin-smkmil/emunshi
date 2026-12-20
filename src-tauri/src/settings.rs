use std::fs;
use std::io;
use std::path::Path;

use crate::models::DesktopSettings;

pub fn load(path: &Path) -> DesktopSettings {
    match fs::read_to_string(path) {
        Ok(raw) => serde_json::from_str(&raw).unwrap_or_default(),
        Err(error) if error.kind() == io::ErrorKind::NotFound => DesktopSettings::default(),
        Err(_) => DesktopSettings::default(),
    }
}

pub fn save(path: &Path, settings: &DesktopSettings) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| "The settings file location is not valid.".to_string())?;
    fs::create_dir_all(parent)
        .map_err(|_| "The settings directory could not be created.".to_string())?;
    let serialized = serde_json::to_vec_pretty(settings)
        .map_err(|_| "The settings could not be encoded.".to_string())?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, serialized)
        .map_err(|_| "The settings file could not be written.".to_string())?;
    if path.exists() {
        fs::remove_file(path)
            .map_err(|_| "The previous settings file could not be replaced.".to_string())?;
    }
    fs::rename(&temporary, path)
        .map_err(|_| "The settings file could not be finalised.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn scratch(name: &str) -> std::path::PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock must be after epoch")
            .as_nanos();
        std::env::temp_dir().join(format!("emunshi-desktop-test-{stamp}-{name}"))
    }

    #[test]
    fn defaults_are_safe_when_file_is_missing() {
        let directory = scratch("missing");
        let loaded = load(&directory.join("settings.json"));
        assert_eq!(loaded, DesktopSettings::default());
        assert!(loaded.auto_open_workspace);
        assert!(!loaded.notifications_enabled);
    }

    #[test]
    fn settings_round_trip_through_disk() {
        let directory = scratch("roundtrip");
        fs::create_dir_all(&directory).expect("scratch directory");
        let path = directory.join("settings.json");
        let settings = DesktopSettings {
            auto_open_workspace: false,
            notifications_enabled: true,
            ..DesktopSettings::default()
        };
        save(&path, &settings).expect("save settings");
        assert_eq!(load(&path), settings);
        assert!(!path.with_extension("json.tmp").exists());
        let _ = fs::remove_dir_all(&directory);
    }

    #[test]
    fn malformed_settings_fall_back_to_defaults() {
        let directory = scratch("malformed");
        fs::create_dir_all(&directory).expect("scratch directory");
        let path = directory.join("settings.json");
        fs::write(&path, b"{ not json").expect("write malformed fixture");
        assert_eq!(load(&path), DesktopSettings::default());
        let _ = fs::remove_dir_all(&directory);
    }

    #[test]
    fn unknown_fields_are_ignored_and_missing_fields_use_defaults() {
        let directory = scratch("partial");
        fs::create_dir_all(&directory).expect("scratch directory");
        let path = directory.join("settings.json");
        fs::write(
            &path,
            br#"{"autoOpenWorkspace":false,"unexpected":"ignored"}"#,
        )
        .expect("write fixture");
        let loaded = load(&path);
        assert!(!loaded.auto_open_workspace);
        assert!(loaded.check_updates_on_start);
        assert!(!loaded.notifications_enabled);
        let _ = fs::remove_dir_all(&directory);
    }
}
