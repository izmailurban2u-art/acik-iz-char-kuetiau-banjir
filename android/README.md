# Acik Iz POS Android wrapper

This Android app loads the existing Acik Iz POS PWA and exposes a native Bluetooth Classic SPP ESC/POS bridge to JavaScript. Pair the MPT-II in Android Bluetooth settings first. The app searches bonded devices for a name containing MPT-II.

Build: from this folder run `gradle assembleDebug`. The debug APK is created at `app/build/outputs/apk/debug/app-debug.apk`.

The first test must be performed on the actual phone and MPT-II. Some printer revisions expose BLE instead of Classic SPP; if so, the native transport needs a BLE-specific implementation.
