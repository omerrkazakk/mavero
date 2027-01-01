# Mavero başlatma ve durdurma. Yalnızca bu klasöre ait süreçlere dokunur.
param([ValidateSet('start', 'stop', 'status')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
$Run = Join-Path $Root '.run'
$Data = Join-Path $Root '.data\postgres'
$Backend = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'
$EnvFile = Join-Path $Root '.env'
$Py = Join-Path $Backend '.venv\Scripts\python.exe'
# İsteğe bağlı: ayrı veritabanı (ör. uçtan uca test) kendi durum dosyasıyla çalışır.
$Database = if ($env:MAVERO_DATABASE) { $env:MAVERO_DATABASE } else { 'mavero' }
if ($Database -notmatch '^[a-z][a-z0-9_]{1,40}$') { Write-Host 'MAVERO_DATABASE geçersiz.'; exit 1 }
$StateFile = Join-Path $Run "$Database.json"
New-Item -ItemType Directory -Force $Run | Out-Null

function Write-Step($Text) { Write-Host "  $Text" }
function Stop-Setup($Text) { throw $Text }

function Invoke-Logged([string]$File, [string[]]$Arguments, [string]$Folder, [string]$Log, [string]$Failure) {
    # WaitForExit yalnızca bu süreci bekler; arka planda kalan alt süreçler (postgres) beklemeyi kilitlemez.
    $quoted = $Arguments | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }
    $p = Start-Process $File -ArgumentList $quoted -WorkingDirectory $Folder -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput "$Run\$Log.log" -RedirectStandardError "$Run\$Log.err.log"
    $null = $p.Handle
    $p.WaitForExit()
    if ($p.ExitCode -ne 0) {
        Get-Content "$Run\$Log.err.log", "$Run\$Log.log" -Tail 8 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "    $_" }
        Stop-Setup "$Failure Ayrıntı: $Run\$Log.err.log"
    }
}

function Read-Env {
    $map = @{}
    if (Test-Path $EnvFile) {
        Get-Content $EnvFile -Encoding UTF8 | Where-Object { $_ -match '^\s*[A-Z_]+=' } | ForEach-Object {
            $k, $v = $_ -split '=', 2; $map[$k.Trim()] = $v.Trim() }
    }
    $map
}
function Add-Env([hashtable]$Values) {
    $text = ($Values.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join "`r`n"
    $old = if (Test-Path $EnvFile) { [IO.File]::ReadAllText($EnvFile).TrimEnd() + "`r`n" } else { '' }
    [IO.File]::WriteAllText($EnvFile, $old + $text + "`r`n", (New-Object Text.UTF8Encoding $false))
    # Parola içeren dosyayı yalnızca bu kullanıcı okuyabilsin.
    & icacls $EnvFile /inheritance:r /grant:r "$($env:USERDOMAIN)\$($env:USERNAME):(F)" | Out-Null
}

function Test-Port([int]$Port) {
    $c = New-Object Net.Sockets.TcpClient
    try { $c.Connect('127.0.0.1', $Port); $true } catch { $false } finally { $c.Close() }
}
function Test-Free([int]$Port) {
    # Bağlanmayı denemek yetmez: Windows bazı portları başka hizmetlere ayırır.
    if (Test-Port $Port) { return $false }
    $l = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $Port
    try { $l.Start(); $true } catch { $false } finally { $l.Stop() }
}
function Get-FreePort([int]$From) {
    for ($p = $From; $p -lt $From + 50; $p++) { if (Test-Free $p) { return $p } }
    Stop-Setup "$From ile $($From + 50) arasında boş port bulunamadı."
}
function Get-Health([int]$Port) {
    try { Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 4 } catch { $null }
}
function Wait-Until([scriptblock]$Check, [int]$Seconds) {
    $limit = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $limit) { if (& $Check) { return $true }; Start-Sleep -Milliseconds 400 }
    $false
}

function Get-State { if (Test-Path $StateFile) { try { Get-Content $StateFile -Raw | ConvertFrom-Json } catch { $null } } }
function Test-Ours($Entry) {
    # Süreç numarası yeniden kullanılmış olabilir: başlangıç zamanı da eşleşmeli.
    if (-not $Entry) { return $false }
    $p = Get-Process -Id $Entry.id -ErrorAction SilentlyContinue
    [bool]($p -and $p.StartTime.ToUniversalTime().Ticks -eq [int64]$Entry.started)
}
# Süreçler açan pencerenin girdisine bağlı kalmaz; Vite o girdi kapanınca kendini kapatabilir.
$Quiet = Join-Path $Run 'bos-girdi'
if (-not (Test-Path $Quiet)) { New-Item -ItemType File $Quiet | Out-Null }
$env:CI = 'true'
function Start-Worker([string]$Name, [string]$File, [string[]]$Arguments, [string]$Folder) {
    $p = Start-Process $File -ArgumentList $Arguments -WorkingDirectory $Folder -WindowStyle Hidden -PassThru -RedirectStandardInput $Quiet `
        -RedirectStandardOutput "$Run\$Database-$Name.log" -RedirectStandardError "$Run\$Database-$Name.err.log"
    @{ id = $p.Id; started = [string]$p.StartTime.ToUniversalTime().Ticks }
}
function Stop-Ours($Entry, $Name) {
    if (Test-Ours $Entry) {
        & taskkill /PID $Entry.id /T /F | Out-Null
        Write-Step "$Name durduruldu."
    }
}

function Find-Postgres {
    Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\initdb.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int](($_.Directory.Parent.Name) -replace '\D', '') } -Descending |
        Select-Object -First 1 -ExpandProperty DirectoryName
}
function New-Secret {
    $bytes = New-Object byte[] 24
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($bytes); $rng.Dispose()
    ($bytes | ForEach-Object { $_.ToString('x2') }) -join ''
}

function Initialize-Database {
    $settings = Read-Env
    if ($settings.DATABASE_URL) { return $settings }
    $mode = if (Find-Postgres) { 'local' } elseif (Get-Command docker -ErrorAction SilentlyContinue) { 'docker' } else {
        Stop-Setup "PostgreSQL bulunamadı. https://www.postgresql.org/download/windows/ adresinden kurun veya Docker Desktop'ı açın." }
    $secret = New-Secret
    $port = Get-FreePort 5433
    Add-Env @{ MAVERO_DB_MODE = $mode; MAVERO_DB_PASSWORD = $secret; MAVERO_DB_PORT = $port
        DATABASE_URL = "postgresql+psycopg://mavero:$secret@127.0.0.1:$port/mavero" }
    Write-Step 'Rastgele veritabanı parolası üretildi ve .env dosyasına yazıldı.'
    Read-Env
}

function Start-Database($Settings) {
    switch ($Settings.MAVERO_DB_MODE) {
        'local' {
            $bin = Find-Postgres
            if (-not $bin) { Stop-Setup 'PostgreSQL programları bulunamadı. Kurulum kaldırılmış olabilir.' }
            if (-not (Test-Path "$Data\PG_VERSION")) {
                Write-Step "Mavero için ayrı PostgreSQL alanı oluşturuluyor ($Data)..."
                New-Item -ItemType Directory -Force $Data | Out-Null
                $pw = "$Run\pw-$PID.tmp"
                [IO.File]::WriteAllText($pw, $Settings.MAVERO_DB_PASSWORD)
                try {
                    Invoke-Logged "$bin\initdb.exe" @('-D', $Data, '-U', 'mavero', "--pwfile=$pw", '--auth=scram-sha-256',
                        '--encoding=UTF8', '--locale=C', '--locale-provider=icu', '--icu-locale=tr-TR') $Root 'initdb' 'Veritabanı alanı oluşturulamadı.'
                } finally { Remove-Item $pw -ErrorAction SilentlyContinue }
            }
            & "$bin\pg_ctl.exe" status -D $Data *> $null
            if ($LASTEXITCODE -ne 0) {
                if (-not (Test-Free $Settings.MAVERO_DB_PORT)) { Stop-Setup "Veritabanı portu $($Settings.MAVERO_DB_PORT) kullanılamıyor. Uygulamayı kapatın veya .env içindeki MAVERO_DB_PORT ile DATABASE_URL değerini değiştirin." }
                Invoke-Logged "$bin\pg_ctl.exe" @('start', '-w', '-D', $Data, '-l', "$Run\postgres.log", '-o',
                    "-p $($Settings.MAVERO_DB_PORT) -c listen_addresses=127.0.0.1") $Root 'pg_ctl' 'PostgreSQL başlatılamadı.'
            }
        }
        'docker' {
            & docker info *> $null
            if ($LASTEXITCODE -ne 0) { Stop-Setup "Docker çalışmıyor. Docker Desktop'ı açıp tekrar deneyin." }
            Invoke-Logged 'docker' @('compose', '--env-file', $EnvFile, 'up', '-d', '--wait') $Root 'docker' 'Docker veritabanı başlatılamadı.'
        }
        default {
            if ($Settings.DATABASE_URL -match '@(127\.0\.0\.1|localhost)(:(\d+))?/') {
                $port = if ($Matches[3]) { [int]$Matches[3] } else { 5432 }
                if (-not (Test-Port $port)) {
                    $service = Get-Service 'postgresql*' -ErrorAction SilentlyContinue | Where-Object Status -ne 'Running' | Select-Object -First 1
                    if ($service) { try { Start-Service $service.Name } catch { Stop-Setup "$($service.Name) servisi durmuş. Hizmetler penceresinden başlatın." } }
                }
            }
        }
    }
}

function Install-Dependencies {
    $node = Get-Command node -ErrorAction SilentlyContinue
    if (-not $node) { Stop-Setup 'Node.js bulunamadı. https://nodejs.org adresinden 20.19 veya üstünü kurun.' }
    if ([version]((& node -v).TrimStart('v')) -lt [version]'20.19.0') { Stop-Setup 'Node.js 20.19 veya üstü gerekli.' }
    if (-not (Test-Path $Py)) {
        $python = Get-Command python, py -ErrorAction SilentlyContinue | Where-Object { $_.Source -notmatch 'WindowsApps' } | Select-Object -First 1
        if (-not $python) { Stop-Setup 'Python bulunamadı. https://www.python.org adresinden 3.11 veya üstünü kurun.' }
        & $python.Source -c 'import sys; sys.exit(sys.version_info < (3, 11))'
        if ($LASTEXITCODE -ne 0) { Stop-Setup 'Python 3.11 veya üstü gerekli.' }
        Write-Step 'Python sanal ortamı oluşturuluyor...'
        Invoke-Logged $python.Source @('-m', 'venv', "$Backend\.venv") $Backend 'venv' 'Sanal ortam oluşturulamadı.'
    }
    # Kurulum yalnızca bağımlılık dosyası değiştiğinde çalışır.
    $stamp = "$Backend\.venv\.mavero"; $want = (Get-FileHash "$Backend\requirements.txt").Hash
    if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $want) {
        Write-Step 'Backend bağımlılıkları kuruluyor...'
        Invoke-Logged $Py @('-m', 'pip', 'install', '--disable-pip-version-check', '-r', 'requirements.txt') $Backend 'pip' 'Backend bağımlılıkları kurulamadı.'
        Set-Content $stamp $want
    }
    $stamp = "$Frontend\node_modules\.mavero"; $want = (Get-FileHash "$Frontend\package-lock.json").Hash
    if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $want) {
        Write-Step 'Arayüz bağımlılıkları kuruluyor (ilk kurulum birkaç dakika sürebilir)...'
        $verb = if (Test-Path "$Frontend\node_modules") { 'install' } else { 'ci' }
        Invoke-Logged 'cmd.exe' @('/c', "npm $verb --no-audit --no-fund") $Frontend 'npm' 'Arayüz bağımlılıkları kurulamadı.'
        Set-Content $stamp (Get-FileHash "$Frontend\package-lock.json").Hash
    }
}

function Build-Frontend {
    $sources = Get-ChildItem "$Frontend\src", "$Frontend\public", "$Frontend\index.html", "$Frontend\vite.config.ts", "$Frontend\package-lock.json", "$Root\shared" -Recurse -File
    $newest = ($sources | Measure-Object LastWriteTimeUtc -Maximum).Maximum
    $built = Get-Item "$Frontend\dist\index.html" -ErrorAction SilentlyContinue
    if (-not $built -or $built.LastWriteTimeUtc -lt $newest) {
        Write-Step 'Arayüz derleniyor...'
        Invoke-Logged 'node.exe' @('node_modules/vite/bin/vite.js', 'build') $Frontend 'build' 'Arayüz derlenemedi.'
    }
}

function Start-Mavero {
    Write-Host "`n  MAVERO hazırlanıyor`n"
    $state = Get-State
    if ($state -and (Test-Ours $state.api) -and (Test-Ours $state.web)) {
        $health = Get-Health $state.web_port
        if ($health -and $health.instance -eq $state.instance) {
            Write-Step 'Mavero zaten çalışıyor; yeni kopya açılmadı.'
            return $state
        }
    }
    if ($state) { Stop-Ours $state.web 'Yanıt vermeyen arayüz'; Stop-Ours $state.api 'Yanıt vermeyen API' }

    Install-Dependencies
    $settings = Initialize-Database
    Start-Database $settings
    $url = $settings.DATABASE_URL
    if ($Database -ne 'mavero') { $url = $url -replace '/[^/?]+(\?|$)', "/$Database`$1" }
    $env:DATABASE_URL = $url
    Invoke-Logged $Py @('-m', 'scripts.prepare_db') $Backend 'database' 'Veritabanına bağlanılamadı.'
    Write-Step 'Veritabanı bağlantısı doğrulandı.'
    Invoke-Logged $Py @('-m', 'alembic', 'upgrade', 'head') $Backend 'migration' 'Veritabanı güncellemesi uygulanamadı.'
    Write-Step 'Veritabanı şeması güncel. Mevcut kayıtlar korundu.'
    Build-Frontend

    $instance = [guid]::NewGuid().ToString('N')
    $env:MAVERO_INSTANCE = $instance
    $apiPort = Get-FreePort 8000
    $api = Start-Worker 'api' $Py @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', $apiPort) $Backend
    if (-not (Wait-Until { $h = Get-Health $apiPort; $h -and $h.instance -eq $instance } 45)) {
        Stop-Ours $api 'API'
        Stop-Setup "API başlatılamadı. Ayrıntı: $Run\$Database-api.err.log"
    }
    Write-Step "API hazır (port $apiPort)."
    $webPort = Get-FreePort 5173
    $env:MAVERO_API_PORT = $apiPort
    $web = Start-Worker 'web' 'node.exe' @('node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', $webPort, '--strictPort') $Frontend
    if (-not (Wait-Until { $h = Get-Health $webPort; $h -and $h.instance -eq $instance } 45)) {
        Stop-Ours $web 'Arayüz'; Stop-Ours $api 'API'
        Stop-Setup "Arayüz başlatılamadı. Ayrıntı: $Run\$Database-web.err.log"
    }
    Write-Step "Arayüz hazır (port $webPort)."
    $state = @{ instance = $instance; api = $api; web = $web; api_port = $apiPort; web_port = $webPort }
    $state | ConvertTo-Json | Set-Content $StateFile -Encoding UTF8
    Get-State
}

function Stop-Mavero {
    Write-Host "`n  MAVERO durduruluyor`n"
    $state = Get-State
    if ($state) { Stop-Ours $state.web 'Arayüz'; Stop-Ours $state.api 'API' } else { Write-Step 'Çalışan Mavero süreci yok.' }
    # Veritabanını başka bir Mavero kopyası kullanıyorsa açık bırak.
    $others = Get-ChildItem "$Run\*.json" | Where-Object FullName -ne $StateFile | Where-Object {
        $s = Get-Content $_.FullName -Raw | ConvertFrom-Json; Test-Ours $s.api }
    $settings = Read-Env
    if ($others) { Write-Step 'Veritabanı başka bir Mavero kopyası tarafından kullanılıyor; açık bırakıldı.' }
    elseif ($settings.MAVERO_DB_MODE -eq 'local' -and (Test-Path "$Data\postmaster.pid")) {
        Invoke-Logged "$(Find-Postgres)\pg_ctl.exe" @('stop', '-w', '-m', 'fast', '-D', $Data) $Root 'pg_ctl' 'Veritabanı durdurulamadı.'
        Write-Step 'Veritabanı durduruldu. Kayıtlar korunur.'
    }
    elseif ($settings.MAVERO_DB_MODE -eq 'docker') {
        Invoke-Logged 'docker' @('compose', '--env-file', $EnvFile, 'stop') $Root 'docker' 'Docker veritabanı durdurulamadı.'
        Write-Step 'Veritabanı durduruldu. Kayıtlar korunur.'
    }
}

$mutex = New-Object Threading.Mutex $false, 'Local\MaveroLauncher'
$held = $false
try {
    try { $held = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held = $true }
    if (-not $held) { Stop-Setup 'Başka bir pencerede Mavero başlatma veya durdurma işlemi sürüyor.' }
    if ($Action -eq 'stop') { Stop-Mavero; Write-Host ''; exit 0 }
    $state = Start-Mavero
    $site = "http://127.0.0.1:$($state.web_port)"
    Write-Host "`n  Mavero çalışıyor`n"
    Write-Host "  Açılış sayfası   $site/"
    Write-Host "  Giriş            $site/giris"
    Write-Host "  Yeni işletme     $site/kayit"
    Write-Host "  Yönetim paneli   $site/studio"
    Write-Host "  Sayfa kataloğu   $site/dev/pages"
    Write-Host "  API belgeleri    http://127.0.0.1:$($state.api_port)/docs"
    Write-Host "  Günlükler        $Run`n"
    Write-Host "  Bu pencereyi kapatabilirsiniz. Durdurmak için MAVERO_DURDUR.bat dosyasını çalıştırın.`n"
    if (-not $env:MAVERO_NO_BROWSER) { Start-Process "$site/" }
    exit 0
} catch {
    Write-Host "`n  Mavero başlatılamadı" -ForegroundColor Red
    Write-Host "  $($_.Exception.Message)"
    Write-Host "  Günlük klasörü: $Run`n"
    exit 1
} finally { if ($held) { $mutex.ReleaseMutex() } }
