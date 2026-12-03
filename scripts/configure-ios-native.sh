#!/usr/bin/env bash
set -euo pipefail

PLIST="ios/App/App/Info.plist"

echo "Configuring Info.plist for iPadOS full-screen, Anki URL scheme, and Camera OCR..."

# Allow opening anki:// URLs from WKWebView / Capacitor
/usr/libexec/PlistBuddy -c "Delete :LSApplicationQueriesSchemes" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :LSApplicationQueriesSchemes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :LSApplicationQueriesSchemes:0 string anki" "$PLIST"

# Register custom callback URL scheme engprep:// so AnkiMobile jumps straight back
/usr/libexec/PlistBuddy -c "Delete :CFBundleURLTypes" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string com.dddandan347.engprep" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string engprep" "$PLIST"

# Camera & Photo Library usage descriptions for handwritten essay/translation OCR
/usr/libexec/PlistBuddy -c "Set :NSCameraUsageDescription '拍摄纸质手写翻译或作文答题卡以进行本地离线文字识别与批改'" "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Add :NSCameraUsageDescription string '拍摄纸质手写翻译或作文答题卡以进行本地离线文字识别与批改'" "$PLIST"

/usr/libexec/PlistBuddy -c "Set :NSPhotoLibraryUsageDescription '从相册选取手写翻译或作文照片进行离线识别与批改'" "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Add :NSPhotoLibraryUsageDescription string '从相册选取手写翻译或作文照片进行离线识别与批改'" "$PLIST"

# Support full iPad landscape & portrait orientations + Split View / Stage Manager
/usr/libexec/PlistBuddy -c "Delete :UISupportedInterfaceOrientations~ipad" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad:0 string UIInterfaceOrientationLandscapeLeft" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad:1 string UIInterfaceOrientationLandscapeRight" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad:2 string UIInterfaceOrientationPortrait" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations~ipad:3 string UIInterfaceOrientationPortraitUpsideDown" "$PLIST"

# Enable Files App access so user can view/backup exported .apkg or backup JSON directly
/usr/libexec/PlistBuddy -c "Add :UIFileSharingEnabled bool true" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :LSSupportsOpeningDocumentsInPlace bool true" "$PLIST" 2>/dev/null || true

# Inject Native Apple Vision Offline Handwriting/Text OCR Capacitor Plugin
cat << 'EOF' > ios/App/App/VisionOcrPlugin.swift
import Foundation
import Capacitor
import Vision
import UIKit

@objc(VisionOcrPlugin)
public class VisionOcrPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VisionOcrPlugin"
    public let jsName = "VisionOcr"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "recognizeBase64", returnType: CAPPluginReturnPromise)
    ]

    @objc func recognizeBase64(_ call: CAPPluginCall) {
        guard let base64Raw = call.getString("base64") else {
            call.reject("Missing base64 image string")
            return
        }
        let cleaned = base64Raw.replacingOccurrences(of: "^data:image/[^;]+;base64,", with: "", options: .regularExpression)
        guard let imageData = Data(base64Encoded: cleaned, options: .ignoreUnknownCharacters),
              let uiImage = UIImage(data: imageData),
              let cgImage = uiImage.cgImage else {
            call.reject("Invalid base64 image data")
            return
        }

        let request = VNRecognizeTextRequest { req, err in
            if let err = err {
                call.reject("Vision OCR failed: \(err.localizedDescription)")
                return
            }
            let observations = req.results as? [VNRecognizedTextObservation] ?? []
            let lines = observations.compactMap { $0.topCandidates(1).first?.string }
            call.resolve([
                "text": lines.joined(separator: "\n"),
                "lineCount": lines.count
            ])
        }
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        request.recognitionLanguages = ["en-US", "zh-Hans"]

        let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try handler.perform([request])
            } catch {
                call.reject("Failed to execute Vision handler: \(error.localizedDescription)")
            }
        }
    }
}
EOF

# Register VisionOcrPlugin in Capacitor ViewController + Xcode pbxproj via ruby/xcodeproj if available
cat << 'EOF' > ios/App/App/EngPrepBridgeViewController.swift
import UIKit
import Capacitor

class EngPrepBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(VisionOcrPlugin())
    }
}
EOF

# Point Main.storyboard custom class to EngPrepBridgeViewController and add Swift files to Xcode project
if [ -f "ios/App/App/Base.lproj/Main.storyboard" ]; then
  sed -i '' 's/customClass="CAPBridgeViewController"/customClass="EngPrepBridgeViewController"/g' ios/App/App/Base.lproj/Main.storyboard || true
fi

POD_RUBY=$(head -n 1 "$(which pod 2>/dev/null || true)" 2>/dev/null | sed 's/^#!//' | awk '{print $1}' || true)
if [ -n "$POD_RUBY" ] && [ -x "$POD_RUBY" ] && "$POD_RUBY" -e 'require "xcodeproj"' 2>/dev/null; then
  RUBY_BIN="$POD_RUBY"
else
  RUBY_BIN="ruby"
  if ! "$RUBY_BIN" -e 'require "xcodeproj"' 2>/dev/null; then
    gem install --user-install --no-document xcodeproj || true
  fi
fi

"$RUBY_BIN" -e '
require "xcodeproj"
proj_path = "ios/App/App.xcodeproj"
project = Xcodeproj::Project.open(proj_path)
target = project.targets.first
group = project.main_group.find_subpath("App", true)
["VisionOcrPlugin.swift", "EngPrepBridgeViewController.swift"].each do |fname|
  unless group.files.any? { |f| f.path == fname }
    file_ref = group.new_file(fname)
    target.add_file_references([file_ref])
  end
end
project.save
puts "Successfully injected VisionOcrPlugin into Xcode project!"
'
