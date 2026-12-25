import { execFile } from "node:child_process";
// Only fixed script text is executed. Pass the phase name as data.
export function notify(message: string) {
  const options = {
    windowsHide: true,
    timeout: 10000,
    env: { ...process.env, ALGODECK_NOTICE: message },
  };
  if (process.platform === "darwin") {
    execFile(
      "/usr/bin/osascript",
      [
        "-e",
        'display notification (system attribute "ALGODECK_NOTICE") with title "AlgoDeck"',
      ],
      options,
      () => {},
    );
  } else if (process.platform === "win32") {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `
 Add-Type -AssemblyName System.Windows.Forms
 $icon = New-Object System.Windows.Forms.NotifyIcon
 $icon.Icon = [System.Drawing.SystemIcons]::Information
 $icon.Visible = $true
 $icon.ShowBalloonTip(4000,'AlgoDeck',$env:ALGODECK_NOTICE,[System.Windows.Forms.ToolTipIcon]::Info)
 Start-Sleep -Seconds 5
 $icon.Dispose()`,
      ],
      options,
      () => {},
    );
  }
}
