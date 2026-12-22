param(
  [int]$Port = 8765,
  [switch]$NoOpen
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Url = "http://localhost:$Port/"

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".webp" = "image/webp"
  ".jpg"  = "image/jpeg"
  ".ico"  = "image/x-icon"
  ".xlsx" = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ".woff2"= "font/woff2"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Url)
try {
  $Listener.Start()
} catch {
  Write-Host "Cong $Port dang duoc su dung hoac khong the mo: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  THACO AUTO - Phan tich Dang ky & Sang ten Xe Du lich" -ForegroundColor White
Write-Host "  Dang chay tai: $Url" -ForegroundColor Green
Write-Host "  Thu muc: $Root" -ForegroundColor Gray
Write-Host "  (Nhan Ctrl+C hoac dong cua so nay de dung)" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

if (-not $NoOpen) {
  Start-Process $Url
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response
    try {
      $RelPath = [System.Uri]::UnescapeDataString($Req.Url.AbsolutePath.TrimStart('/'))
      if ([string]::IsNullOrWhiteSpace($RelPath)) { $RelPath = "index.html" }
      $RelPath = $RelPath -replace '/', '\'
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))

      if (-not $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $Res.StatusCode = 403
        $Res.Close()
        continue
      }

      if (Test-Path $FullPath -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
        $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Res.AddHeader("Cache-Control", "no-cache")
        $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
        $Res.ContentLength64 = $Bytes.Length
        $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
      } else {
        $Res.StatusCode = 404
        $Msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
        $Res.ContentLength64 = $Msg.Length
        $Res.OutputStream.Write($Msg, 0, $Msg.Length)
      }
    } catch {
      try { $Res.StatusCode = 500 } catch {}
    } finally {
      try { $Res.OutputStream.Close() } catch {}
    }
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
