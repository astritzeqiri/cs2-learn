# Presses keys in CS2 for pc.mjs. Reads one command per line and answers each with "ok" or "error <reason>".
# It only presses anything while an offline CS2 (started with -insecure) is the window in front.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint x, uint y, uint data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  public static uint FrontProcess() { uint id; GetWindowThreadProcessId(GetForegroundWindow(), out id); return id; }
  public static void Key(byte key, byte scan, bool down) { keybd_event(key, scan, down ? 0u : 2u, UIntPtr.Zero); }
  public static void Click(bool down) { mouse_event(down ? 2u : 4u, 0, 0, 0, UIntPtr.Zero); }
}
'@

function Say($text) { [Console]::Out.WriteLine($text); [Console]::Out.Flush() }
function Get-Game { Get-CimInstance Win32_Process -Filter "Name='cs2.exe'" | Select-Object -First 1 }

$game = Get-Game
$held = $false

function Test-Front {
  if (-not $script:game) { throw 'CS2 is not running' }
  if ([Win]::FrontProcess() -ne $script:game.ProcessId) { throw 'CS2 is not the window in front' }
}

try {
  while ($null -ne ($line = [Console]::In.ReadLine())) {
    try {
      switch ($line.Trim()) {
        'check' {
          $game = Get-Game
          if (-not $game) { throw 'CS2 is not running' }
          if ($game.CommandLine -notmatch '(^|\s)-insecure(\s|$)') { throw 'CS2 was not started with -insecure. Close it and run: node capture/pc.mjs start' }
        }
        'focus' {
          if (-not $game) { throw 'CS2 is not running' }
          $null = (New-Object -ComObject WScript.Shell).AppActivate([int]$game.ProcessId)
          Start-Sleep -Milliseconds 300
          Test-Front
        }
        'run' {
          Test-Front
          [Win]::Key(0x7A, 0x57, $true); Start-Sleep -Milliseconds 40; [Win]::Key(0x7A, 0x57, $false)
        }
        'hold' { Test-Front; [Win]::Click($true); $held = $true }
        'throw' { Test-Front; [Win]::Click($false); $held = $false }
        # "jumpthrow W" also presses W, a moment before the jump. "jumpthrow S" does the same with S.
        { $_ -match '^jumpthrow( [WS])?$' } {
          Test-Front
          $run = if ($_ -like '*W') { 0x57, 0x11 } elseif ($_ -like '*S') { 0x53, 0x1F } else { $null }
          try {
            if ($run) { [Win]::Key($run[0], $run[1], $true); Start-Sleep -Milliseconds 20 }
            [Win]::Key(0x20, 0x39, $true); Start-Sleep -Milliseconds 30
            [Win]::Click($false); $held = $false
            Start-Sleep -Milliseconds 60
          } finally {
            [Win]::Key(0x20, 0x39, $false)
            if ($run) { [Win]::Key($run[0], $run[1], $false) }
          }
        }
        default { throw "Unknown command $line" }
      }
      Say 'ok'
    } catch { Say "error $($_.Exception.Message)" }
  }
} finally {
  if ($held) { [Win]::Click($false) }
}
