#Requires -Version 7.0
# MuseTaskCore.ps1 — private implementation for Invoke-MuseTask.ps1. Dot-source only; no top-level execution.
# Public surface stays fixed: primary opencode-go/muse-ember-1.1-free with conditional fallback to
# opencode-go/deepseek-v4.1-flash (DeepSeek V4.1 Flash 1017) ONLY when primary fails; native opencode.exe only, no model/exe override.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:PinnedMuseModel = 'opencode-go/muse-ember-1.1-free'
$script:FallbackMuseModel = 'opencode-go/deepseek-v4.1-flash'
$script:PinnedMuseAgent = 'build'

function Get-MuseProp($obj, [string]$name) {
  if ($null -eq $obj) { return $null }
  $pp = $obj.PSObject.Properties[$name]
  if ($null -eq $pp) { return $null }
  return $pp.Value
}

function Sanitize-MuseText([string]$s, [int]$max = 500) {
  if ([string]::IsNullOrEmpty($s)) { return '' }
  $r = $s -replace '(?i)bearer\s+[\w\-.~+/=]+', 'bearer ***'
  $r = $r -replace 'sk-[A-Za-z0-9\-_]+', 'sk-***'
  $r = $r -replace '(?i)(api[_-]?key\s*[:=]\s*)[^\s;,}]+', '$1***'
  if ($r.Length -gt $max) { return $r.Substring(0, $max) + '…' }
  return $r
}

function Get-MuseErrorText($ErrorObject, $Event, [string]$FallbackType = '') {
  $cand = $null
  if (($ErrorObject -is [string]) -and ($ErrorObject -ne '')) { $cand = $ErrorObject }
  else {
    $m = Get-MuseProp $ErrorObject 'message'
    if (($m -is [string]) -and ($m -ne '')) { $cand = $m }
    else {
      $d = Get-MuseProp (Get-MuseProp $ErrorObject 'data') 'message'
      if (($d -is [string]) -and ($d -ne '')) { $cand = $d }
      else {
        $em = Get-MuseProp $Event 'message'
        if (($em -is [string]) -and ($em -ne '')) { $cand = $em }
        else { $cand = $FallbackType }
      }
    }
  }
  return (Sanitize-MuseText ([string]$cand) 500)
}

function Resolve-MuseExe {
  $cands = @((Join-Path $env:APPDATA 'npm\node_modules\@opencode\cli\bin\opencode.exe'))
  $bundled = Join-Path $env:APPDATA 'npm\node_modules\opencode-ai\bin\opencode.exe'
  if (-not [string]::IsNullOrWhiteSpace($bundled)) { $cands += $bundled }
  $onPath = Get-Command -Name 'opencode.exe' -ErrorAction SilentlyContinue
  if (($null -ne $onPath) -and -not [string]::IsNullOrWhiteSpace($onPath.Source)) { $cands += $onPath.Source }
  foreach ($c in $cands) {
    if (($c -like '*.exe') -and (Test-Path -LiteralPath $c -PathType Leaf)) { return $c }
  }
  throw 'opencode native executable (opencode.exe) not found. Refusing to pass prompts through a .cmd/.ps1 shell shim (Windows batch argument interpolation risk). Repair the opencode install; PATH and profiles were not modified.'
}

function Get-MuseOpenCodeMajor([string]$Exe) {
  $version = (& $Exe --version 2>$null) -join ' '
  if ($LASTEXITCODE -ne 0 -or $version -notmatch '\b(?:v)?([12])\.\d+\.\d+\b') {
    throw 'Could not verify a supported OpenCode version for the Muse launcher.'
  }
  return [int]$Matches[1]
}

function Invoke-MuseChildRun {
  param([string]$Exe, [string[]]$CliArgs, [string]$WorkDir, [string]$StderrFile, [ref]$ExitCode)
  Push-Location -LiteralPath $WorkDir
  try {
    & $Exe @CliArgs 2>$StderrFile | ForEach-Object { "$_" }
    $ExitCode.Value = $LASTEXITCODE
  } finally {
    Pop-Location
  }
}

function Invoke-MuseChildExport {
  param([string]$Exe, [string]$SessionId, [string]$WorkDir, [string]$ExportFile, [string]$StderrFile, [int]$MajorVersion)
  Push-Location -LiteralPath $WorkDir
  try {
    # NOTE: `opencode export` takes no --dir flag, so cwd is set to the task directory.
    # --sanitize redacts private transcript text; model/role/id metadata is preserved.
    $exportArgs = if ($MajorVersion -eq 2) {
      @('session', 'export', $SessionId, '--sanitize')
    } else {
      @('export', $SessionId, '--sanitize')
    }
    & $Exe @exportArgs 2>$StderrFile > $ExportFile
    return $LASTEXITCODE
  } finally {
    Pop-Location
  }
}

function Confirm-MuseChildStderr {
  param([string]$StderrFile)
  if ([string]::IsNullOrWhiteSpace($StderrFile)) { return }
  if (-not (Test-Path -LiteralPath $StderrFile -PathType Leaf)) { return }
  $t = Get-Content -LiteralPath $StderrFile -Raw -ErrorAction SilentlyContinue
  if ([string]::IsNullOrWhiteSpace($t)) { return }
  foreach ($ln in ($t -split "`r?`n")) {
    if ($ln -match '^\s*(error|exception|fatal)(\s|:|$)') {
      throw ('opencode child terminal error: ' + (Sanitize-MuseText $ln.Trim() 500))
    }
  }
}

function Add-MuseStreamEvent {
  param([Parameter(Mandatory = $true)]$Event, [Parameter(Mandatory = $true)][hashtable]$State)
  $out = @()
  $o = $Event
  foreach ($cand in @((Get-MuseProp $o 'sessionID'), (Get-MuseProp $o 'sessionId'), (Get-MuseProp $o 'session_id'))) {
    $s = [string]$cand
    if ([string]::IsNullOrWhiteSpace($s)) { continue }
    if ([string]::IsNullOrWhiteSpace($State.RunSessionId)) { $State.RunSessionId = $s }
    elseif ($State.RunSessionId -ne $s) {
      $State.SeenError = 'conflicting session identity in child events.'
      return @('[muse:error] conflicting session identity in child events.')
    }
  }
  $sessId = [string](Get-MuseProp (Get-MuseProp $o 'session') 'id')
  if (-not [string]::IsNullOrWhiteSpace($sessId)) {
    if ([string]::IsNullOrWhiteSpace($State.RunSessionId)) { $State.RunSessionId = $sessId }
    elseif ($State.RunSessionId -ne $sessId) {
      $State.SeenError = 'conflicting session identity in child events.'
      return @('[muse:error] conflicting session identity in child events.')
    }
  }
  $otype = [string](Get-MuseProp $o 'type')
  $errObj = Get-MuseProp $o 'error'
  if (($otype -like '*error*') -or ($null -ne $errObj)) {
    $State.SeenError = Get-MuseErrorText -ErrorObject $errObj -Event $o -FallbackType $otype
    $out += ('[muse:error] ' + $State.SeenError)
    return $out
  }
  $part = Get-MuseProp $o 'part'
  $partType = [string](Get-MuseProp $part 'type')
  $mid = $null
  foreach ($k in @('messageID', 'messageId', 'message_id')) {
    $v = Get-MuseProp $part $k
    if (($v -is [string]) -and -not [string]::IsNullOrWhiteSpace($v)) { $mid = $v; break }
  }
  # Attribute EVERY current-run event type (step/reasoning/text/tool) so each
  # current-run assistant message is attested; tool payloads are never scanned.
  if ($null -ne $mid) { [void]$State.Ids.Add($mid) }
  $txt = $null
  if ($partType -eq 'text') {
    $pt = Get-MuseProp $part 'text'
    if (($pt -is [string]) -and ($pt -ne '')) { $txt = $pt }
    else {
      $pd = Get-MuseProp $part 'delta'
      if (($pd -is [string]) -and ($pd -ne '')) { $txt = $pd }
    }
  } elseif ($otype -like '*text*') {
    $tt = Get-MuseProp $o 'text'
    $td = Get-MuseProp $o 'delta'
    if (($tt -is [string]) -and ($tt -ne '')) { $txt = $tt }
    elseif (($td -is [string]) -and ($td -ne '')) { $txt = $td }
    if ($null -eq $mid) {
      foreach ($k in @('messageID', 'messageId', 'message_id')) {
        $v = Get-MuseProp $o $k
        if (($v -is [string]) -and -not [string]::IsNullOrWhiteSpace($v)) { $mid = $v; break }
      }
    }
  }
  if ($null -ne $txt) {
    if ($null -ne $mid) { [void]$State.Ids.Add($mid) }
    [void]$State.Text.Append($txt)
    $out += $txt
    return $out
  }
  $isTool = ($partType -eq 'tool') -or ($otype -like '*tool*')
  if ($isTool) {
    $State.HadToolCalls = $true
    if ($null -ne $mid) { [void]$State.Ids.Add($mid) }
    $tname = Get-MuseProp $part 'tool'
    if (($tname -isnot [string]) -or [string]::IsNullOrWhiteSpace($tname)) { $tname = Get-MuseProp $o 'tool' }
    if (($tname -isnot [string]) -or [string]::IsNullOrWhiteSpace($tname)) { $tname = Get-MuseProp $o 'name' }
    if (($tname -isnot [string]) -or [string]::IsNullOrWhiteSpace($tname)) { $tname = $otype }
    # Status comes ONLY from part.state.status (string). Never stringify a state object.
    $tstat = Get-MuseProp (Get-MuseProp $part 'state') 'status'
    if (($tstat -isnot [string]) -or [string]::IsNullOrWhiteSpace($tstat)) { $tstat = '' }
    $out += ('[muse:tool] ' + (Sanitize-MuseText $tname 120) + $(if ($tstat -ne '') { ' [' + (Sanitize-MuseText $tstat 40) + ']' } else { '' }))
  }
  return $out
}

function Test-MuseCurrentAttestation {
  param(
    [Parameter(Mandatory = $true)][string]$ExportJson,
    [Parameter(Mandatory = $true)][System.Collections.Generic.HashSet[string]]$CurrentIds,
    [string]$ExpectedModel = $script:PinnedMuseModel
  )
  $obj = $ExportJson | ConvertFrom-Json -ErrorAction Stop
  $msgs = Get-MuseProp $obj 'messages'
  if ($null -eq $msgs) { throw 'attestation: export has no messages array.' }
  $byId = @{}
  foreach ($m in @($msgs)) {
    $info = Get-MuseProp $m 'info'
    if ($null -ne $info) {
      if ([string](Get-MuseProp $info 'role') -ne 'assistant') { continue }
    } else {
      if ([string](Get-MuseProp $m 'type') -ne 'assistant') { continue }
      $info = $m
    }
    $id = Get-MuseProp $info 'id'
    if (($id -isnot [string]) -or [string]::IsNullOrWhiteSpace($id)) { continue }
    $byId[$id] = $info
  }
  if ($CurrentIds.Count -eq 0) { throw 'attestation: no current-run assistant message ids.' }
  foreach ($cid in $CurrentIds) {
    if (-not $byId.ContainsKey($cid)) { throw "attestation: current-run message is not an assistant message in export." }
    $info = $byId[$cid]
    $model = Get-MuseProp $info 'model'
    if ($null -eq $model) {
      $mid = Get-MuseProp $info 'modelID'
      $pidn = Get-MuseProp $info 'providerID'
    } else {
      $mid = Get-MuseProp $model 'id'
      $pidn = Get-MuseProp $model 'providerID'
    }
    if (($mid -isnot [string]) -or ($pidn -isnot [string]) -or [string]::IsNullOrWhiteSpace($mid) -or [string]::IsNullOrWhiteSpace($pidn)) {
      throw 'attestation: current-run message is missing model metadata.'
    }
    if ("$pidn/$mid" -ne $ExpectedModel) {
      throw "attestation: current-run message used an unexpected model (expected $ExpectedModel, got $pidn/$mid)."
    }
  }
}

function Test-MuseFallbackEligible {
  param(
    [string]$ErrorMessage = '',
    [hashtable]$State = $null
  )
  if ($null -ne $State -and $State.PermissionRejected) { return $false }
  if ([string]::IsNullOrWhiteSpace($ErrorMessage)) { return $true }
  if ($ErrorMessage -match '(?i)(permission\s+requested|auto-rejecting|user\s+stop|aborted|cancelled|canceled|access\s+denied|safety\s+deni|url[- ]policy)') {
    return $false
  }
  return $true
}

function Invoke-MuseSingleAttempt {
  param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [Parameter(Mandatory = $true)][int]$MajorVersion,
    [Parameter(Mandatory = $true)][string]$Model,
    [Parameter(Mandatory = $true)][string]$Message,
    [Parameter(Mandatory = $true)][string]$WorkDir,
    [string]$ExplicitSession = '',
    [string[]]$Files = @(),
    [bool]$AutoApprove = $false,
    [Parameter(Mandatory = $true)][hashtable]$State
  )
  $cliArgs = @('run', $Message, '--model', $Model, '--agent', $script:PinnedMuseAgent, '--format', 'json')
  if ($MajorVersion -eq 1) { $cliArgs += @('--dir', $WorkDir) }
  foreach ($f in $Files) {
    $cliArgs += @('--file', $f)
  }
  if (-not [string]::IsNullOrWhiteSpace($ExplicitSession)) {
    $cliArgs += @('--session', $ExplicitSession)
  }
  if ($AutoApprove) { $cliArgs += '--auto' }

  $errFile = Join-Path ([System.IO.Path]::GetTempPath()) ('muse-run-err-' + [System.Guid]::NewGuid().ToString('N') + '.log')
  try {
    $code = 0
    Invoke-MuseChildRun -Exe $Exe -CliArgs $cliArgs -WorkDir $WorkDir -StderrFile $errFile -ExitCode ([ref]$code) | ForEach-Object {
      $line = "$_"
      if ([string]::IsNullOrWhiteSpace($line)) { return }
      $o = $null
      try { $o = $line | ConvertFrom-Json -ErrorAction Stop } catch {
        if (($line -match 'permission requested') -and ($line -match 'auto-rejecting')) {
          $State.PermissionRejected = $true
          Write-Output '[muse:warning] noninteractive OpenCode automatically rejected an approval request; interactive authorization is needed.'
        }
        return
      }
      foreach ($ln in (Add-MuseStreamEvent -Event $o -State $State)) { Write-Output $ln }
    }
    if ($code -ne 0) {
      $tail = ''
      if (Test-Path -LiteralPath $errFile) {
        $tail = Sanitize-MuseText ((Get-Content -LiteralPath $errFile -Raw -ErrorAction SilentlyContinue) ?? '') 2000
      }
      throw "opencode run exited $code. $tail"
    }
    if ($State.SeenError -ne '') { throw "opencode reported error: $($State.SeenError)" }
    Confirm-MuseChildStderr -StderrFile $errFile
    if ($State.Text.Length -eq 0) { throw 'opencode returned no assistant text (no-response).' }
    if ([string]::IsNullOrWhiteSpace($State.RunSessionId)) { throw 'opencode returned no session id; cannot validate model.' }
    if ($State.Ids.Count -eq 0) { throw 'opencode returned no current-run assistant message ids; cannot validate model.' }
    $exportFile = Join-Path ([System.IO.Path]::GetTempPath()) ('muse-export-' + [System.Guid]::NewGuid().ToString('N') + '.json')
    try {
      $xcode = Invoke-MuseChildExport -Exe $Exe -SessionId $State.RunSessionId -WorkDir $WorkDir -ExportFile $exportFile -StderrFile $errFile -MajorVersion $MajorVersion
      if ($xcode -ne 0) {
        $etail = ''
        if (Test-Path -LiteralPath $errFile) {
          $etail = Sanitize-MuseText ((Get-Content -LiteralPath $errFile -Raw -ErrorAction SilentlyContinue) ?? '') 500
        }
        throw "opencode export exited $xcode. $etail"
      }
      $exportRaw = Get-Content -LiteralPath $exportFile -Raw -Encoding utf8
      if ([string]::IsNullOrWhiteSpace($exportRaw)) { throw 'opencode export returned empty data.' }
      Test-MuseCurrentAttestation -ExportJson $exportRaw -CurrentIds $State.Ids -ExpectedModel $Model
    } finally {
      Remove-Item -LiteralPath $exportFile -Force -ErrorAction SilentlyContinue
    }
  } finally {
    Remove-Item -LiteralPath $errFile -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-MuseTaskMain {
  [CmdletBinding()]
  param(
    [string]$Prompt = '',
    [string]$PromptFile = '',
    [string]$WorkingDirectory = '',
    [string]$SessionId = '',
    [string[]]$Files = @(),
    [bool]$AutoApprove = $false
  )
  $message = ''
  if (-not [string]::IsNullOrWhiteSpace($PromptFile)) {
    if (-not (Test-Path -LiteralPath $PromptFile -PathType Leaf)) { throw "PromptFile not found: $PromptFile" }
    $message = Get-Content -LiteralPath $PromptFile -Raw -Encoding utf8
  } else {
    $message = $Prompt
  }
  if ([string]::IsNullOrWhiteSpace($message)) { throw 'Empty prompt: no response requested.' }
  if ([string]::IsNullOrWhiteSpace($WorkingDirectory)) { $WorkingDirectory = (Get-Location).Path }
  if (-not (Test-Path -LiteralPath $WorkingDirectory -PathType Container)) { throw "WorkingDirectory not found: $WorkingDirectory" }
  $workDir = (Resolve-Path -LiteralPath $WorkingDirectory).Path
  foreach ($f in $Files) {
    if (-not (Test-Path -LiteralPath $f)) { throw "Attached file not found: $f" }
  }
  $explicitSession = if (-not [string]::IsNullOrWhiteSpace($SessionId)) { $SessionId.Trim() } else { '' }
  $exe = Resolve-MuseExe
  $majorVersion = Get-MuseOpenCodeMajor $exe

  $hadVar = Test-Path 'env:OPENCODE_MUSE_WORKER'
  $oldVar = if ($hadVar) { $env:OPENCODE_MUSE_WORKER } else { $null }
  $env:OPENCODE_MUSE_WORKER = '1'
  try {
    $primaryState = @{
      Text               = (New-Object System.Text.StringBuilder)
      Ids                = (New-Object System.Collections.Generic.HashSet[string])
      RunSessionId       = $explicitSession
      SeenError          = ''
      HadToolCalls       = $false
      PermissionRejected = $false
    }
    try {
      Invoke-MuseSingleAttempt -Exe $exe -MajorVersion $majorVersion -Model $script:PinnedMuseModel -Message $message -WorkDir $workDir -ExplicitSession $explicitSession -Files $Files -AutoApprove:$AutoApprove -State $primaryState
      Write-Output ("MUSE_MODEL=" + $script:PinnedMuseModel)
      Write-Output ("MUSE_SESSION=" + $primaryState.RunSessionId)
      return
    } catch {
      $primaryErr = Sanitize-MuseText ([string]$_.Exception.Message) 500
      if (-not (Test-MuseFallbackEligible -ErrorMessage $primaryErr -State $primaryState)) {
        throw
      }
      if ($primaryState.HadToolCalls -and [string]::IsNullOrWhiteSpace($primaryState.RunSessionId)) {
        throw
      }
      Write-Output ("[muse:fallback] primary $($script:PinnedMuseModel) failed ($primaryErr); retrying with fallback $($script:FallbackMuseModel) (DeepSeek V4.1 Flash 1017).")
      $fallbackSession = if ($primaryState.HadToolCalls) { $primaryState.RunSessionId } else { $explicitSession }
      $fallbackMessage = if ($primaryState.HadToolCalls) {
        "The primary browser model ($($script:PinnedMuseModel)) errored mid-task. Inspect existing browser and session state first, do not repeat already-completed side-effecting actions, and complete the remaining authorized steps of the user's request."
      } else {
        $message
      }
      $fallbackFiles = if ($primaryState.HadToolCalls) { @() } else { $Files }
      $fallbackState = @{
        Text               = (New-Object System.Text.StringBuilder)
        Ids                = (New-Object System.Collections.Generic.HashSet[string])
        RunSessionId       = $fallbackSession
        SeenError          = ''
        HadToolCalls       = $false
        PermissionRejected = $false
      }
      Invoke-MuseSingleAttempt -Exe $exe -MajorVersion $majorVersion -Model $script:FallbackMuseModel -Message $fallbackMessage -WorkDir $workDir -ExplicitSession $fallbackSession -Files $fallbackFiles -AutoApprove:$AutoApprove -State $fallbackState
      Write-Output ("MUSE_MODEL=" + $script:FallbackMuseModel)
      Write-Output ("MUSE_FALLBACK_USED=true")
      Write-Output ("MUSE_SESSION=" + $fallbackState.RunSessionId)
    }
  } finally {
    if ($hadVar) { $env:OPENCODE_MUSE_WORKER = $oldVar } else { Remove-Item 'env:OPENCODE_MUSE_WORKER' -ErrorAction SilentlyContinue }
  }
}
