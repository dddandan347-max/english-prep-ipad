' EngPrep Pro - manual fallback launcher (no window).
' Primary autostart is the Scheduled Task "EngPrepProServer".
' Double-click this file only if you want to bring the server up by hand.
' The daemon has a single-instance lock, so running it twice is harmless.

On Error Resume Next

Dim fso, sh, root, nodeExe, daemon
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
daemon = root & "\scripts\server-daemon.mjs"
nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then nodeExe = "node.exe"

sh.CurrentDirectory = root
sh.Run """" & nodeExe & """ """ & daemon & """", 0, False
