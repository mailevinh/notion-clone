// The desktop app is a thin shell: it loads the hosted web app (see
// tauri.conf.json `frontendDist`) and provides just the two native capabilities
// the OAuth flow needs — opening the system browser and receiving the
// notionclone:// deep link back. Single-instance ensures that deep link reaches
// the already-running window (so the in-app PKCE verifier completes the login)
// rather than spawning a second process on Windows/Linux.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            use tauri::Manager;
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                // Register notionclone:// at runtime so deep links work in dev and
                // on platforms where the installer hasn't registered the scheme.
                let _ = app.deep_link().register_all();
            }
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
