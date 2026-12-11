# Safari build

Xcode project generated with
`xcrun safari-web-extension-converter extension --project-location safari --app-name DeAfD --bundle-identifier com.deafd.app --macos-only`.
It references the files in `../extension` (no copy), so Chrome and Safari always ship the same code.

1. Open `DeAfD/DeAfD.xcodeproj`, select your team under *Signing & Capabilities* for both targets.
2. Run the `DeAfD` scheme, then enable the extension in Safari → Settings → Extensions
   (Safari → Develop → *Allow Unsigned Extensions* for unsigned local builds).
3. Release: Product → Archive → Distribute App → App Store Connect. Listing texts and screenshots: `docs/store/`.

Known: Safari ignores `options_ui.open_in_tab` (the settings open in the popup instead).
