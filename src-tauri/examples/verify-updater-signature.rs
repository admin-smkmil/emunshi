//! Independent local/release check for the Tauri updater signature.
//!
//! Usage:
//!   cargo run --manifest-path src-tauri/Cargo.toml --example verify-updater-signature -- \
//!     <installer.exe> <installer.exe.sig> <base64-public-key-from-tauri-conf>
//!
//! Tauri stores both the public key and the `.sig` file as base64-wrapped
//! Minisign text. This verifies the exact staged installer bytes, not just the
//! presence of a signature file.

use std::env;
use std::fs;
use std::process::ExitCode;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use minisign_verify::{PublicKey, Signature};

fn run() -> Result<(), String> {
    let arguments: Vec<String> = env::args().skip(1).collect();
    if arguments.len() != 3 {
        return Err("expected <artifact> <signature-file> <base64-public-key>".to_string());
    }

    let artifact = fs::read(&arguments[0])
        .map_err(|_| "the updater artifact could not be read".to_string())?;
    let signature_text = String::from_utf8(
        STANDARD
            .decode(
                fs::read_to_string(&arguments[1])
                    .map_err(|_| "the signature file could not be read".to_string())?,
            )
            .map_err(|_| "the signature file is not valid base64".to_string())?,
    )
    .map_err(|_| "the decoded signature is not UTF-8 text".to_string())?;
    let public_text = String::from_utf8(
        STANDARD
            .decode(arguments[2].trim())
            .map_err(|_| "the configured public key is not valid base64".to_string())?,
    )
    .map_err(|_| "the decoded public key is not UTF-8 text".to_string())?;

    let signature = Signature::decode(&signature_text)
        .map_err(|_| "the decoded signature has an unsupported format".to_string())?;
    let public_key = PublicKey::decode(&public_text)
        .map_err(|_| "the decoded public key has an unsupported format".to_string())?;
    public_key
        .verify(&artifact, &signature, false)
        .map_err(|_| "the updater signature does not match the artifact and key".to_string())?;

    println!("Updater signature verified against the configured public key.");
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("Verification failed: {message}");
            ExitCode::FAILURE
        }
    }
}
