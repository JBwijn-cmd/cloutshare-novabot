param([switch]$Login,[switch]$ConfigureSecrets)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:WRANGLER_SEND_METRICS="false"
$env:WRANGLER_HIDE_BANNER="true"
function Invoke-NovaWrangler {
    node node_modules/wrangler/bin/wrangler.js @args
    if ($LASTEXITCODE -ne 0) { throw "Wrangler failed. Deployment stopped." }
}
if ($Login) { Invoke-NovaWrangler login }
$config = Get-Content wrangler.json -Raw | ConvertFrom-Json
function Get-NovaDatabase {
    $list = Invoke-NovaWrangler d1 list --json | ConvertFrom-Json
    $list | Where-Object { $_.name -eq "novabot-db" }
}
$db = Get-NovaDatabase
if (!$db) {
    Invoke-NovaWrangler d1 create novabot-db --no-update-config
    $db = Get-NovaDatabase
}
if (!$db.uuid) { throw "Database ID unavailable" }
$config.d1_databases[0].database_id = $db.uuid
$config | ConvertTo-Json -Depth 8 | Set-Content wrangler.production.json -Encoding ascii
Invoke-NovaWrangler d1 execute DB --config wrangler.production.json --remote --file schema.sql --yes
Invoke-NovaWrangler deploy --config wrangler.production.json
if ($ConfigureSecrets) {
    $values = @{}
    try {
        foreach ($name in "ADMIN_TOKEN","VERIFY_TOKEN","GEMINI_API_KEY","META_APP_SECRET","WHATSAPP_TOKEN") {
            $secret = Read-Host "Enter $name" -AsSecureString
            if (!$secret.Length -or (($name -in "ADMIN_TOKEN","VERIFY_TOKEN") -and $secret.Length -lt 32)) {throw "Missing or short credential"}
            $values[$name] = [System.Net.NetworkCredential]::new("",$secret).Password
        }
        $values | ConvertTo-Json -Compress | node node_modules/wrangler/bin/wrangler.js secret bulk --config wrangler.production.json
        if ($LASTEXITCODE -ne 0) { throw "Secret upload failed" }
    } finally { $values.Clear(); $secret=$null }
}
