$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$inputData = [Console]::In.ReadToEnd() | ConvertFrom-Json
try {
  [Windows.UI.Input.Inking.InkRecognizerContainer, Windows.UI.Input.Inking, ContentType=WindowsRuntime] | Out-Null
  [Windows.UI.Input.Inking.InkStrokeBuilder, Windows.UI.Input.Inking, ContentType=WindowsRuntime] | Out-Null
  [Windows.UI.Input.Inking.InkStrokeContainer, Windows.UI.Input.Inking, ContentType=WindowsRuntime] | Out-Null
  [Windows.UI.Input.Inking.InkRecognitionTarget, Windows.UI.Input.Inking, ContentType=WindowsRuntime] | Out-Null
  [Windows.UI.Input.Inking.InkRecognitionResult, Windows.UI.Input.Inking, ContentType=WindowsRuntime] | Out-Null
  $container = New-Object Windows.UI.Input.Inking.InkRecognizerContainer
  if ($inputData.kind -eq 'capabilities') {
    Add-Type -AssemblyName System.Speech
    $inkNames = @($container.GetRecognizers() | ForEach-Object { $_.Name })
    $speechNames = @()
    $speechIssue = ''
    foreach ($info in [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()) {
      try { $probe = [System.Speech.Recognition.SpeechRecognitionEngine]::new([string]$info.Id); $probe.Dispose(); $speechNames += $info.Culture.Name } catch { $speechIssue = $_.Exception.Message }
    }
    @{ink=($inkNames.Count -gt 0);audio=($speechNames.Count -gt 0);image=$false;engine='Windows on-device';inkLanguages=$inkNames;audioLanguages=$speechNames;speechIssue=$speechIssue} | ConvertTo-Json -Compress
    exit 0
  }
  if ($inputData.kind -eq 'ink') {
    $recognizers = @($container.GetRecognizers())
    if ($recognizers.Count -eq 0) { throw 'Install a Windows handwriting language pack first.' }
    $region = switch ([string]$inputData.language) { 'en-US' { 'US' } 'en-CA' { 'Canada' } default { throw 'This bridge supports installed English US/Canada handwriting recognizers. Configure another adapter for other languages.' } }
    $match = $recognizers | Where-Object { $_.Name -like ('*English (' + $region + ')*') } | Select-Object -First 1
    if ($null -eq $match) { throw 'The requested handwriting language is not installed.' }
    $container.SetDefaultRecognizer($match)
    $strokes = New-Object Windows.UI.Input.Inking.InkStrokeContainer
    $builder = New-Object Windows.UI.Input.Inking.InkStrokeBuilder
    foreach ($stroke in $inputData.ink.strokes) {
      $points = New-Object 'System.Collections.Generic.List[Windows.Foundation.Point]'
      foreach ($point in $stroke.points) { $p = New-Object Windows.Foundation.Point; $p.X = [double]$point.x; $p.Y = [double]$point.y; $points.Add($p) }
      if ($points.Count -eq 1) { $p = New-Object Windows.Foundation.Point; $p.X = $points[0].X + 0.1; $p.Y = $points[0].Y + 0.1; $points.Add($p) }
      $strokes.AddStroke($builder.CreateStroke($points))
    }
    $operation = $container.RecognizeAsync($strokes, [Windows.UI.Input.Inking.InkRecognitionTarget]::All)
    $resultType = [System.Collections.Generic.IReadOnlyList[Windows.UI.Input.Inking.InkRecognitionResult]]
    $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
    $task = $method.MakeGenericMethod($resultType).Invoke($null, @($operation))
    if (-not $task.Wait(20000)) { throw 'Handwriting recognition timed out.' }
    $words = @($task.Result | ForEach-Object { @($_.GetTextCandidates())[0] })
    @{text=($words -join ' ');provider='Windows Ink (on device)'} | ConvertTo-Json -Compress
    exit 0
  }
  if ($inputData.kind -eq 'audio') {
    Add-Type -AssemblyName System.Speech
    $culture = [System.Globalization.CultureInfo]::GetCultureInfo([string]$inputData.language)
    $info = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers() | Where-Object { $_.Culture.Name -eq $culture.Name } | Select-Object -First 1
    if ($null -eq $info) { throw 'No installed Windows speech recognizer matches that language.' }
    $engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new([string]$info.Id)
    try {
      $engine.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
      $bytes = [Convert]::FromBase64String([string]$inputData.base64)
      $stream = New-Object System.IO.MemoryStream(,$bytes)
      try {
        $engine.SetInputToWaveStream($stream)
        $phrases = New-Object 'System.Collections.Generic.List[string]'
        $started = [DateTime]::UtcNow
        while (($result = $engine.Recognize([TimeSpan]::FromSeconds(4))) -ne $null) { $phrases.Add($result.Text); if (([DateTime]::UtcNow - $started).TotalSeconds -gt 45) { break } }
        @{text=($phrases -join ' ');provider='Windows speech (on device)'} | ConvertTo-Json -Compress
      } finally { $stream.Dispose() }
    } finally { $engine.Dispose() }
    exit 0
  }
  throw 'This local recognition input is not supported.'
} catch { @{error=$_.Exception.Message} | ConvertTo-Json -Compress; exit 1 }
